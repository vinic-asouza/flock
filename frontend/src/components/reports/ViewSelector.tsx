'use client';

import { useState, useEffect, useRef, type ReactNode, type Ref } from 'react';
import toast from 'react-hot-toast';
import { Building, Users } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { apiService } from '@/services/api';
import { getCongregationDisplayName } from '@/utils/congregation';

export type ViewMode = 'all' | 'congregation';

interface ViewSelectorProps {
  selectedView: ViewMode;
  selectedCongregationId?: string;
  onViewChange: (view: ViewMode, congregationId?: string, congregationName?: string) => void;
  /** Ações alinhadas à direita do título (ex.: Atualizar / PDF) */
  actions?: ReactNode;
  /** Ref do bloco (sentinel do sticky no Painel) */
  containerRef?: Ref<HTMLDivElement>;
}

export function ViewSelector({
  selectedView,
  selectedCongregationId,
  onViewChange,
  actions,
  containerRef,
}: ViewSelectorProps) {
  const [congregations, setCongregations] = useState<Array<{ value: string; label: string }>>([]);
  const [loading, setLoading] = useState(false);
  const singleCongregationApplied = useRef(false);

  useEffect(() => {
    const loadCongregations = async () => {
      try {
        setLoading(true);
        const congregationsData = await apiService.listCongregations();

        setCongregations(
          congregationsData.map(
            (congregation: { id: string; name: string; abbreviation?: string | null }) => ({
              value: congregation.id,
              label: getCongregationDisplayName(congregation),
            })
          )
        );
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Erro ao carregar congregações';
        toast.error(errorMessage);
      } finally {
        setLoading(false);
      }
    };

    loadCongregations();
  }, []);

  // Usuário com acesso a apenas uma congregação: força visão e esconde seletor
  useEffect(() => {
    if (loading || congregations.length !== 1 || singleCongregationApplied.current) return;

    const only = congregations[0];
    singleCongregationApplied.current = true;
    onViewChange('congregation', only.value, only.label);
    // onViewChange é estável o suficiente para o one-shot; evita re-aplicação por identidade da callback
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, congregations]);

  const isSingleCongregation = !loading && congregations.length === 1;

  const viewOptions = [
    {
      value: 'all',
      label: 'Dados Gerais',
      description: 'Todos os membros da igreja',
      icon: Users,
    },
    {
      value: 'congregation',
      label: 'Selecione uma igreja',
      description: 'Membros de uma igreja específica',
      icon: Building,
    },
  ];

  const handleViewChange = (value: string) => {
    if (value === 'congregation') {
      onViewChange('congregation', undefined);
    } else {
      onViewChange(value as ViewMode);
    }
  };

  const handleCongregationChange = (congregationId: string) => {
    const selectedCongregation = congregations.find((c) => c.value === congregationId);
    const congregationName = selectedCongregation?.label;

    onViewChange('congregation', congregationId, congregationName);
  };

  if (isSingleCongregation) {
    const name = congregations[0].label;
    return (
      <div ref={containerRef} className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-gray-700">Visualização</h3>
          {actions}
        </div>
        <p className="text-sm text-gray-600 text-center sm:text-left">
          Visualizando dados de <span className="font-medium text-gray-900">{name}</span>
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-gray-700">Visualização</h3>
        {actions}
      </div>

      <div className="flex w-full flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="flex w-full flex-row flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
          {viewOptions.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedView === option.value;

            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleViewChange(option.value)}
                className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium touch-manipulation transition-colors sm:flex-initial sm:max-w-none ${
                  option.value === 'congregation' ? 'max-w-none sm:min-w-[12.5rem]' : 'max-w-[11rem] sm:max-w-none'
                } ${
                  isSelected
                    ? 'bg-primary text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
                title={option.description}
              >
                <Icon size={16} className="shrink-0" />
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>

        {selectedView === 'congregation' ? (
          <div className="w-full min-w-0 sm:w-64 sm:flex-shrink-0">
            <Select
              value={selectedCongregationId || ''}
              onChange={handleCongregationChange}
              options={[{ value: '', label: 'Selecionar' }, ...congregations]}
              placeholder="Selecionar"
              disabled={loading}
              label=""
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
