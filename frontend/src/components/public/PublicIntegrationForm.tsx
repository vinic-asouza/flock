'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import {
  IntegrationMemberPayload,
  IntegrationGender,
  IntegrationMaritalStatus
} from '@/types';
import {
  EcclesiasticalQuestionnaire,
  ecclesiasticalDefaultValues,
  ecclesiasticalFieldsFromForm,
  ecclesiasticalQuestionnaireSchema,
} from '@/components/integration/EcclesiasticalQuestionnaire';
import { validatePhone } from '@/utils/validations';

const integrationSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  birth: z
    .string()
    .optional()
    .refine((val) => {
      if (!val || val.trim() === '') return true;
      const date = new Date(val);
      return !isNaN(date.getTime()) && date <= new Date();
    }, 'Data de nascimento inválida ou futura'),
  gender: z.union([z.literal(''), z.enum(['masculino', 'feminino'])]).optional(),
  marital_status: z.union([
    z.literal(''),
    z.enum(['solteiro', 'casado', 'divorciado', 'viuvo', 'outro'])
  ]).optional(),
  // Fixo: 10 dígitos. Celular: 11 dígitos com 9 após o DDD (nunca 11 sem o 9).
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
}).merge(ecclesiasticalQuestionnaireSchema);

type IntegrationFormData = z.infer<typeof integrationSchema>;

interface PublicIntegrationFormProps {
  onSubmit: (payload: IntegrationMemberPayload) => Promise<void>;
  onCancel?: () => void;
  isLoading?: boolean;
  churchName?: string;
  submitDisabled?: boolean;
}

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

const formatPhone = (value: string): string => {
  const numbers = value.replace(/\D/g, '');
  if (numbers.length <= 10) {
    return numbers.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  } else {
    return numbers.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
};

export function PublicIntegrationForm({
  onSubmit,
  onCancel,
  isLoading = false,
  churchName,
  submitDisabled = false,
}: PublicIntegrationFormProps) {

  const [phoneDisplay, setPhoneDisplay] = useState('');
  const [whatsappDisplay, setWhatsappDisplay] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset
  } = useForm<IntegrationFormData>({
    resolver: zodResolver(integrationSchema),
    defaultValues: {
      name: '',
      birth: '',
      gender: '',
      marital_status: '',
      phone: '',
      whatsapp: '',
      ...ecclesiasticalDefaultValues,
    }
  });

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'phone' | 'whatsapp') => {
    const value = e.target.value;
    const formatted = formatPhone(value);

    if (field === 'phone') {
      setPhoneDisplay(formatted);
      setValue('phone', value.replace(/\D/g, ''));
    } else {
      setWhatsappDisplay(formatted);
      setValue('whatsapp', value.replace(/\D/g, ''));
    }
  };

  const handleFormSubmit = async (data: IntegrationFormData) => {
    const payload: IntegrationMemberPayload = {
      name: data.name.trim(),
      birth: data.birth ? data.birth : null,
      gender: data.gender ? (data.gender as IntegrationGender) : null,
      marital_status: data.marital_status ? (data.marital_status as IntegrationMaritalStatus) : null,
      phone: data.phone && data.phone.trim() !== '' ? data.phone.trim() : null,
      whatsapp: data.whatsapp && data.whatsapp.trim() !== '' ? data.whatsapp.trim() : null,
      expected_admission_type: null,
      mentor_id: null,
      notes: null,
      ...ecclesiasticalFieldsFromForm(data),
    };

    await onSubmit(payload);

    setPhoneDisplay('');
    setWhatsappDisplay('');
    reset();
  };

  useEffect(() => {
    register('gender');
    register('marital_status');
    register('evangelical_family');
    register('is_baptized');
    register('baptism_type');
    register('previous_church_active');
    register('sunday_attendance');
    register('weekly_activities');
  }, [register]);

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6 p-4 sm:p-6">
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Informações pessoais
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Nome completo *"
            placeholder="Informe o nome"
            {...register('name')}
            error={errors.name?.message}
            disabled={isLoading}
          />

          <Input
            label="Data de nascimento"
            type="date"
            {...register('birth')}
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
            placeholder="(00) 00000-0000"
            value={phoneDisplay}
            onChange={(e) => handlePhoneChange(e, 'phone')}
            maxLength={15}
            error={errors.phone?.message}
            disabled={isLoading}
          />

          <Input
            label="WhatsApp"
            placeholder="(00) 00000-0000"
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
        <EcclesiasticalQuestionnaire
          churchName={churchName}
          isLoading={isLoading}
          register={register}
          watch={watch}
          setValue={setValue}
          errors={errors}
        />
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3 pt-6 border-t border-primary/10">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isLoading} className="min-h-11 w-full sm:w-auto">
            Cancelar
          </Button>
        )}
        <Button type="submit" isLoading={isLoading} disabled={isLoading || submitDisabled} className="min-h-11 w-full sm:w-auto">
          Enviar Cadastro
        </Button>
      </div>
    </form>
  );
}
