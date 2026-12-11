'use client';

import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Group } from '@/types';
import { useFiltersData } from '@/hooks/useFiltersData';
import { useMemberOptions } from '@/hooks/useMemberOptions';
import { getPrimaryCongregationId, getCongregationDisplayName } from '@/utils/congregation';

const groupSchema = z.object({
  name: z
    .string()
    .transform((value) => value.trim().replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(2, 'O nome do ministério deve ter pelo menos 2 caracteres')
        .max(100, 'O nome do ministério não pode ter mais de 100 caracteres')
    ),
  description: z
    .string()
    .max(5000, 'A descrição do ministério não pode ter mais de 5000 caracteres')
    .optional()
    .or(z.literal('')),
  congregation_id: z
    .string({ required_error: 'Congregação é obrigatória' })
    .uuid('ID da congregação inválido'),
  responsible_id: z.string().uuid().optional().or(z.literal('')).nullable(),
  status: z.boolean(),
});

type GroupFormData = z.infer<typeof groupSchema>;

interface GroupFormProps {
  group?: Group | null;
  onSubmit: (data: GroupFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  mode: 'create' | 'edit';
  selectedCongregationId?: string;
  formId?: string;
  showActions?: boolean;
}

export function GroupForm({
  group,
  onSubmit,
  onCancel,
  isLoading = false,
  mode,
  selectedCongregationId,
  formId,
  showActions = true,
}: GroupFormProps) {
  const { congregations, loading: filtersLoading } = useFiltersData();
  const [selectedResponsibleLabel, setSelectedResponsibleLabel] = useState<string>('');

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
  } = useForm<GroupFormData>({
    resolver: zodResolver(groupSchema),
    defaultValues: mode === 'create' ? {
      status: true,
      congregation_id: selectedCongregationId || '',
    } : {},
  });

  const selectedCongregation = watch('congregation_id');
  const responsibleId = watch('responsible_id') ?? '';

  const congregationSelectOptions = useMemo(
    () =>
      (congregations || []).map((cong) => ({
        value: cong.id,
        label: getCongregationDisplayName(cong),
      })),
    [congregations]
  );

  const selectedCongregationLabel = useMemo(() => {
    if (!selectedCongregation) return null;
    const match = congregationSelectOptions.find((option) => option.value === selectedCongregation);
    return match?.label ?? (selectedCongregation ? 'Congregação selecionada' : null);
  }, [congregationSelectOptions, selectedCongregation]);

  const congregationPlaceholder =
    selectedCongregationLabel ??
    (filtersLoading && !selectedCongregation ? 'Carregando...' : 'Selecione a congregação');

  const congregationIdForSearch = selectedCongregation || selectedCongregationId || undefined;

  const {
    options: memberOptionsData,
    loading: loadingMembers,
    setSearch: setMemberSearch,
  } = useMemberOptions({
    congregationId: congregationIdForSearch,
  });

  const responsibleSelectOptions = useMemo(() => {
    const base = [
      { value: '', label: 'Nenhum' },
      ...memberOptionsData.map(option => ({
        value: option.id,
        label: option.name,
      })),
    ];

    if (responsibleId && !base.some(option => option.value === responsibleId)) {
      base.push({ value: responsibleId, label: selectedResponsibleLabel || 'Responsável selecionado' });
    }

    return base;
  }, [memberOptionsData, responsibleId, selectedResponsibleLabel]);

  useEffect(() => {
    if (!responsibleId) {
      setSelectedResponsibleLabel('');
      return;
    }
    const match = memberOptionsData.find(option => option.id === responsibleId);
    if (match) {
      setSelectedResponsibleLabel(match.name);
    }
  }, [memberOptionsData, responsibleId]);

  const handleResponsibleChange = (value: string) => {
    setValue('responsible_id', value || null);
    const match = memberOptionsData.find(option => option.id === value);
    if (match) {
      setSelectedResponsibleLabel(match.name);
    } else if (!value) {
      setSelectedResponsibleLabel('');
    }
  };

