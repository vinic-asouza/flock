'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/context/AuthContext';
import apiService, { formatApiError } from '@/services/api';
import { Church } from '@/types';
import { DENOMINATIONS, formatPhone, maskPhoneInput } from '@/utils';
import { validateCNPJ, validatePhone } from '@/utils/validations';
import { Building2, MapPin, Mail, Phone, FileText, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import { z } from 'zod';

const states = [
  { value: 'AC', label: 'Acre' },
  { value: 'AL', label: 'Alagoas' },
  { value: 'AP', label: 'Amapá' },
  { value: 'AM', label: 'Amazonas' },
  { value: 'BA', label: 'Bahia' },
  { value: 'CE', label: 'Ceará' },
  { value: 'DF', label: 'Distrito Federal' },
  { value: 'ES', label: 'Espírito Santo' },
  { value: 'GO', label: 'Goiás' },
  { value: 'MA', label: 'Maranhão' },
  { value: 'MT', label: 'Mato Grosso' },
  { value: 'MS', label: 'Mato Grosso do Sul' },
  { value: 'MG', label: 'Minas Gerais' },
  { value: 'PA', label: 'Pará' },
  { value: 'PB', label: 'Paraíba' },
  { value: 'PR', label: 'Paraná' },
  { value: 'PE', label: 'Pernambuco' },
  { value: 'PI', label: 'Piauí' },
  { value: 'RJ', label: 'Rio de Janeiro' },
  { value: 'RN', label: 'Rio Grande do Norte' },
  { value: 'RS', label: 'Rio Grande do Sul' },
  { value: 'RO', label: 'Rondônia' },
  { value: 'RR', label: 'Roraima' },
  { value: 'SC', label: 'Santa Catarina' },
  { value: 'SP', label: 'São Paulo' },
  { value: 'SE', label: 'Sergipe' },
  { value: 'TO', label: 'Tocantins' }
];

const denominations = DENOMINATIONS.map(denomination => ({
  value: denomination,
  label: denomination
}));

const planNames: Record<string, string> = {
  '100': 'Plano 100 Membros',
  '200': 'Plano 200 Membros',
  '500': 'Plano 500 Membros',
  '800': 'Plano 800 Membros',
};

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

// Schema de validação Zod para dados da igreja
const churchSchema = z.object({
  name: z.string()
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(255, 'Nome não pode ter mais de 255 caracteres'),
  denomination: z.string()
    .min(1, 'Denominação é obrigatória')
    .max(100, 'Denominação não pode ter mais de 100 caracteres'),
  address: z.string()
    .min(5, 'Endereço deve ter pelo menos 5 caracteres')
    .max(255, 'Endereço não pode ter mais de 255 caracteres'),
  city: z.string()
    .min(2, 'Cidade é obrigatória')
    .max(100, 'Cidade não pode ter mais de 100 caracteres'),
  state: z.string()
    .length(2, 'Estado deve ser uma sigla de 2 caracteres'),
  cnpj: z.string()
    .refine((val) => {
      if (!val || val.trim() === '') return true; // CNPJ é opcional
      const cleaned = val.replace(/\D/g, '');
      return cleaned.length === 14 && validateCNPJ(cleaned);
    }, {
      message: 'CNPJ inválido. Verifique os dígitos verificadores.'
    }),
  email_church: z.string()
    .email('Email inválido')
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || val.length <= 255, {
      message: 'Email não pode ter mais de 255 caracteres'
    }),
  phone_church: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => {
      if (!val || val.trim() === '') return true; // Telefone é opcional
      const cleaned = val.replace(/\D/g, '');
      return validatePhone(cleaned);
    }, {
      message: 'Telefone inválido. Use o formato (XX) XXXX-XXXX ou (XX) 9XXXX-XXXX'
    })
});

type ChurchFormData = z.infer<typeof churchSchema>;

