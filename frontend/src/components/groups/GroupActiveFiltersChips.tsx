'use client';

import { X, RefreshCcw } from 'lucide-react';
import { GroupFilters, GroupSorting } from '@/types';

interface GroupActiveFiltersChipsProps {
  filters: GroupFilters;
  onRemoveFilter: (key: keyof GroupFilters) => void;
  onClearAll: () => void;
  sorting?: GroupSorting;
  onRemoveSorting?: () => void;
  defaultSorting?: GroupSorting;
}

const statusLabels: Record<GroupFilters['status'], string> = {
  active: 'Ativo',
  inactive: 'Inativo',
  all: 'Todos',
};

const SORT_LABELS: Record<GroupSorting['sort_by'], string> = {
  name: 'Nome',
  created_at: 'Data de Criação',
  updated_at: 'Data de Atualização',
  status: 'Status',
};

export function GroupActiveFiltersChips({
  filters,
  onRemoveFilter,
  onClearAll,
  sorting,
  onRemoveSorting,
  // Mantido na API para compatibilidade; chip de ordenação agora aparece sempre que houver sorting.
  defaultSorting: _defaultSorting = { sort_by: 'name', sort_order: 'asc' },
}: GroupActiveFiltersChipsProps) {
  void _defaultSorting;
  const activeChips: { key: keyof GroupFilters; label: string }[] = [];

  if (filters.search.trim()) {
    activeChips.push({
      key: 'search',
      label: `Busca: ${filters.search.trim()}`,
    });
  }

  if (filters.status !== 'all') {
    activeChips.push({
      key: 'status',
      label: `Status: ${statusLabels[filters.status]}`,
    });
  }

  const hasActiveSorting = Boolean(sorting && onRemoveSorting);

  const sortingOrderLabel = (field: GroupSorting['sort_by'], order: 'asc' | 'desc') => {
    if (field === 'name') return order === 'asc' ? 'A-Z' : 'Z-A';
    if (field === 'status') return order === 'asc' ? 'Inativo→Ativo' : 'Ativo→Inativo';
    return order === 'asc' ? 'Antiga' : 'Recente';
  };

  const sortingLabel = sorting
    ? `${SORT_LABELS[sorting.sort_by]} (${sortingOrderLabel(sorting.sort_by, sorting.sort_order)})`
    : null;

  if (activeChips.length === 0 && !hasActiveSorting) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {activeChips.map(chip => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-2 px-3 py-1 text-sm rounded-full bg-gray-200 text-brand-700"
        >
          {chip.label}
          <button
            type="button"
            onClick={() => onRemoveFilter(chip.key)}
            className="text-brand-500 hover:text-muted transition-colors"
          >
            <X size={14} />
          </button>
        </span>
      ))}

      {hasActiveSorting && sortingLabel && onRemoveSorting && (
        <span className="inline-flex items-center gap-2 px-3 py-1 text-sm rounded-full bg-gray-200 text-brand-700">
          Ordenação: {sortingLabel}
          <button
            type="button"
            onClick={onRemoveSorting}
            className="text-brand-500 hover:text-muted transition-colors"
          >
            <X size={14} />
          </button>
        </span>
      )}

      <button
        type="button"
        onClick={onClearAll}
        className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-primary transition-colors"
      >
        <RefreshCcw size={14} />
        Limpar filtros
      </button>
    </div>
  );
}