  useEffect(() => {
    if (group && mode === 'edit') {
      setValue('name', group.name);
      setValue('description', group.description || '');
      setValue('congregation_id', group.congregation_id || '');
      setValue('responsible_id', group.responsible_id || '');
      setValue('status', group.status);

      if (group.responsible_id && group.members?.name) {
        setSelectedResponsibleLabel(group.members.name);
      }
    }
  }, [group, mode, setValue]);

  useEffect(() => {
    if (mode !== 'create' || filtersLoading) return;
    const current = watch('congregation_id');
    if (current) return;

    if (selectedCongregationId) {
      setValue('congregation_id', selectedCongregationId);
      return;
    }

    const primaryId = getPrimaryCongregationId(congregations);
    if (primaryId) {
      setValue('congregation_id', primaryId);
    }
  }, [mode, filtersLoading, congregations, selectedCongregationId, setValue, watch]);

  const handleFormSubmit = async (data: GroupFormData) => {
    try {
      await onSubmit({
        ...data,
        congregation_id: data.congregation_id,
      });
      reset();
    } catch {
      // Erro será tratado pelo componente pai
    }
  };

  return (
    <form
      id={formId}
      onSubmit={handleSubmit(handleFormSubmit)}
      className="space-y-6 p-4 sm:p-6"
    >
      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Informações Básicas
        </h3>

        <div className="grid grid-cols-1 gap-4">
          <Input
            label="Nome do Ministério *"
            placeholder="Digite o nome do ministério"
            error={errors.name?.message}
            isLoading={isLoading}
            {...register('name')}
          />

          <div>
            <label className="block text-sm font-medium text-brand-700 mb-2">
              Descrição
            </label>
            <textarea
              {...register('description')}
              placeholder="Descreva o propósito e função do ministério"
              rows={3}
              className={`block w-full rounded-lg border border-primary/15 bg-white py-2 px-3 text-[15px] text-[#222] placeholder-[#888] font-sans focus:border-accent-500 focus:ring-1 focus:ring-accent-500/25 focus:outline-none transition-colors ${
                errors.description ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''
              } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
              disabled={isLoading}
            />
            {errors.description && (
              <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Vínculos
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Select
            label="Congregação *"
            value={watch('congregation_id') || ''}
            onChange={(value) => {
              setValue('congregation_id', value, { shouldValidate: true });
              setValue('responsible_id', null);
              setSelectedResponsibleLabel('');
            }}
            options={congregationSelectOptions}
            disabled={(filtersLoading && !selectedCongregation) || isLoading}
            error={errors.congregation_id?.message}
            placeholder={congregationPlaceholder}
          />

          <Select
            label="Responsável"
            value={responsibleId}
            onChange={handleResponsibleChange}
            options={responsibleSelectOptions}
            disabled={loadingMembers || isLoading}
            error={errors.responsible_id?.message}
            placeholder={loadingMembers ? 'Carregando membros...' : 'Digite para buscar o responsável'}
            searchable={true}
            onSearchChange={setMemberSearch}
            helperText="Digite para buscar o responsável"
          />
        </div>
      </div>

      <div className="space-y-4 pb-2">
        <h3 className="text-lg font-medium text-foreground border-b border-primary/10 pb-2">
          Status
        </h3>

        <div className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            id="status"
            checked={watch('status')}
            onChange={(e) => setValue('status', e.target.checked)}
            disabled={isLoading}
            className="h-5 w-5 shrink-0 rounded border-primary/15 text-primary focus:ring-accent-500"
          />
          <label htmlFor="status" className="text-sm font-medium text-brand-700">
            Ministério ativo
          </label>
        </div>
      </div>

      {showActions && (
        <div className="flex flex-col-reverse gap-2 border-t border-primary/10 pt-6 sm:flex-row sm:justify-end sm:gap-3">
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
            className="min-h-11 w-full sm:w-auto"
          >
            {mode === 'create' ? 'Criar Ministério' : 'Salvar Alterações'}
          </Button>
        </div>
      )}
    </form>
  );
}
