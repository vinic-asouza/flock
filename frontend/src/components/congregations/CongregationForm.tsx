'use client';

import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useIbgeData } from '@/hooks/useIbgeData';
import { maskPhoneInput, normalizeBrazilPhoneDigits } from '@/utils';

// Função para criar schema de validação (permite acesso às cidades do estado)
const createCongregationSchema = (cities: Array<{ nome: string }> = []) => z.object({
  name: z.string({ required_error: 'Nome é obrigatório' })
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(100, 'Nome não pode ter mais de 100 caracteres'),
  abbreviation: z.string()
    .max(20, 'Abreviação não pode ter mais de 20 caracteres')
    .optional()
    .or(z.literal('')),
  address: z.string({ required_error: 'Endereço é obrigatório' })
    .min(5, 'Endereço deve ter pelo menos 5 caracteres')
    .max(255, 'Endereço não pode ter mais de 255 caracteres'),
  city: z.string({ required_error: 'Cidade é obrigatória' })
    .min(1, 'Cidade é obrigatória')
    .max(100, 'Cidade não pode ter mais de 100 caracteres')
    .refine((val: string) => {
      if (!val || val.trim() === '') return false;
      // Se temos lista de cidades, validar que a cidade pertence ao estado
      if (cities.length > 0) {
        return cities.some(city => city.nome === val);
      }
      return true; // Se não temos cidades carregadas ainda, aceitar
    }, {
      message: 'A cidade selecionada não pertence ao estado escolhido'
    }),
  state: z.string({ required_error: 'Estado é obrigatório' })
    .min(1, 'Estado é obrigatório')
    .length(2, 'Estado deve ser uma sigla de 2 caracteres (ex: SP, RJ)'),
  leader: z.string()
    .max(100, 'Nome do líder não pode ter mais de 100 caracteres')
    .optional()
    .or(z.literal('')),
  phone: z.string()
    .max(20, 'Telefone não pode ter mais de 20 caracteres')
    .optional()
    .or(z.literal(''))
    .refine((val: string | undefined) => {
      if (!val || val.trim() === '') return true; // Opcional
      const numbersOnly = normalizeBrazilPhoneDigits(val);
      return numbersOnly.length >= 10 && numbersOnly.length <= 11;
    }, {
      message: 'Telefone inválido. Deve conter 10 ou 11 dígitos (com ou sem formatação)'
    }),
});

type CongregationFormData = z.infer<ReturnType<typeof createCongregationSchema>>;

interface Congregation {
  id: string;
  church_id: string;
  name: string;
  abbreviation?: string | null;
  address: string;
  city: string;
  state: string;
  leader?: string;
  phone?: string;
  created_at: string;
  updated_at: string;
}

