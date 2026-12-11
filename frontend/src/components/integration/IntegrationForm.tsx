import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { useFiltersData } from '@/hooks/useFiltersData';
import { useMemberOptions } from '@/hooks/useMemberOptions';
import { useAuth } from '@/context/AuthContext';
import { validatePhone, validateDateFormat } from '@/utils/validations';
import { formatPhone, formatDateToISO, maskPhoneInput } from '@/utils';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  IntegrationMember,
  IntegrationMemberPayload,
  IntegrationAdmissionType,
  IntegrationGender,
  IntegrationMaritalStatus,
  IntegrationStatus
} from '@/types';
import {
  EcclesiasticalQuestionnaire,
  ecclesiasticalDefaultValues,
  ecclesiasticalFieldsFromForm,
  ecclesiasticalQuestionnaireSchema,
} from './EcclesiasticalQuestionnaire';

const integrationSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  birth: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => {
      if (!val || val.trim() === '') return true; // Campo opcional
      // Se estiver no formato ISO (YYYY-MM-DD) do input type="date", aceitar
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        const birthDate = new Date(val);
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        return !isNaN(birthDate.getTime()) && birthDate <= today;
      }
      // Se estiver no formato DD/MM/YYYY, validar formato
      if (!validateDateFormat(val)) {
        return false;
      }
      const date = formatDateToISO(val);
      if (!date) return false;
      const birthDate = new Date(date);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      return birthDate <= today;
    }, {
      message: 'Data de nascimento deve estar no formato DD/MM/AAAA (ex: 05/01/2001) e não pode ser no futuro'
    }),
  gender: z.union([z.literal(''), z.enum(['masculino', 'feminino'])]).optional(),
  marital_status: z.union([
    z.literal(''),
    z.enum(['solteiro', 'casado', 'divorciado', 'viuvo', 'outro'])
  ]).optional(),
  phone: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validatePhone(val), {
      message: 'Telefone inválido. Use o formato (XX) XXXX-XXXX ou (XX) 9XXXX-XXXX'
    }),
  whatsapp: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validatePhone(val), {
      message: 'WhatsApp inválido. Use o formato (XX) 9XXXX-XXXX'
    }),
  expected_admission_type: z.union([
    z.literal(''),
    z.enum(['batismo', 'transferencia', 'profissao de fe', 'outro'])
  ]).optional(),
  expected_congregation_id: z.union([z.literal(''), z.string().uuid()]).optional(),
  mentor_id: z.union([z.literal(''), z.string().uuid()]).optional(),
  notes: z.string()
    .max(1000, 'Observações não podem ter mais de 1000 caracteres')
    .optional()
    .or(z.literal('')),
  status: z.union([
    z.literal(''),
    z.enum(['em_progresso', 'integrado', 'descartado'])
  ]).optional(),
}).merge(ecclesiasticalQuestionnaireSchema);

type IntegrationFormData = z.infer<typeof integrationSchema>;

interface IntegrationFormProps {
  initialData?: IntegrationMember | null;
  mode: 'create' | 'edit';
  isLoading?: boolean;
  formId?: string;
  showActions?: boolean;
  /** Erros de API mapeados por campo (ex.: mentor_id) */
  serverFieldErrors?: Partial<Record<'mentor_id' | 'name' | 'expected_congregation_id', string>>;
  onSubmit: (payload: IntegrationMemberPayload) => Promise<void>;
  onCancel: () => void;
}

const formatBirthFromISO = (value: string | null | undefined): string => {
  if (!value) return '';
  if (value.includes('/')) return value;
  const datePart = value.includes('T') ? value.split('T')[0] : value;
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
};

const applyBirthMask = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

const genderOptions: { value: '' | IntegrationGender; label: string }[] = [
  { value: '', label: 'Não informado' },
  { value: 'masculino', label: 'Masculino' },
  { value: 'feminino', label: 'Feminino' }
];

const maritalStatusOptions: { value: '' | IntegrationMaritalStatus; label: string }[] = [
  { value: '', label: 'Não informado' },
  { value: 'solteiro', label: 'Solteiro' },
  { value: 'casado', label: 'Casado' },
  { value: 'divorciado', label: 'Divorciado' },
  { value: 'viuvo', label: 'Viúvo' },
  { value: 'outro', label: 'Outro' }
];

const admissionTypeOptions: { value: '' | IntegrationAdmissionType; label: string }[] = [
  { value: '', label: 'Não informado' },
  { value: 'batismo', label: 'Batismo' },
  { value: 'transferencia', label: 'Transferência' },
  { value: 'profissao de fe', label: 'Profissão de Fé' },
  { value: 'outro', label: 'Outro' }
];

