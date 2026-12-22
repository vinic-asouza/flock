'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { Church } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { apiService } from '@/services/api';
import { getCongregationDisplayName } from '@/utils/congregation';

export type ViewMode = 'all' | 'congregation';

const ALL_SCOPE_VALUE = 'all';

interface ActiveViewStickyBarProps {
  viewMode: ViewMode;
  selectedCongregationId?: string;
  onScopeChange: (view: ViewMode, congregationId?: string, congregationName?: string) => void;
  actions?: ReactNode;
  /** Em módulos de listagem: esconde a faixa quando há ≤1 congregação acessível. */
  hideWhenSingleCongregation?: boolean;
}

/**
 * Faixa sticky de escopo (Todas as igrejas | congregações) + ações opcionais.
 * Ocupa altura no fluxo; -mt cancela o padding do main para colar no topo antes do scroll.
 */
export function ActiveViewStickyBar({
  viewMode,
  selectedCongregationId,
  onScopeChange,
  actions,
  hideWhenSingleCongregation = false,
}: ActiveViewStickyBarProps) {
  const [congregations, setCongregations] = useState<Array<{ value: string; label: string }>>([]);
  const [loading, setLoading] = useState(true);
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

    void loadCongregations();
  }, []);

  useEffect(() => {
    if (hideWhenSingleCongregation) return;
    if (loading || congregations.length !== 1 || singleCongregationApplied.current) return;
    const only = congregations[0];
    singleCongregationApplied.current = true;
    onScopeChange('congregation', only.value, only.label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, congregations, hideWhenSingleCongregation]);

  const isSingleCongregation = !loading && congregations.length === 1;

  // Em módulos: não montar até saber a contagem; ocultar se ≤1 acessível.
  if (hideWhenSingleCongregation && (loading || congregations.length <= 1)) {
    return null;
  }

  const selectValue =
    viewMode === 'congregation' && selectedCongregationId
      ? selectedCongregationId
      : ALL_SCOPE_VALUE;

  const handleScopeSelect = (value: string) => {
    if (value === ALL_SCOPE_VALUE) {
      onScopeChange('all');
      return;
    }
    const selected = congregations.find((c) => c.value === value);
    onScopeChange('congregation', value, selected?.label);
  };

  return (
    <div
      className="sticky top-0 z-20 -mx-4 -mt-4 mb-4 bg-accent-50/95 px-4 py-2 shadow-sm backdrop-blur-sm sm:-mx-6 sm:-mt-6 sm:px-6 md:-mx-10 md:-mt-10 md:px-10"
      aria-live="polite"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Church className="h-3.5 w-3.5 shrink-0 text-gray-500" aria-hidden />
          <span className="shrink-0 text-sm font-medium text-gray-700">Visualizando</span>

          {isSingleCongregation ? (
            <span className="min-w-0 truncate text-sm font-semibold text-gray-900">
              {congregations[0]?.label}
            </span>
          ) : (
            <div className="min-w-0 w-full max-w-xs sm:w-64">
              <Select
                value={selectValue}
                onChange={handleScopeSelect}
                options={[
                  { value: ALL_SCOPE_VALUE, label: 'Todas as igrejas' },
                  ...congregations,
                ]}
                placeholder="Todas as igrejas"
                disabled={loading}
                label=""
              />
            </div>
          )}
        </div>

        {actions ? <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div> : null}
      </div>
    </div>
  );
}