interface CongregationFormProps {
  congregation?: Congregation | null;
  onSubmit: (data: CongregationFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  mode: 'create' | 'edit';
  /** id do <form> para submit externo via Modal footer */
  formId?: string;
  /** quando false, CTAs ficam no footer do Modal (melhor c/ teclado mobile) */
  showActions?: boolean;
  onSubmitBlockedChange?: (blocked: boolean) => void;
}

export function CongregationForm({
  congregation,
  onSubmit,
  onCancel,
  isLoading = false,
  mode,
  formId,
  showActions = true,
  onSubmitBlockedChange,
}: CongregationFormProps) {
  const {
    states,
    cities,
    loadingStates,
    loadingCities,
    errorStates,
    errorCities,
    fetchStates,
    fetchCities,
  } = useIbgeData();

  const [phoneDisplay, setPhoneDisplay] = useState('');

  // Criar schema dinamicamente com acesso às cidades do estado selecionado
  const dynamicSchema = useMemo(() => createCongregationSchema(cities || []), [cities]);

  const {
    register,
    handleSubmit,
    formState: { errors, dirtyFields },
    setValue,
    watch,
    reset,
    clearErrors,
    trigger,
  } = useForm<CongregationFormData>({
    resolver: zodResolver(dynamicSchema),
    mode: 'onChange', // Validar enquanto o usuário digita
    defaultValues: mode === 'create'
      ? {
          name: '',
          abbreviation: '',
          address: '',
          city: '',
          state: '',
          leader: '',
          phone: '',
        }
      : undefined,
  });

  const selectedState = watch('state');
  const selectedStateMeta = states.find((state) => state.sigla === selectedState);
  const isStatesUnavailable = !loadingStates && (states.length === 0 || !!errorStates);
  const isCitiesUnavailable = !!selectedState && (loadingCities || !!errorCities || (!loadingCities && cities.length === 0));
  const locationTouchedInEdit = mode === 'edit' && (Boolean(dirtyFields.state) || Boolean(dirtyFields.city));
  const shouldBlockByLocation = mode === 'create' || locationTouchedInEdit;
  const isSubmitBlocked = isLoading || (shouldBlockByLocation && (loadingStates || isStatesUnavailable || isCitiesUnavailable));

  useEffect(() => {
    onSubmitBlockedChange?.(isSubmitBlocked);
  }, [isSubmitBlocked, onSubmitBlockedChange]);

  // Resetar formulário quando congregation mudar (para modo edit)
  useEffect(() => {
    if (congregation && mode === 'edit') {
      setValue('name', congregation.name);
      setValue('abbreviation', congregation.abbreviation || '');
      setValue('address', congregation.address);
      setValue('city', congregation.city);
      setValue('state', congregation.state);
      setValue('leader', congregation.leader || '');
      setValue('phone', congregation.phone || '');
      
      // Formulário pronto
    } else if (mode === 'create') {
      // Formulário pronto
    }
  }, [congregation, mode, setValue]);

  // Carregar cidades quando estado mudar
  useEffect(() => {
    if (selectedState) {
      const state = states.find(s => s.sigla === selectedState);
      if (state) {
        fetchCities(state.id.toString());
      }
    }
  }, [selectedState, states, fetchCities]);

  // Carregar cidades quando congregation for carregado no modo edit
  useEffect(() => {
    if (congregation && mode === 'edit' && congregation.state && states.length > 0) {
      const state = states.find(s => s.sigla === congregation.state);
      if (state) {
        fetchCities(state.id.toString());
      }
    }
  }, [congregation, mode, states, fetchCities]);

  // Inicializar display formatado
  useEffect(() => {
    if (congregation?.phone) {
      setPhoneDisplay(maskPhoneInput(congregation.phone));
    } else {
      setPhoneDisplay('');
    }
  }, [congregation]);

  const applyPhoneFromRaw = (raw: string) => {
    const digits = normalizeBrazilPhoneDigits(raw);
    const formatted = maskPhoneInput(raw);
    setPhoneDisplay(formatted);
    setValue('phone', digits, { shouldValidate: true, shouldDirty: true });
    if (digits.length === 0 || (digits.length >= 10 && digits.length <= 11)) {
      clearErrors('phone');
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyPhoneFromRaw(e.target.value);
  };

  // Colar "+55 (11) 3333-1202" passa do maxLength do input; ler clipboard cru
  const handlePhonePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    applyPhoneFromRaw(e.clipboardData.getData('text'));
  };

  const handleFormSubmit = async (data: CongregationFormData) => {
    if (isSubmitBlocked) {
      return;
    }
    try {
      await onSubmit(data);

      // Limpar displays formatados apenas após sucesso
      setPhoneDisplay('');
      reset();
    } catch {
      // Erro tratado pelo componente pai — preservar campos do formulário
    }
  };

  return (
    <form
      id={formId}
      onSubmit={handleSubmit(handleFormSubmit)}
      className="space-y-6 p-4 sm:p-6"
    >
      {/* Informações Básicas */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Informações Básicas
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Nome completo *"
            placeholder="Nome oficial da congregação"
            helperText="Nome oficial da unidade"
            error={errors.name?.message}
            isLoading={isLoading}
            disabled={isLoading}
            maxLength={100}
            {...register('name')}
          />

          <Input
            label="Abreviação"
            placeholder="Ex.: 3IPI"
            helperText="Nome popular curto (opcional)"
            error={errors.abbreviation?.message}
            isLoading={isLoading}
            disabled={isLoading}
            maxLength={20}
            {...register('abbreviation')}
          />

          <Input
            label="Líder"
            placeholder="Nome do líder da congregação"
            error={errors.leader?.message}
            isLoading={isLoading}
            disabled={isLoading}
            maxLength={100}
            {...register('leader')}
          />
        </div>
      </div>

      {/* Localização */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Localização
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Endereço *"
            placeholder="Rua, número, bairro"
            error={errors.address?.message}
            isLoading={isLoading}
            disabled={isLoading}
            maxLength={255}
            {...register('address')}
          />

          <Select
            label="Estado *"
            value={watch('state') || ''}
            onChange={(value) => {
              setValue('state', value, { shouldValidate: true, shouldDirty: true });
              setValue('city', '', { shouldValidate: true, shouldDirty: true });
            }}
            options={[
              {
                value: '',
                label: loadingStates ? 'Carregando estados...' : 'Selecione o estado'
              },
              ...states.map((state) => ({
                value: state.sigla,
                label: state.nome
              }))
            ]}
            disabled={isLoading || loadingStates}
            error={errors.state?.message}
            searchable={true}
          />

          <Select
            label="Cidade *"
            value={watch('city') || ''}
            onChange={(value) => setValue('city', value, { shouldValidate: true, shouldDirty: true })}
            options={[
              { 
                value: '', 
                label: !selectedState
                  ? 'Selecione o estado primeiro'
                  : loadingCities
                    ? 'Carregando...'
                    : 'Selecione a cidade'
              },
              ...cities.map((city) => ({
                value: city.nome,
                label: city.nome
              }))
            ]}
            disabled={!selectedState || loadingCities || isLoading}
            error={errors.city?.message}
            searchable={true}
          />

          <Input
            label="Telefone"
            placeholder="(11) 99999-9999"
            value={phoneDisplay}
            onChange={handlePhoneChange}
            onPaste={handlePhonePaste}
            onBlur={() => {
              void trigger('phone');
            }}
            maxLength={20}
            isLoading={isLoading}
            disabled={isLoading}
            error={errors.phone?.message as string | undefined}
          />
        </div>

        {errorStates && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-sm text-red-700 mb-2">
              Não foi possível carregar a lista de estados: {errorStates}
            </p>
            <Button type="button" variant="secondary" onClick={() => fetchStates()} disabled={loadingStates || isLoading}>
              Tentar carregar estados novamente
            </Button>
          </div>
        )}

        {errorCities && selectedStateMeta && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-sm text-red-700 mb-2">
              Não foi possível carregar as cidades de {selectedStateMeta.nome}: {errorCities}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => fetchCities(selectedStateMeta.id.toString())}
              disabled={loadingCities || isLoading}
            >
              Tentar carregar cidades novamente
            </Button>
          </div>
        )}
      </div>

      {shouldBlockByLocation && isCitiesUnavailable && (
        <p className="text-sm text-amber-700">
          Aguarde o carregamento das cidades ou resolva o erro de integração com o IBGE antes de enviar.
        </p>
      )}

      {showActions && (
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 flex flex-col-reverse gap-2 border-t border-primary/10 bg-white/95 px-4 py-4 backdrop-blur-sm sm:-mx-6 sm:-mb-6 sm:flex-row sm:justify-end sm:gap-3 sm:px-6 sm:py-4">
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={isLoading}
            className="min-h-11 w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            isLoading={isLoading}
            disabled={isSubmitBlocked}
            className="min-h-11 w-full sm:w-auto"
          >
            {mode === 'create' ? 'Criar Congregação' : 'Salvar Alterações'}
          </Button>
        </div>
      )}
    </form>
  );
}
