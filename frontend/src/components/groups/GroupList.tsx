'use client';

import { Group } from '@/types';
import type { ViewMode } from '@/components/members/ViewModeSelector';
import { getStackedListPosition } from '@/lib/stackedListPosition';
import { GroupCard } from './GroupCard';
import { GroupCardCompact } from './GroupCardCompact';
import { AnimateList } from '@/components/ui/AnimateList';
import { ViewModeTransition } from '@/components/ui/ViewModeTransition';

interface GroupListProps {
  groups: Group[];
  onGroupClick: (id: string) => void;
  onEdit?: (id: string) => void;
  onDelete?: (group: Group) => void;
  canEdit?: boolean;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  viewMode?: ViewMode;
}

export function GroupList({
  groups,
  onGroupClick,
  onEdit,
  onDelete,
  canEdit = true,
  hasActiveFilters = false,
  onClearFilters,
  viewMode = 'list',
}: GroupListProps) {
  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
          <svg className="h-8 w-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
        <p className="mb-2 text-lg font-medium text-foreground">
          {hasActiveFilters
            ? 'Nenhum resultado para os filtros aplicados.'
            : 'Nenhum ministério encontrado'}
        </p>
        <p className="text-sm text-muted">
          {hasActiveFilters
            ? 'Ajuste a busca ou limpe os filtros para ver outros ministérios.'
            : 'Comece criando um novo ministério.'}
        </p>
        {hasActiveFilters && onClearFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-3 inline-flex min-h-11 items-center justify-center px-3 text-sm font-medium text-primary transition-colors hover:text-primary/80"
          >
            Limpar filtros
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <ViewModeTransition mode={viewMode}>
      {viewMode === 'list' ? (
        <AnimateList className="flex flex-col">
          {groups.map((group, index) => (
            <GroupCardCompact
              key={group.id}
              group={group}
              canEdit={canEdit}
              listPosition={getStackedListPosition(index, groups.length)}
              onClick={() => onGroupClick(group.id)}
              onEdit={onEdit ? () => onEdit(group.id) : undefined}
              onDelete={onDelete ? () => onDelete(group) : undefined}
            />
          ))}
        </AnimateList>
      ) : (
        <AnimateList className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-4">
          {groups.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              canEdit={canEdit}
              onClick={() => onGroupClick(group.id)}
              onEdit={onEdit ? () => onEdit(group.id) : undefined}
              onDelete={onDelete ? () => onDelete(group) : undefined}
            />
          ))}
        </AnimateList>
      )}
    </ViewModeTransition>
  );
}
