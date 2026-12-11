'use client';

import { useState, useEffect, useRef } from 'react';
import { useForm, FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { useFiltersData } from '@/hooks/useFiltersData';
import { useIbgeData } from '@/hooks/useIbgeData';
import { useProfessions } from '@/hooks/useProfessions';
import { apiService } from '@/services/api';
import { Group } from '@/types';
import { fetchCEPData, validateDateFormat } from '@/utils/validations';
import { calculateAge, formatDateToISO, formatPhone, maskPhoneInput, normalizeBrazilPhoneDigits } from '@/utils';
import { getPrimaryCongregationId, getCongregationDisplayName } from '@/utils/congregation';
import {
  DEFAULT_CONGREGATION_SET_VALUE_OPTIONS,
  USER_FIELD_SET_VALUE_OPTIONS,
  createMemberCloseNeedsConfirm,
} from '@/utils/memberFormSetValueOptions';
import { applySpouseFieldsByMaritalStatus } from '@/utils/spouseFieldsByMaritalStatus';
import { memberSchema, MemberFormData, CONTACT_REQUIRED_MESSAGE, hasPhoneOrWhatsapp } from './memberFormSchema';

interface Child {
  id?: string;
  name: string;
  birth?: string;
  dependent?: boolean;
}

interface Member {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  minor_without_own_contact?: boolean;
  communication_consent_at?: string | null;
  communication_consent_source?: 'internal' | 'public' | 'import' | null;
  whatsapp?: string;
  birth: string;
  gender: string;
  marital_status: string;
  nationality?: string;
  hometown?: string;
  document?: string;
  spouse?: string;
  wedding_date?: string;
  spouse_is_member?: boolean;
  occupation?: string;
  address?: string;
  address_number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  cep?: string;
  baptism_date?: string;
  father_name?: string;
  father_is_member?: 'sim' | 'nao' | 'falecido';
  mother_name?: string;
  mother_is_member?: 'sim' | 'nao' | 'falecido';
  admission?: string;
  admission_date?: string;
  congregation_id?: string;
  children?: Child[];
  active: boolean;
  congregation?: { id: string; name: string; abbreviation?: string | null; address: string; city: string; state: string; leader?: string; phone?: string } | null;
  groups?: Array<{ id: string; name: string; status: boolean; congregation_id?: string | null; memberGroupId?: string; addedAt?: string; congregations?: { id: string; name: string; abbreviation?: string | null } | null }>;
}

interface MemberFormProps {
  member?: Member | null;
  onSubmit: (data: MemberFormData) => Promise<void>;
  onCancel: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  isLoading?: boolean;
  mode: 'create' | 'edit';
  error?: string | null;
}


const formatCEP = (value: string): string => {
  const n = value.replace(/\D/g, '');
  return n.replace(/(\d{5})(\d{3})/, '$1-$2');
};

const formatDateFromISO = (value: string | null | undefined): string => {
  if (!value) return '';
  if (value.includes('/')) return value;
  const datePart = value.includes('T') ? value.split('T')[0] : value;
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
  }
  try {
    const date = new Date(value);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  } catch { return ''; }
};

const applyDateMask = (value: string): string => {
  const n = value.replace(/\D/g, '').slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
};

const calcularIdade = (birth: string): number | null => {
  if (!birth) return null;
  const parts = birth.split('T')[0].split('-').map(Number);
  if (parts.length < 3) return null;
  const [bYear, bMonth, bDay] = parts;
  if (isNaN(bYear) || isNaN(bMonth) || isNaN(bDay)) return null;
  const today = new Date();
  let age = today.getFullYear() - bYear;
  if (today.getMonth() + 1 < bMonth || (today.getMonth() + 1 === bMonth && today.getDate() < bDay)) age--;
  return age >= 0 ? age : null;
};