export function ChurchManagement() {
  const { user, updateChurch, currentRole } = useAuth();
  const canManageChurch = currentRole === 'admin' || currentRole === 'owner';
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const cnpjRef = useRef('');
  
  const [formData, setFormData] = useState<ChurchFormData>({
    name: '',
    denomination: '',
    address: '',
    city: '',
    state: '',
    cnpj: '',
    email_church: '',
    phone_church: ''
  });
  const [churchBaseline, setChurchBaseline] = useState<ChurchFormData>(formData);

  const applyChurchToForm = (church: Church) => {
    const data: ChurchFormData = {
      name: church.name || '',
      denomination: church.denomination || '',
      address: church.address || '',
      city: church.city || '',
      state: church.state || '',
      cnpj: church.cnpj || '',
      email_church: church.email_church || '',
      phone_church: church.phone_church || ''
    };
    cnpjRef.current = data.cnpj.replace(/\D/g, '');
    setFormData(data);
    setChurchBaseline(data);
  };

  const applyCnpjFieldError = useCallback((raw: string) => {
    const cleanedCNPJ = raw.replace(/\D/g, '');
    if (!cleanedCNPJ) {
      setFieldErrors((prev) => {
        if (!prev.cnpj) return prev;
        const next = { ...prev };
        delete next.cnpj;
        return next;
      });
      return;
    }
    if (cleanedCNPJ.length === 14 && !validateCNPJ(cleanedCNPJ)) {
      setFieldErrors((prev) => ({
        ...prev,
        cnpj: 'CNPJ inválido. Verifique os dígitos verificadores.',
      }));
      return;
    }
    if (cleanedCNPJ.length !== 14) {
      setFieldErrors((prev) => ({
        ...prev,
        cnpj: 'CNPJ deve ter 14 dígitos.',
      }));
      return;
    }
    setFieldErrors((prev) => {
      if (!prev.cnpj) return prev;
      const next = { ...prev };
      delete next.cnpj;
      return next;
    });
  }, []);

  // Hidratar do auth (já veio de /refresh/check). Fetch só se ainda não houver user.
  useEffect(() => {
    if (user) {
      applyChurchToForm(user);
      setIsLoading(false);
      setError(null);
      return;
    }

    const loadChurchData = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const church = await apiService.getChurchData();
        applyChurchToForm(church);
      } catch (error) {
        const errorMessage = formatApiError(error);
        toast.error(errorMessage);
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    void loadChurchData();
  }, [user]);

  const handleInputChange = (field: keyof ChurchFormData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (error) setError(null);
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setError(null);
      setSuccess(null);
      setFieldErrors({});

      // Validar dados com Zod
      const validationResult = churchSchema.safeParse(formData);
      if (!validationResult.success) {
        const errors = validationResult.error.errors;
        const firstError = errors[0];
        const errorMessage = firstError.message;
        const path = firstError.path?.[0];
        if (path != null) {
          setFieldErrors({ [String(path)]: errorMessage });
        }
        setError(errorMessage);
        toast.error(errorMessage);
        setIsSaving(false);
        return;
      }

      // Filtrar apenas campos que foram alterados
      const changedFields: Partial<ChurchFormData> = {};
      Object.keys(formData).forEach(key => {
        const field = key as keyof ChurchFormData;
        if (formData[field] !== churchBaseline[field]) {
          changedFields[field] = formData[field];
        }
      });

      if (Object.keys(changedFields).length === 0) {
        setSuccess('Nenhuma alteração foi feita');
        setIsEditing(false);
        return;
      }

      // PUT já devolve a church; evitar GET /church extra
      const refreshed = await updateChurch(changedFields);
      applyChurchToForm(refreshed);

      setSuccess('Dados da igreja atualizados com sucesso!');
      toast.success('Dados da igreja atualizados com sucesso!');
      setIsEditing(false);
      
    } catch (error: unknown) {
      const errorMessage = formatApiError(error);
      toast.error(errorMessage);
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData(churchBaseline);
    setIsEditing(false);
    setError(null);
    setSuccess(null);
    setFieldErrors({});
  };

  const formatCNPJ = (cnpj: string) => {
    if (!cnpj) return '';
    const cleaned = cnpj.replace(/\D/g, '');
    if (cleaned.length === 14) {
      return cleaned.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    }
    return cnpj;
  };

  const handleCNPJChange = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length <= 14) {
      cnpjRef.current = cleaned;
      setFormData(prev => ({
        ...prev,
        cnpj: cleaned
      }));
      setFieldErrors((prev) => {
        if (!prev.cnpj) return prev;
        const next = { ...prev };
        delete next.cnpj;
        return next;
      });
      if (error) setError(null);
    }
  };

  const handleCnpjBlur = (value: string) => {
    const cleaned = value.replace(/\D/g, '') || cnpjRef.current;
    cnpjRef.current = cleaned;
    if (cleaned !== formData.cnpj) {
      setFormData((prev) => ({ ...prev, cnpj: cleaned }));
    }
    applyCnpjFieldError(cleaned);
  };

  const handlePhoneChange = (field: 'phone_church', value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length <= 11) {
      setFormData(prev => ({
        ...prev,
        [field]: cleaned
      }));
      setFieldErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
      if (error) setError(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Card>
          <div className="p-6">
            <div className="animate-pulse space-y-4">
              <div className="h-4 bg-gray-200 rounded w-1/4"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const planType = user?.plan_type;
  const planName = planType ? planNames[planType] || 'Plano não definido' : 'Nenhum plano ativo';

  return (
    <div className="space-y-4">
      {/* Card com informações da igreja */}
      <Card>
        <div className="p-6">
          {/* Header */}
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-foreground">
                Dados da Igreja
              </h2>
              <p className="text-sm text-muted mt-1">
                Informações básicas da sua igreja
              </p>
            </div>
            
            {!isEditing && (
              <Button
                onClick={() => setIsEditing(true)}
                variant="primary"
                disabled={!canManageChurch}
                title={!canManageChurch ? READER_TOOLTIP : undefined}
                className="min-h-11 w-full sm:w-auto"
              >
                Editar Dados
              </Button>
            )}
          </div>

          {/* Mensagens de feedback */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800">{error}</p>
            </div>
          )}
          
          {success && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800">{success}</p>
            </div>
          )}

          {/* Modo visualização (card com informações) */}
          {!isEditing ? (
            <div className="space-y-6">
              {/* Nome e Denominação */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-5 h-5 text-brand-500" />
                    <span className="text-sm font-medium text-muted">Nome da Igreja</span>
                  </div>
                  <p className="text-base text-foreground break-words">{formData.name || 'Não informado'}</p>
                </div>
                
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-5 h-5 text-brand-500" />
                    <span className="text-sm font-medium text-muted">Denominação</span>
                  </div>
                  <p className="text-base text-foreground">{formData.denomination || 'Não informado'}</p>
                </div>
              </div>

              {/* Endereço */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="w-5 h-5 text-brand-500" />
                  <span className="text-sm font-medium text-muted">Endereço</span>
                </div>
                <p className="text-base text-foreground break-words">
                  {formData.address || 'Não informado'}
                  {formData.city && formData.state && (
                    <span className="text-muted">
                      {formData.address ? ', ' : ''}
                      {formData.city} - {formData.state}
                    </span>
                  )}
                </p>
              </div>

              {/* CNPJ */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-5 h-5 text-brand-500" />
                  <span className="text-sm font-medium text-muted">CNPJ</span>
                </div>
                <p className="text-base text-foreground">{formatCNPJ(formData.cnpj) || 'Não informado'}</p>
              </div>

              {/* Contato */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Mail className="w-5 h-5 text-brand-500" />
                    <span className="text-sm font-medium text-muted">Email da Igreja</span>
                  </div>
                  <p className="text-base text-foreground break-all">{formData.email_church || 'Não informado'}</p>
                </div>
                
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Phone className="w-5 h-5 text-brand-500" />
                    <span className="text-sm font-medium text-muted">Telefone da Igreja</span>
                  </div>
                  <p className="text-base text-foreground">
                    {formData.phone_church ? formatPhone(formData.phone_church) : 'Não informado'}
                  </p>
                </div>
              </div>

              {/* Plano */}
              <div className="border-t border-primary/10 pt-4">
                <div className="flex items-center gap-2 mb-2">
                  <CreditCard className="h-5 w-5 shrink-0 text-brand-500" />
                  <span className="text-sm font-medium text-muted">Plano Atual</span>
                </div>
                <p className="break-words text-base text-foreground">{planName}</p>
              </div>
            </div>
          ) : (
            /* Modo edição (formulário) */
            <div className="space-y-4 [&_input]:scroll-mb-28">
              {/* Informações básicas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-700 mb-2">
                    Nome da Igreja *
                  </label>
                  <Input
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="Nome da igreja"
                    error={fieldErrors.name}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-brand-700 mb-2">
                    Denominação *
                  </label>
                  <Select
                    value={formData.denomination}
                    onChange={(value) => handleInputChange('denomination', value)}
                    options={denominations}
                    placeholder="Selecione a denominação"
                  />
                </div>
              </div>

              {/* Endereço */}
              <div>
                <label className="block text-sm font-medium text-brand-700 mb-2">
                  Endereço *
                </label>
                <Input
                  value={formData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  placeholder="Endereço completo"
                  maxLength={255}
                  error={fieldErrors.address}
                />
              </div>

              {/* Cidade e Estado */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-700 mb-2">
                    Cidade *
                  </label>
                  <Input
                    value={formData.city}
                    onChange={(e) => handleInputChange('city', e.target.value)}
                    placeholder="Cidade"
                    maxLength={100}
                    error={fieldErrors.city}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-brand-700 mb-2">
                    Estado *
                  </label>
                  <Select
                    value={formData.state}
                    onChange={(value) => handleInputChange('state', value)}
                    options={states}
                    placeholder="Selecione o estado"
                  />
                </div>
              </div>

              {/* CNPJ */}
              <div>
                <label className="block text-sm font-medium text-brand-700 mb-2">
                  CNPJ <span className="text-brand-500 font-normal">(opcional)</span>
                </label>
                <Input
                  value={formatCNPJ(formData.cnpj)}
                  onChange={(e) => handleCNPJChange(e.target.value)}
                  placeholder="00.000.000/0000-00"
                  maxLength={18}
                  error={fieldErrors.cnpj}
                  onBlur={(e) => handleCnpjBlur(e.target.value)}
                />
              </div>

              {/* Contato */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-brand-700 mb-2">
                    Email da Igreja
                  </label>
                  <Input
                    type="email"
                    value={formData.email_church}
                    onChange={(e) => handleInputChange('email_church', e.target.value)}
                    placeholder="contato@igreja.com"
                    maxLength={255}
                    error={fieldErrors.email_church}
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-brand-700 mb-2">
                    Telefone da Igreja
                  </label>
                  <Input
                    value={maskPhoneInput(formData.phone_church || '')}
                    onChange={(e) => handlePhoneChange('phone_church', e.target.value)}
                    placeholder="(11) 99999-9999"
                    error={fieldErrors.phone_church}
                    onBlur={() => {
                      const raw = formData.phone_church || '';
                      if (!raw.trim()) return;
                      const cleaned = raw.replace(/\D/g, '');
                      if (!validatePhone(cleaned)) {
                        const message =
                          cleaned.length === 11 && cleaned.charAt(2) !== '9'
                            ? 'Celular deve ter o 9º dígito após o DDD.'
                            : 'Telefone inválido. Use o formato (XX) XXXX-XXXX ou (XX) 9XXXX-XXXX';
                        setFieldErrors((prev) => ({ ...prev, phone_church: message }));
                      }
                    }}
                  />
                </div>
              </div>

              <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-primary/10 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:py-0 sm:pt-4 sm:shadow-none sm:pb-0">
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                  <Button
                    onClick={handleCancel}
                    variant="secondary"
                    disabled={isSaving}
                    className="min-h-11 w-full sm:w-auto"
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleSave}
                    variant="primary"
                    disabled={isSaving || !canManageChurch}
                    title={!canManageChurch ? READER_TOOLTIP : undefined}
                    className="min-h-11 w-full sm:w-auto"
                  >
                    {isSaving ? 'Salvando...' : 'Salvar Alterações'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