const statusOptions: { value: '' | IntegrationStatus; label: string }[] = [
  { value: '', label: 'Padrão (Em progresso)' },
  { value: 'em_progresso', label: 'Em progresso' },
  { value: 'integrado', label: 'Integrado' },
  { value: 'descartado', label: 'Descartado' }
];

function asBool(value: boolean | null | undefined): boolean | undefined {
  return value === null || value === undefined ? undefined : value;
}

export function IntegrationForm({
  initialData = null,
  mode,
  isLoading = false,
  formId,
  showActions = true,
  serverFieldErrors,
  onSubmit,
  onCancel
}: IntegrationFormProps) {
  const { user } = useAuth();
  const churchName = user?.name?.trim() || '';
  const { congregations, loading: loadingFilters } = useFiltersData();
  const [selectedMentorLabel, setSelectedMentorLabel] = useState<string>('');
  const [phoneDisplay, setPhoneDisplay] = useState('');
  const [whatsappDisplay, setWhatsappDisplay] = useState('');
  const [birthDisplay, setBirthDisplay] = useState(() => formatBirthFromISO(initialData?.birth));

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    watch,
    formState: { errors }
  } = useForm<IntegrationFormData>({
    resolver: zodResolver(integrationSchema),
    defaultValues: {
      name: initialData?.name ?? '',
      birth: formatBirthFromISO(initialData?.birth),
      gender: initialData?.gender ?? '',
      marital_status: initialData?.marital_status ?? '',
      phone: initialData?.phone ?? '',
      whatsapp: initialData?.whatsapp ?? '',
      expected_admission_type: initialData?.expected_admission_type ?? '',
      expected_congregation_id: initialData?.expected_congregation_id ?? '',
      mentor_id: initialData?.mentor_id ?? '',
      notes: initialData?.notes ?? '',
      status: initialData?.status ?? 'em_progresso',
      ...ecclesiasticalDefaultValues,
      years_evangelical: initialData?.years_evangelical ?? '',
      evangelical_family: asBool(initialData?.evangelical_family),
      is_baptized: asBool(initialData?.is_baptized),
      baptism_type: initialData?.baptism_type ?? undefined,
      baptism_other_church_name: initialData?.baptism_other_church_name ?? '',
      previous_religion: initialData?.previous_religion ?? '',
      previous_church_active: asBool(initialData?.previous_church_active),
      reason_joining: initialData?.reason_joining ?? '',
      time_attending: initialData?.time_attending ?? '',
      sunday_attendance: initialData?.sunday_attendance ?? undefined,
      weekly_activities: asBool(initialData?.weekly_activities),
      weekly_activities_which: initialData?.weekly_activities_which ?? '',
    }
  });

  const mentorId = watch('mentor_id') ?? '';
  const expectedCongregationId = watch('expected_congregation_id') ?? '';
  const notesValue = watch('notes') ?? '';

  const {
    options: mentorOptionsData,
    setSearch: setMentorSearch
  } = useMemberOptions({
    congregationId: expectedCongregationId || null,
  });

  useEffect(() => {
    register('birth');
    register('gender');
    register('marital_status');
    register('expected_admission_type');
    register('expected_congregation_id');
    register('mentor_id');
    register('status');
    register('evangelical_family');
    register('is_baptized');
    register('baptism_type');
    register('previous_church_active');
    register('sunday_attendance');
    register('weekly_activities');
  }, [register]);

  useEffect(() => {
    if (serverFieldErrors?.mentor_id) {
      setError('mentor_id', { type: 'server', message: serverFieldErrors.mentor_id });
      requestAnimationFrame(() => {
        document
          .getElementById('integration_mentor')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }, [serverFieldErrors?.mentor_id, setError]);

  useEffect(() => {
    if (initialData) {
      setValue('name', initialData.name ?? '');
      const birthFormatted = formatBirthFromISO(initialData.birth);
      setValue('birth', birthFormatted);
      setBirthDisplay(birthFormatted);
      setValue('gender', initialData.gender ?? '');
      setValue('marital_status', initialData.marital_status ?? '');
      setValue('phone', initialData.phone ?? '');
      setValue('whatsapp', initialData.whatsapp ?? '');
      setValue('expected_admission_type', initialData.expected_admission_type ?? '');
      setValue('expected_congregation_id', initialData.expected_congregation_id ?? '');
      setValue('mentor_id', initialData.mentor_id ?? '');
      setValue('notes', initialData.notes ?? '');
      setValue('status', initialData.status ?? 'em_progresso');
      setValue('years_evangelical', initialData.years_evangelical ?? '');
      setValue('evangelical_family', asBool(initialData.evangelical_family));
      setValue('is_baptized', asBool(initialData.is_baptized));
      setValue('baptism_type', initialData.baptism_type ?? undefined);
      setValue('baptism_other_church_name', initialData.baptism_other_church_name ?? '');
      setValue('previous_religion', initialData.previous_religion ?? '');
      setValue('previous_church_active', asBool(initialData.previous_church_active));
      setValue('reason_joining', initialData.reason_joining ?? '');
      setValue('time_attending', initialData.time_attending ?? '');
      setValue('sunday_attendance', initialData.sunday_attendance ?? undefined);
      setValue('weekly_activities', asBool(initialData.weekly_activities));
      setValue('weekly_activities_which', initialData.weekly_activities_which ?? '');
      if (initialData.mentor?.name) {
        setSelectedMentorLabel(initialData.mentor.name);
      }
      if (initialData.phone) {
        setPhoneDisplay(formatPhone(initialData.phone) || '');
      }
      if (initialData.whatsapp) {
        setWhatsappDisplay(formatPhone(initialData.whatsapp) || '');
      }
    } else {
      setPhoneDisplay('');
      setWhatsappDisplay('');
      setBirthDisplay('');
    }
  }, [initialData, setValue]);

  const handleBirthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = applyBirthMask(e.target.value);
    setBirthDisplay(formatted);
    setValue('birth', formatted, { shouldValidate: formatted.length === 10 });
    if (formatted.length === 10 && !validateDateFormat(formatted)) {
      setError('birth', { type: 'manual', message: 'Data inválida. Use DD/MM/AAAA' });
    } else if (formatted.length === 10) {
      clearErrors('birth');
    }
  };

  const congregationOptions = useMemo(() => {
    return [
      { value: '', label: 'Não definida' },
      ...congregations.map(congregation => ({
        value: congregation.id,
        label: getCongregationDisplayName(congregation)
      }))
    ];
  }, [congregations]);

  useEffect(() => {
    if (!mentorId) return;
    const match = mentorOptionsData.find(option => option.id === mentorId);
    if (match) {
      setSelectedMentorLabel(match.name);
    }
  }, [mentorOptionsData, mentorId]);

  const mentorSelectOptions = useMemo(() => {
    const base = [
      { value: '', label: 'Não informado' },
      ...mentorOptionsData.map(option => ({
        value: option.id,
        label: option.name
      }))
    ];

    if (mentorId && !base.some(option => option.value === mentorId)) {
      base.push({ value: mentorId, label: selectedMentorLabel || 'Responsável selecionado' });
    }

    return base;
  }, [mentorOptionsData, mentorId, selectedMentorLabel]);

  const handleMentorChange = (value: string) => {
    setValue('mentor_id', value as IntegrationFormData['mentor_id']);
    clearErrors('mentor_id');
    const match = mentorOptionsData.find(option => option.id === value);
    if (match) {
      setSelectedMentorLabel(match.name);
    } else if (!value) {
      setSelectedMentorLabel('');
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'phone' | 'whatsapp') => {
    const value = e.target.value;
    const formatted = maskPhoneInput(value);
    const digits = value.replace(/\D/g, '').slice(0, 11);

    if (field === 'phone') {
      setPhoneDisplay(formatted);
      setValue('phone', digits);
    } else {
      setWhatsappDisplay(formatted);
      setValue('whatsapp', digits);
    }
  };

  const handleFormSubmit = async (data: IntegrationFormData) => {
    const payload: IntegrationMemberPayload = {
      name: data.name.trim(),
      birth: data.birth ? (formatDateToISO(data.birth) || data.birth) : null,
      gender: data.gender ? (data.gender as IntegrationGender) : null,
      marital_status: data.marital_status ? (data.marital_status as IntegrationMaritalStatus) : null,
      phone: data.phone && data.phone.trim() !== '' ? data.phone.trim() : null,
      whatsapp: data.whatsapp && data.whatsapp.trim() !== '' ? data.whatsapp.trim() : null,
      expected_admission_type: data.expected_admission_type ? (data.expected_admission_type as IntegrationAdmissionType) : null,
      expected_congregation_id: data.expected_congregation_id && data.expected_congregation_id !== '' ? data.expected_congregation_id : null,
      mentor_id: data.mentor_id && data.mentor_id !== '' ? data.mentor_id : null,
      notes: data.notes && data.notes.trim() !== '' ? data.notes.trim() : null,
      ...ecclesiasticalFieldsFromForm(data),
    };

    if (mode === 'edit') {
      payload.status = data.status ? (data.status as IntegrationStatus) : undefined;
    }

    await onSubmit(payload);
  };

  return (
    <form id={formId} onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Informações pessoais
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Nome completo"
            placeholder="Informe o nome"
            {...register('name')}
            error={errors.name?.message}
            disabled={isLoading}
          />

          <Input
            label="Data de nascimento"
            placeholder="DD/MM/AAAA"
            value={birthDisplay}
            onChange={handleBirthChange}
            error={errors.birth?.message}
            disabled={isLoading}
          />

          <Select
            options={genderOptions.map(option => ({ value: option.value, label: option.label }))}
            value={watch('gender') ?? ''}
            onChange={(value) => setValue('gender', value as IntegrationFormData['gender'])}
            label="Gênero"
            placeholder="Selecione"
            disabled={isLoading}
          />

          <Select
            options={maritalStatusOptions.map(option => ({ value: option.value, label: option.label }))}
            value={watch('marital_status') ?? ''}
            onChange={(value) => setValue('marital_status', value as IntegrationFormData['marital_status'])}
            label="Estado civil"
            placeholder="Selecione"
            disabled={isLoading}
          />

          <Input
            label="Telefone"
            placeholder="(11) 3333-3333"
            value={phoneDisplay}
            onChange={(e) => handlePhoneChange(e, 'phone')}
            maxLength={15}
            error={errors.phone?.message}
            disabled={isLoading}
          />

          <Input
            label="WhatsApp"
            placeholder="(11) 99999-9999"
            value={whatsappDisplay}
            onChange={(e) => handlePhoneChange(e, 'whatsapp')}
            maxLength={15}
            error={errors.whatsapp?.message}
            disabled={isLoading}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Informações eclesiásticas
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            options={admissionTypeOptions.map(option => ({ value: option.value, label: option.label }))}
            value={watch('expected_admission_type') ?? ''}
            onChange={(value) => setValue('expected_admission_type', value as IntegrationFormData['expected_admission_type'])}
            label="Tipo de recebimento previsto"
            placeholder="Selecione"
            disabled={isLoading}
          />

          <Select
            options={congregationOptions}
            value={watch('expected_congregation_id') ?? ''}
            onChange={(value) => {
              setValue('expected_congregation_id', value as IntegrationFormData['expected_congregation_id']);
              // Troca de congregação invalida mentor de outra congregação
              if (mentorId) {
                setValue('mentor_id', '');
                setSelectedMentorLabel('');
                clearErrors('mentor_id');
              }
            }}
            label="Congregação prevista"
            placeholder="Selecione"
            disabled={isLoading || loadingFilters}
            helperText={loadingFilters ? 'Carregando congregações...' : undefined}
          />
        </div>
        <EcclesiasticalQuestionnaire
          churchName={churchName}
          isLoading={isLoading}
          register={register}
          watch={watch}
          setValue={setValue}
          errors={errors}
        />
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Acompanhamento
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div id="integration_mentor">
            <Select
              options={mentorSelectOptions}
              value={mentorId}
              onChange={handleMentorChange}
              label="Responsável / Discipulador"
              placeholder="Digite para buscar"
              disabled={isLoading}
              helperText={
                expectedCongregationId
                  ? 'Somente membros da congregação prevista'
                  : 'Defina a congregação prevista para filtrar responsáveis'
              }
              error={errors.mentor_id?.message || serverFieldErrors?.mentor_id}
              searchable
              onSearchChange={setMentorSearch}
            />
          </div>

          {mode === 'edit' && (
            <Select
              options={statusOptions.map(option => ({ value: option.value, label: option.label }))}
              value={watch('status') ?? ''}
              onChange={(value) => setValue('status', value as IntegrationFormData['status'])}
              label="Status"
              placeholder="Selecione"
              disabled={isLoading}
            />
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="integration_notes" className="block text-sm font-medium text-brand-700">
              Observações
            </label>
            <span className="text-xs text-muted" aria-live="polite">
              {notesValue.length}/1000
            </span>
          </div>
          <textarea
            id="integration_notes"
            {...register('notes')}
            maxLength={1000}
            className="w-full min-h-[100px] rounded-lg border border-primary/15 bg-white px-3 py-2 text-[16px] md:text-[15px] text-[#222] placeholder-[#888] focus:border-accent-500 focus:ring-1 focus:ring-accent-500/25 focus:outline-none transition-colors"
            placeholder="Anotações sobre o acompanhamento deste integrante"
            disabled={isLoading}
          />
          {errors.notes?.message ? (
            <p className="mt-1 text-sm text-red-600">{errors.notes.message}</p>
          ) : null}
        </div>
      </div>

      {showActions && (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isLoading} className="min-h-11 w-full sm:w-auto">
            Cancelar
          </Button>
          <Button type="submit" disabled={isLoading} className="min-h-11 w-full sm:w-auto">
            {mode === 'create' ? 'Cadastrar integrante' : 'Salvar alterações'}
          </Button>
        </div>
      )}
    </form>
  );
}