// Componente auxiliar para radio sim/não
function RadioSimNao({ label, value, onChange, disabled }: { label: string; value?: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-brand-700">{label}</span>
      <div className="flex items-center min-h-[42px] gap-4 flex-wrap">
        {[{ v: true, l: 'Sim' }, { v: false, l: 'Não' }].map(({ v, l }) => (
          <label key={l} className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={value === v}
              onChange={() => onChange(v)}
              disabled={disabled}
              className="h-4 w-4 text-primary focus:ring-accent-500 border-primary/15"
            />
            <span className="text-sm text-brand-700">{l}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function RadioSimNaoFalecido({ label, value, onChange, disabled }: { label: string; value?: 'sim' | 'nao' | 'falecido'; onChange: (v: 'sim' | 'nao' | 'falecido') => void; disabled?: boolean }) {
  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-brand-700">{label}</span>
      <div className="flex items-center min-h-[42px] gap-4 flex-wrap">
        {[{ v: 'sim', l: 'Sim' }, { v: 'nao', l: 'Não' }, { v: 'falecido', l: 'Falecido(a)' }].map(({ v, l }) => (
          <label key={v} className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={value === v}
              onChange={() => onChange(v as 'sim' | 'nao' | 'falecido')}
              disabled={disabled}
              className="h-4 w-4 text-primary focus:ring-accent-500 border-primary/15"
            />
            <span className="text-sm text-brand-700">{l}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function MemberForm({ member, onSubmit, onCancel, onDirtyChange, isLoading = false, mode, error }: MemberFormProps) {
  const { congregations, loading: filtersLoading, error: filtersError, reload: reloadFilters } = useFiltersData();
  const { states, cities, loadingCities, fetchCities } = useIbgeData();
  const { professions, loading: professionsLoading } = useProfessions();

  const [phoneDisplay, setPhoneDisplay] = useState('');
  const [whatsappDisplay, setWhatsappDisplay] = useState('');
  const [cepDisplay, setCepDisplay] = useState('');
  const [birthDisplay, setBirthDisplay] = useState('');
  const [weddingDateDisplay, setWeddingDateDisplay] = useState('');
  const [admissionDateDisplay, setAdmissionDateDisplay] = useState('');
  const [loadingCEP, setLoadingCEP] = useState(false);
  const [children, setChildren] = useState<Child[]>([]);
  const [childrenBirthDisplays, setChildrenBirthDisplays] = useState<Record<number, string>>({});
  const [isInfantMember, setIsInfantMember] = useState(false);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [availableGroups, setAvailableGroups] = useState<Group[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [occupationOtherError, setOccupationOtherError] = useState('');
  const [validationSummary, setValidationSummary] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [duplicateWarnings, setDuplicateWarnings] = useState<Array<'name_birth' | 'email'>>([]);
  const acknowledgeRef = useRef(false);
  const congregationRetryRef = useRef(false);
  const contactSectionRef = useRef<HTMLDivElement>(null);
  const prevMemberRef = useRef<Member | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    setValue,
    setError,
    clearErrors,
    getValues,
    watch,
    reset,
    trigger,
  } = useForm<MemberFormData>({
    resolver: zodResolver(memberSchema),
    defaultValues: mode === 'create' ? {
      name: '',
      email: '',
      phone: '',
      whatsapp: '',
      birth: '',
      hometown: '',
      nationality: '',
      document: '',
      occupation: '',
      occupation_other: '',
      wedding_date: '',
      spouse: '',
      father_name: '',
      mother_name: '',
      address: '',
      address_number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      cep: '',
      baptism_date: '',
      admission: '',
      admission_date: '',
      active: true,
      // Vazios no Integrar / create: usuário deve escolher (DEV-238 G1/G2)
      gender: '',
      marital_status: '',
      congregation_id: '',
      minor_without_own_contact: false,
      communication_consent: false,
    } : {},
    shouldUnregister: false,
  });

  const handleInvalidSubmit = (formErrors: FieldErrors<MemberFormData>) => {
    if (
      formErrors.congregation_id &&
      defaultCongregationId &&
      !getValues('congregation_id') &&
      !congregationRetryRef.current
    ) {
      congregationRetryRef.current = true;
      setValue('congregation_id', defaultCongregationId, {
        shouldValidate: true,
        shouldDirty: true,
        shouldTouch: true,
      });
      void handleSubmit(handleFormSubmit)();
      return;
    }

    setValidationSummary('Verifique os campos destacados.');

    const occupation = getValues('occupation');
    if (occupation === 'Outra' && !getValues('occupation_other')?.trim()) {
      setError('occupation_other', {
        type: 'manual',
        message: 'Por favor, especifique a profissão',
      });
      setOccupationOtherError('Por favor, especifique a profissão');
    }

    const firstField = Object.keys(formErrors)[0];
    if (firstField) {
      const el = document.querySelector<HTMLElement>(`[name="${firstField}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus?.();
        return;
      }
    }
    errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const selectedState = watch('state');
  const selectedOccupation = watch('occupation');
  const occupationOtherValue = watch('occupation_other');
  const selectedMaritalStatus = watch('marital_status');
  const selectedCongregationId = watch('congregation_id');

  const isCasado = selectedMaritalStatus === 'Casado' || selectedMaritalStatus === 'União Estável';

  useEffect(() => {
    // Somente erro de API: validação client-side já faz scroll no handleInvalidSubmit
    if (error && errorRef.current) {
      errorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [error]);

  const defaultCongregationId =
    mode === 'create' && !filtersLoading ? getPrimaryCongregationId(congregations) : '';

  // O campo pode aparecer preenchido antes do valor entrar no formulário.
  // Grava o id da principal e valida, sem sujar o form (X fecha direto se só houver default).
  useEffect(() => {
    if (!defaultCongregationId || getValues('congregation_id')) return;
    setValue('congregation_id', defaultCongregationId, DEFAULT_CONGREGATION_SET_VALUE_OPTIONS);
  }, [defaultCongregationId, getValues, setValue]);

  // Preencher formulário ao editar
  useEffect(() => {
    if (!member) { prevMemberRef.current = null; return; }
    if (prevMemberRef.current?.id === member.id) return;
    prevMemberRef.current = member;
    setValidationSummary(null);

    const asStr = (value: string | null | undefined) => value ?? '';
    const asBool = (value: boolean | null | undefined) =>
      value === null || value === undefined ? undefined : value;
    const genderValues = ['Masculino', 'Feminino'] as const;
    const maritalValues = ['Solteiro', 'Casado', 'Divorciado', 'Viúvo', 'Outro', 'União Estável'] as const;
    const parentMemberValues = ['sim', 'nao', 'falecido'] as const;

    setValue('name', member.name);
    setValue('email', asStr(member.email));
    setValue('phone', asStr(member.phone));
    setValue('whatsapp', asStr(member.whatsapp));
    setValue('birth', formatDateFromISO(member.birth));
    setValue(
      'gender',
      genderValues.includes(member.gender as typeof genderValues[number])
        ? (member.gender as typeof genderValues[number])
        : ''
    );
    setValue('minor_without_own_contact', Boolean(member.minor_without_own_contact));
    setValue('communication_consent', Boolean(member.communication_consent_at));
    setValue(
      'marital_status',
      maritalValues.includes(member.marital_status as typeof maritalValues[number])
        ? (member.marital_status as typeof maritalValues[number])
        : ''
    );
    setValue('hometown', asStr(member.hometown));
    setValue('wedding_date', formatDateFromISO(member.wedding_date));
    setValue('spouse', asStr(member.spouse));
    setValue('spouse_is_member', asBool(member.spouse_is_member));
    setValue('father_name', asStr(member.father_name));
    setValue(
      'father_is_member',
      member.father_is_member && parentMemberValues.includes(member.father_is_member)
        ? member.father_is_member
        : undefined
    );
    setValue('mother_name', asStr(member.mother_name));
    setValue(
      'mother_is_member',
      member.mother_is_member && parentMemberValues.includes(member.mother_is_member)
        ? member.mother_is_member
        : undefined
    );

    setValue('address', asStr(member.address));
    setValue('address_number', asStr(member.address_number));
    setValue('complement', asStr(member.complement));
    setValue('neighborhood', asStr(member.neighborhood));
    setValue('city', asStr(member.city));
    setValue('state', asStr(member.state));
    setValue('cep', member.cep ? member.cep.replace(/\D/g, '') : '');

    setValue('baptism_date', formatDateFromISO(member.baptism_date));
    setValue('admission', asStr(member.admission));
    setValue('admission_date', formatDateFromISO(member.admission_date));

    const admissionType = asStr(member.admission);
    setIsInfantMember(['Batismo Infantil', 'Apresentação (sem batismo)', 'Batismo não professo (Criança)', 'Apresentação (Criança)'].includes(admissionType));

    setValue('active', member.active);

    if (member.children?.length) {
      const formatted = member.children.map(c => ({ ...c, birth: c.birth ? (c.birth.includes('/') ? c.birth : formatDateFromISO(c.birth)) : undefined }));
      setChildren(formatted);
      setValue('children', formatted);
      const displays: Record<number, string> = {};
      formatted.forEach((c, i) => { if (c.birth) displays[i] = c.birth; });
      setChildrenBirthDisplays(displays);
    } else {
      setChildren([]);
      setValue('children', []);
      setChildrenBirthDisplays({});
    }

    const congregationId = member.congregation?.id || member.congregation_id || '';
    setValue('congregation_id', congregationId);

    if (member.groups?.length) {
      setSelectedGroups(member.groups.map(g => g.id));
    } else {
      setSelectedGroups([]);
    }
  }, [member, setValue]);

  // Re-mapear profissão quando a lista carregar após abrir o membro (DEV-236 item 28)
  useEffect(() => {
    if (!member || professionsLoading) return;

    const occupation = (member.occupation ?? '').trim();
    if (!occupation) {
      setValue('occupation', '');
      setValue('occupation_other', '');
      return;
    }

    const isStandard = professions.some((p) => p.name === occupation);
    const currentOcc = getValues('occupation');
    const currentOther = getValues('occupation_other') ?? '';

    if (isStandard) {
      if (currentOcc !== occupation || currentOther !== '') {
        setValue('occupation', occupation);
        setValue('occupation_other', '');
      }
      return;
    }

    if (currentOcc !== 'Outra' || currentOther !== occupation) {
      setValue('occupation', 'Outra');
      setValue('occupation_other', occupation);
    }
  }, [member, professions, professionsLoading, getValues, setValue]);

  // Carregar ministérios disponíveis da congregação (não muta selectedGroups —
  // hidratação fica no efeito do member; troca de congregação limpa no Select).
  useEffect(() => {
    let cancelled = false;
    const loadGroups = async () => {
      try {
        setLoadingGroups(true);
        const response = await apiService.listGroups({ congregation_id: selectedCongregationId });
        if (!cancelled) setAvailableGroups(response);
      } catch {
        if (!cancelled) setAvailableGroups([]);
      } finally {
        if (!cancelled) setLoadingGroups(false);
      }
    };
    if (selectedCongregationId && (mode === 'create' || (mode === 'edit' && member))) {
      loadGroups();
    } else {
      setAvailableGroups([]);
    }
    return () => { cancelled = true; };
  }, [selectedCongregationId, mode, member?.id]);

  // Carregar cidades ao selecionar estado
  useEffect(() => {
    if (selectedState) {
      const state = states.find(s => s.sigla === selectedState);
      if (state) fetchCities(state.id.toString());
    }
  }, [selectedState, states, fetchCities]);

  // Carregar cidades ao abrir no modo edit
  useEffect(() => {
    if (member?.state && states.length > 0) {
      const state = states.find(s => s.sigla === member.state);
      if (state) fetchCities(state.id.toString());
    }
  }, [member, states, fetchCities]);

  // Limpar erro de profissão ao digitar
  useEffect(() => {
    if (occupationOtherError && occupationOtherValue?.trim()) setOccupationOtherError('');
  }, [occupationOtherValue, occupationOtherError]);

  // Inicializar displays ao editar
  useEffect(() => {
    if (!member) return;
    if (member.phone) setPhoneDisplay(formatPhone(member.phone));
    if (member.whatsapp) setWhatsappDisplay(formatPhone(member.whatsapp));
    if (member.cep) setCepDisplay(formatCEP(member.cep));
    if (member.birth) setBirthDisplay(formatDateFromISO(member.birth));
    if (member.wedding_date) setWeddingDateDisplay(formatDateFromISO(member.wedding_date));
    if (member.admission_date) setAdmissionDateDisplay(formatDateFromISO(member.admission_date));
  }, [member]);

  const birthValue = watch('birth');
  const memberAge = (() => {
    if (!birthValue || birthValue.length < 10) return null;
    const iso = formatDateToISO(birthValue);
    return iso ? calculateAge(iso) : null;
  })();

  useEffect(() => {
    onDirtyChange?.(
      createMemberCloseNeedsConfirm({
        formDirty: isDirty,
        childrenCount: children.length,
        selectedGroupsCount: selectedGroups.length,
      })
    );
  }, [isDirty, children.length, selectedGroups.length, onDirtyChange]);

  const applyPhoneFromRaw = (raw: string, field: 'phone' | 'whatsapp') => {
    const formatted = maskPhoneInput(raw);
    const digits = normalizeBrazilPhoneDigits(raw);
    if (field === 'phone') {
      setPhoneDisplay(formatted);
      setValue('phone', digits, { shouldValidate: true, shouldDirty: true });
    } else {
      setWhatsappDisplay(formatted);
      setValue('whatsapp', digits, { shouldValidate: true, shouldDirty: true });
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'phone' | 'whatsapp') => {
    applyPhoneFromRaw(e.target.value, field);
  };

  // Colar "+55…" passa do maxLength; ler clipboard cru antes do corte do browser
  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>, field: 'phone' | 'whatsapp') => {
    e.preventDefault();
    applyPhoneFromRaw(e.clipboardData.getData('text'), field);
  };

  const handleCEPChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCEP(e.target.value);
    setCepDisplay(formatted);
    const clean = e.target.value.replace(/\D/g, '');
    setValue('cep', clean, USER_FIELD_SET_VALUE_OPTIONS);
    if (clean.length === 8) {
      clearErrors('cep');
      void trigger('cep');
      setLoadingCEP(true);
      try {
        const data = await fetchCEPData(clean);
        if (data) {
          if (data.logradouro) setValue('address', data.logradouro, USER_FIELD_SET_VALUE_OPTIONS);
          if (data.bairro) setValue('neighborhood', data.bairro, USER_FIELD_SET_VALUE_OPTIONS);
          if (data.localidade) setValue('city', data.localidade, USER_FIELD_SET_VALUE_OPTIONS);
          if (data.uf) {
            setValue('state', data.uf, USER_FIELD_SET_VALUE_OPTIONS);
            const state = states.find(s => s.sigla === data.uf);
            if (state) fetchCities(state.id.toString());
          }
          clearErrors(['address', 'neighborhood', 'city', 'state']);
        }
      } catch { /* silenciar */ }
      finally { setLoadingCEP(false); }
    }
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'birth' | 'admission_date' | 'wedding_date') => {
    const formatted = applyDateMask(e.target.value);
    if (field === 'birth') {
      setBirthDisplay(formatted);
      setValue('birth', formatted, { shouldDirty: true });
      if (formatted.length === 10) {
        if (!validateDateFormat(formatted)) {
          setError('birth', { type: 'manual', message: 'Data inválida. Use DD/MM/YYYY' });
        } else {
          const iso = formatDateToISO(formatted);
          if (iso && new Date(iso) > new Date()) {
            setError('birth', { type: 'manual', message: 'Data de nascimento não pode ser no futuro.' });
          } else {
            clearErrors('birth');
          }
        }
      }
    } else if (field === 'admission_date') {
      setAdmissionDateDisplay(formatted);
      setValue('admission_date', formatted, { shouldDirty: true });
      if (formatted.length === 10 && !validateDateFormat(formatted)) setError('admission_date', { type: 'manual', message: 'Data inválida. Use DD/MM/YYYY' });
      else if (formatted.length === 10) clearErrors('admission_date');
    } else {
      setWeddingDateDisplay(formatted);
      setValue('wedding_date', formatted, { shouldDirty: true });
    }
  };

  const handleFormSubmit = async (data: MemberFormData) => {
    if (data.occupation === 'Outra' && !data.occupation_other?.trim()) {
      setError('occupation_other', { type: 'manual', message: 'Por favor, especifique a profissão' });
      setValidationSummary('Verifique os campos destacados.');
      errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    setOccupationOtherError('');
    setValidationSummary(null);

    const syncedChildren = children.map((c) => ({
      name: c.name,
      birth: c.birth,
      dependent: c.dependent,
    }));
    setValue('children', syncedChildren, { shouldValidate: true });
    if (syncedChildren.some((c) => !c.name?.trim())) {
      setValidationSummary('Verifique os campos destacados.');
      errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const birthIso = formatDateToISO(data.birth);
    const age = birthIso ? calculateAge(birthIso) : null;
    if (age !== null && age >= 18 && !hasPhoneOrWhatsapp(data)) {
      setContactError(CONTACT_REQUIRED_MESSAGE);
      contactSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      document.querySelector<HTMLInputElement>('input[name="phone"], input[placeholder*="3333"]')?.focus();
      return;
    }
    setContactError(null);

    const childrenWithISO = children.map(c => ({
      name: c.name,
      birth: c.birth ? formatDateToISO(c.birth) || undefined : undefined,
      dependent: c.dependent,
    }));

    const admissionDateISO = formatDateToISO(data.admission_date) || '';
    let baptismDateISO: string | undefined;
    if (data.admission === 'Batismo' || data.admission === 'Batismo Infantil') baptismDateISO = admissionDateISO;

    const payload = applySpouseFieldsByMaritalStatus({
      ...data,
      name: (data.name ?? '').trim().replace(/\s+/g, ' '),
      birth: formatDateToISO(data.birth) || '',
      baptism_date: baptismDateISO,
      admission_date: admissionDateISO,
      wedding_date: data.wedding_date ? formatDateToISO(data.wedding_date) || undefined : undefined,
      occupation: data.occupation === 'Outra' ? (data.occupation_other || '') : data.occupation,
      occupation_other: undefined,
      congregation_id: data.congregation_id || defaultCongregationId,
      children: childrenWithISO,
      groups: selectedGroups,
      minor_without_own_contact: false,
      communication_consent: Boolean(data.communication_consent),
      acknowledgeDuplicates: acknowledgeRef.current,
    });

    try {
      await onSubmit(payload);
      acknowledgeRef.current = false;
      setDuplicateWarnings([]);
    } catch (err) {
      const enhanced = err as { status?: number; originalError?: { warnings?: Array<'name_birth' | 'email'> } };
      if (enhanced.status === 409 && Array.isArray(enhanced.originalError?.warnings)) {
        setDuplicateWarnings(enhanced.originalError.warnings);
        acknowledgeRef.current = false;
        return;
      }
      throw err;
    }

    if (mode === 'create') {
      setPhoneDisplay(''); setWhatsappDisplay(''); setCepDisplay('');
      setBirthDisplay(''); setAdmissionDateDisplay(''); setWeddingDateDisplay('');
      setOccupationOtherError('');
      setChildren([]); setChildrenBirthDisplays({});
      reset();
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(handleFormSubmit, handleInvalidSubmit)} className="space-y-6 p-4 sm:p-6">

      {/* ─── INFORMAÇÕES BÁSICAS ─── */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Informações Básicas
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Linha 1: Nome + Data de Nascimento */}
          <Input
            label="Nome Completo *"
            placeholder="Digite o nome completo"
            error={errors.name?.message}
            isLoading={isLoading}
            {...register('name')}
          />
          <Input
            label="Data de Nascimento *"
            placeholder="DD/MM/AAAA"
            value={birthDisplay}
            onChange={(e) => handleDateChange(e, 'birth')}
            maxLength={10}
            error={errors.birth?.message}
            isLoading={isLoading}
          />

          {/* Linha 2: Natural de + Gênero */}
          <Input
            label="Natural de (Cidade de origem)"
            placeholder="Ex: São Paulo - SP"
            error={errors.hometown?.message}
            isLoading={isLoading}
            {...register('hometown')}
          />
          <Select
            label="Gênero *"
            value={watch('gender') || ''}
            onChange={(value) =>
              setValue('gender', value as MemberFormData['gender'], USER_FIELD_SET_VALUE_OPTIONS)
            }
            options={[
              { value: '', label: 'Selecione o gênero' },
              { value: 'Masculino', label: 'Masculino' },
              { value: 'Feminino', label: 'Feminino' },
            ]}
            placeholder="Selecione o gênero"
            error={errors.gender?.message}
            disabled={isLoading}
          />

          {/* Linha 3: Profissão */}
          <Select
            label="Profissão"
            value={selectedOccupation || ''}
            onChange={(value) => setValue('occupation', value, USER_FIELD_SET_VALUE_OPTIONS)}
            options={[
              { value: '', label: 'Selecione a profissão' },
              ...professions.map(p => ({ value: p.name, label: p.name })),
              { value: 'Outra', label: 'Outra' },
            ]}
            placeholder="Selecione a profissão"
            disabled={professionsLoading || isLoading}
            searchable={true}
          />
          {selectedOccupation === 'Outra' && (
            <Input
              label="Especifique a profissão *"
              placeholder="Digite a profissão"
              error={occupationOtherError || errors.occupation_other?.message}
              isLoading={isLoading}
              {...register('occupation_other')}
            />
          )}

          {/* Linha 4: Estado Civil + Data do Casamento */}
          <Select
            label="Estado Civil *"
            value={watch('marital_status') || ''}
            onChange={(value) =>
              setValue(
                'marital_status',
                value as MemberFormData['marital_status'],
                USER_FIELD_SET_VALUE_OPTIONS
              )
            }
            options={[
              { value: '', label: 'Selecione o estado civil' },
              { value: 'Solteiro', label: 'Solteiro(a)' },
              { value: 'Casado', label: 'Casado(a)' },
              { value: 'União Estável', label: 'União Estável' },
              { value: 'Divorciado', label: 'Divorciado(a)' },
              { value: 'Viúvo', label: 'Viúvo(a)' },
              { value: 'Outro', label: 'Outro' },
            ]}
            placeholder="Selecione o estado civil"
            error={errors.marital_status?.message}
            disabled={isLoading}
          />
          {isCasado && (
            <Input
              label={selectedMaritalStatus === 'União Estável' ? 'Data da União' : 'Data do Casamento'}
              placeholder="DD/MM/AAAA"
              value={weddingDateDisplay}
              onChange={(e) => handleDateChange(e, 'wedding_date')}
              maxLength={10}
              error={errors.wedding_date?.message}
              isLoading={isLoading}
            />
          )}

          {/* Linha 5: Cônjuge + É membro? (se casado/união estável) */}
          {isCasado && (
            <>
              <Input
                label="Nome do Cônjuge"
                placeholder="Nome completo do cônjuge"
                error={errors.spouse?.message}
                isLoading={isLoading}
                {...register('spouse')}
              />
              <RadioSimNao
                label="Cônjuge é membro da igreja?"
                value={watch('spouse_is_member')}
                onChange={(v) => setValue('spouse_is_member', v, USER_FIELD_SET_VALUE_OPTIONS)}
                disabled={isLoading}
              />
            </>
          )}

        </div>
      </div>

      {/* ─── FAMÍLIA ─── */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Família
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Nome do Pai"
            placeholder="Nome completo do pai"
            error={errors.father_name?.message}
            isLoading={isLoading}
            {...register('father_name')}
          />
          <RadioSimNaoFalecido
            label="É membro da igreja?"
            value={watch('father_is_member')}
            onChange={(v) => setValue('father_is_member', v, USER_FIELD_SET_VALUE_OPTIONS)}
            disabled={isLoading}
          />

          <Input
            label="Nome da Mãe"
            placeholder="Nome completo da mãe"
            error={errors.mother_name?.message}
            isLoading={isLoading}
            {...register('mother_name')}
          />
          <RadioSimNaoFalecido
            label="É membro da igreja?"
            value={watch('mother_is_member')}
            onChange={(v) => setValue('mother_is_member', v, USER_FIELD_SET_VALUE_OPTIONS)}
            disabled={isLoading}
          />
        </div>

        <div className="flex items-center justify-between border-b border-primary/10 pb-2 pt-2">
          <h4 className="text-base font-medium text-foreground">Filhos</h4>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              const next = [...children, { name: '', birth: '' }];
              setChildren(next);
              setValue('children', next, { shouldValidate: true });
            }}
            disabled={isLoading}
          >
            Adicionar Filho
          </Button>
        </div>

        {children.length === 0 ? (
          <p className="text-sm text-muted">Nenhum filho adicionado</p>
        ) : (
          <div className="space-y-4">
            {children.map((child, index) => (
              <div key={index} className="p-4 border border-primary/10 rounded-lg space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-medium text-brand-700">Filho {index + 1}</h4>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const next = children.filter((_, i) => i !== index);
                      setChildren(next);
                      setValue('children', next, { shouldValidate: true });
                      const displays = { ...childrenBirthDisplays };
                      delete displays[index];
                      const reindexed: Record<number, string> = {};
                      Object.keys(displays).forEach(k => {
                        const old = parseInt(k);
                        reindexed[old > index ? old - 1 : old] = displays[old];
                      });
                      setChildrenBirthDisplays(reindexed);
                    }}
                    disabled={isLoading}
                  >
                    Remover
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                  <div className="md:col-span-2">
                    <Input
                      label="Nome do Filho *"
                      placeholder="Nome completo"
                      value={child.name}
                      onChange={(e) => {
                        const next = [...children];
                        next[index] = { ...child, name: e.target.value };
                        setChildren(next);
                        setValue('children', next, { shouldValidate: true });
                      }}
                      error={errors.children?.[index]?.name?.message}
                      isLoading={isLoading}
                    />
                  </div>
                  <div className="md:col-span-1">
                    <Input
                      label="Data de Nascimento"
                      placeholder="DD/MM/AAAA"
                      value={childrenBirthDisplays[index] || ''}
                      onChange={(e) => {
                        const formatted = applyDateMask(e.target.value);
                        setChildrenBirthDisplays(prev => ({ ...prev, [index]: formatted }));
                        const next = [...children];
                        next[index] = { ...child, birth: formatted };
                        setChildren(next);
                        setValue('children', next, { shouldValidate: true });
                      }}
                      maxLength={10}
                      isLoading={isLoading}
                    />
                    {child.birth && (() => {
                      const iso = formatDateToISO(child.birth);
                      const age = iso ? calcularIdade(iso) : null;
                      return age !== null ? <p className="text-xs text-muted mt-1">{age} {age === 1 ? 'ano' : 'anos'}</p> : null;
                    })()}
                  </div>
                  <div className="md:col-span-1">
                    <RadioSimNao
                      label="Reside com você?"
                      value={child.dependent}
                      onChange={(v) => {
                        const next = [...children];
                        next[index] = { ...child, dependent: v };
                        setChildren(next);
                        setValue('children', next, { shouldValidate: true });
                      }}
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {errors.children?.message && typeof errors.children.message === 'string' && (
          <p className="text-sm text-red-600">{errors.children.message}</p>
        )}
      </div>

      {/* ─── CONTATO E ENDEREÇO ─── */}
      <div className="space-y-4" ref={contactSectionRef}>
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Contato e Endereço
        </h3>
        {memberAge !== null && memberAge >= 18 ? (
          <p className="text-sm text-muted">Maiores de 18 anos devem informar telefone ou WhatsApp.</p>
        ) : memberAge !== null && memberAge < 18 ? (
          <p className="text-sm text-muted">Menores de 18 anos não precisam informar telefone ou WhatsApp.</p>
        ) : (
          <p className="text-sm text-muted">Informe telefone ou WhatsApp para maiores de 18 anos.</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <Input
              label="Email"
              type="email"
              placeholder="email@exemplo.com"
              error={errors.email?.message}
              isLoading={isLoading}
              {...register('email')}
            />
          </div>
          <div className="md:col-span-1">
            <Input
              label="Telefone"
              placeholder="(11) 3333-3333"
              value={phoneDisplay}
              onChange={(e) => handlePhoneChange(e, 'phone')}
              onPaste={(e) => handlePhonePaste(e, 'phone')}
              maxLength={20}
              error={errors.phone?.message}
              isLoading={isLoading}
            />
          </div>
          <div className="md:col-span-1">
            <Input
              label="WhatsApp"
              placeholder="(11) 99999-9999"
              value={whatsappDisplay}
              onChange={(e) => handlePhoneChange(e, 'whatsapp')}
              onPaste={(e) => handlePhonePaste(e, 'whatsapp')}
              maxLength={20}
              error={errors.whatsapp?.message}
              isLoading={isLoading}
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-start gap-3 min-h-11 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border-primary/15 text-primary focus:ring-accent-500"
              disabled={isLoading}
              checked={Boolean(watch('communication_consent'))}
              onChange={(event) =>
                setValue('communication_consent', event.target.checked, USER_FIELD_SET_VALUE_OPTIONS)
              }
            />
            <span className="text-sm text-foreground">A igreja obteve consentimento para entrar em contato com esta pessoa.</span>
          </label>
          {contactError && (
            <Alert variant="error" message={contactError} />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <Input
            label="CEP"
            placeholder="12345-678"
            value={cepDisplay}
            onChange={handleCEPChange}
            maxLength={9}
            error={errors.cep?.message}
            isLoading={isLoading || loadingCEP}
            helperText={loadingCEP ? 'Consultando CEP...' : 'Digite o CEP para preencher automaticamente'}
          />
          <Select
            label="Estado *"
            value={watch('state') || ''}
            onChange={(value) => setValue('state', value, USER_FIELD_SET_VALUE_OPTIONS)}
            options={[
              { value: '', label: 'Selecione o estado' },
              ...states.map(s => ({ value: s.sigla, label: s.nome })),
            ]}
            disabled={isLoading}
            searchable={true}
            error={errors.state?.message}
          />
          <Select
            label="Cidade *"
            value={watch('city') || ''}
            onChange={(value) => setValue('city', value, USER_FIELD_SET_VALUE_OPTIONS)}
            options={[
              { value: '', label: !watch('state') ? 'Selecione o estado primeiro' : loadingCities ? 'Carregando...' : 'Selecione a cidade' },
              ...cities.map(c => ({ value: c.nome, label: c.nome })),
            ]}
            disabled={!watch('state') || loadingCities || isLoading}
            searchable={true}
            error={errors.city?.message}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Endereço *"
            placeholder="Rua das Flores"
            error={errors.address?.message}
            isLoading={isLoading}
            {...register('address')}
          />
          <Input
            label="Número"
            placeholder="123"
            error={errors.address_number?.message}
            isLoading={isLoading}
            {...register('address_number')}
          />
          <Input
            label="Bairro"
            placeholder="Centro"
            error={errors.neighborhood?.message}
            isLoading={isLoading}
            {...register('neighborhood')}
          />
          <Input
            label="Complemento"
            placeholder="Apartamento, bloco, etc."
            error={errors.complement?.message}
            isLoading={isLoading}
            {...register('complement')}
          />
        </div>
      </div>

      {/* ─── INFORMAÇÕES DE RECEBIMENTO ─── */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Informações de Recebimento
        </h3>

        <div className="p-4 bg-accent-50 border border-accent-500/20 rounded-lg space-y-1">
          <ul className="text-sm text-accent-600 space-y-1 list-disc list-inside">
            <li>Informe a forma e a data de recebimento na igreja.</li>
            <li>Para <strong>crianças</strong> sem profissão de fé, selecione a opção abaixo.</li>
          </ul>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="col-span-full flex items-center space-x-2">
            <input
              type="checkbox"
              id="isInfantMember"
              className="rounded border-primary/15 text-primary focus:ring-accent-500/25"
              disabled={isLoading}
              checked={isInfantMember}
              onChange={(e) => {
                setIsInfantMember(e.target.checked);
                setValue('admission', '', USER_FIELD_SET_VALUE_OPTIONS);
              }}
            />
            <label htmlFor="isInfantMember" className="text-sm font-medium text-brand-700">
              Membro Infantil (Criança / Sem Profissão de Fé)
            </label>
          </div>

          <Select
            label="Tipo de Recebimento *"
            value={watch('admission') || ''}
            onChange={(value) => setValue('admission', value, USER_FIELD_SET_VALUE_OPTIONS)}
            className="w-full min-w-0"
            options={isInfantMember ? [
              { value: '', label: 'Selecione o tipo de recebimento' },
              { value: 'Batismo Infantil', label: 'Batismo Infantil' },
              { value: 'Apresentação (sem batismo)', label: 'Apresentação (sem batismo)' },
            ] : [
              { value: '', label: 'Selecione o tipo de recebimento' },
              { value: 'Batismo', label: 'Batismo' },
              { value: 'Transferencia', label: 'Transferência' },
              { value: 'Reconciliação', label: 'Reconciliação' },
              { value: 'Profissão de fé', label: 'Profissão de fé' },
              { value: 'Outro', label: 'Outro' },
            ]}
            disabled={isLoading}
            error={errors.admission?.message}
          />

          <Input
            label="Data de Recebimento *"
            placeholder="DD/MM/AAAA"
            value={admissionDateDisplay}
            onChange={(e) => handleDateChange(e, 'admission_date')}
            maxLength={10}
            error={errors.admission_date?.message}
            isLoading={isLoading}
          />

          <div className="col-span-full p-4 bg-accent-50 border border-accent-500/20 rounded-lg min-w-0">
            <p className="text-sm text-accent-600 break-words">
              Informe a <strong>congregação</strong> a qual o membro pertence.
            </p>
          </div>

          <Select
            label="Congregação *"
            value={watch('congregation_id') || defaultCongregationId}
            onChange={(value) => {
              setValue('congregation_id', value, {
                ...USER_FIELD_SET_VALUE_OPTIONS,
                shouldTouch: true,
              });
              // Ministérios são por congregação (BR-GRP-008); troca invalida a seleção
              setSelectedGroups([]);
            }}
            className="col-span-full w-full min-w-0"
            options={congregations.map(c => ({ value: c.id, label: getCongregationDisplayName(c) }))}
            placeholder={filtersLoading ? 'Carregando...' : 'Selecione a congregação'}
            loading={filtersLoading}
            disabled={filtersLoading || isLoading || Boolean(filtersError)}
            error={errors.congregation_id?.message}
          />
          {filtersError && (
            <div className="col-span-full flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-red-600">{filtersError}</p>
              <button
                type="button"
                onClick={() => { void reloadFilters(); }}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-primary/10 bg-white px-4 text-sm font-medium text-foreground"
              >
                Tentar novamente
              </button>
            </div>
          )}
        </div>

        {/* Ministérios */}
        <div>
          <label className="block text-sm font-medium text-brand-700 mb-2">Ministérios</label>
          <div className="border border-primary/15 rounded-lg p-3 bg-canvas max-h-80 overflow-y-auto">
            {loadingGroups ? (
              <div className="flex items-center justify-center py-8">
                <p className="text-sm text-muted">Carregando ministérios...</p>
              </div>
            ) : availableGroups.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <p className="text-sm text-muted">Nenhum ministério disponível para esta congregação</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {availableGroups.map((group) => {
                  const isSelected = selectedGroups.includes(group.id);
                  return (
                    <label
                      key={group.id}
                      className={`relative flex items-start gap-2 p-3 border rounded-lg cursor-pointer transition-all ${isSelected ? 'border-primary bg-primary/5 shadow-sm' : 'border-primary/10 bg-white hover:border-primary/15 hover:shadow-sm'} ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => setSelectedGroups(e.target.checked ? [...selectedGroups, group.id] : selectedGroups.filter(id => id !== group.id))}
                        disabled={isLoading}
                        className="mt-0.5 h-4 w-4 text-primary focus:ring-accent-500 border-primary/15 rounded flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        {group.congregations && (
                          <span className="text-sm text-muted block truncate">{getCongregationDisplayName(group.congregations)}</span>
                        )}
                        <span className={`text-sm font-medium block truncate ${isSelected ? 'text-primary' : 'text-foreground'}`}>{group.name}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          {selectedGroups.length > 0 && (
            <p className="mt-1 text-xs text-primary font-medium">
              {selectedGroups.length} {selectedGroups.length === 1 ? 'ministério selecionado' : 'ministérios selecionados'}
            </p>
          )}
        </div>
      </div>

      {duplicateWarnings.length > 0 && (
        <div role="alert" className="space-y-3">
          <Alert
            variant="warning"
            message={duplicateWarnings.map((warning) => (
              warning === 'name_birth'
                ? 'Já existe um membro com o mesmo nome e a mesma data de nascimento.'
                : 'Este e-mail já está em outro membro. Familiares podem compartilhar o mesmo e-mail.'
            )).join(' ')}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 w-full sm:w-auto"
              onClick={() => {
                setDuplicateWarnings([]);
                document.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
              }}
            >
              Voltar e ajustar
            </Button>
            <Button
              type="button"
              className="min-h-11 w-full sm:w-auto"
              isLoading={isLoading}
              onClick={() => {
                acknowledgeRef.current = true;
                void handleSubmit(handleFormSubmit)();
              }}
            >
              Salvar mesmo assim
            </Button>
          </div>
        </div>
      )}

      {/* Erro de API ou validação do formulário */}
      {(error || validationSummary) && (
        <div ref={errorRef} className="p-4 bg-red-50 border border-red-200 rounded-lg" role="alert">
          <p className="text-sm font-medium text-red-600">{error || validationSummary}</p>
        </div>
      )}

      {/* Botões */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3 pt-6 border-t border-primary/10">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isLoading} className="min-h-11 w-full sm:w-auto">Cancelar</Button>
        <Button type="submit" isLoading={isLoading} className="min-h-11 w-full sm:w-auto">
          {mode === 'create' ? 'Criar Membro' : 'Salvar Alterações'}
        </Button>
      </div>
    </form>
  );
}
