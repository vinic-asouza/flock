'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import { Edit, MapPin, Trash2, Users } from 'lucide-react';
import { Group } from '@/types';
import { MemberAvatarFacepile } from '@/components/members/MemberAvatarFacepile';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getCongregationDisplayName } from '@/utils/congregation';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

interface GroupCardProps {
  group: Group;
  canEdit?: boolean;
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function GroupCard({
  group,
  canEdit = true,
  onClick,
  onEdit,
  onDelete,
}: GroupCardProps) {
  const readOnly = canEdit === false;
  const inactive = !group.status;
  const memberCount = group.memberCount ?? 0;
  const congregationName = getCongregationDisplayName(group.congregations);

  const stopCardNavigation = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`relative flex h-full min-w-0 cursor-pointer flex-col rounded-xl border border-primary/10 px-4 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 sm:px-6 ${
        inactive
          ? 'bg-gray-100 opacity-90 hover:bg-gray-200/40'
          : 'bg-white hover:bg-accent-50/40'
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Users size={18} aria-hidden />
        </span>
        <div
          className="flex gap-0.5"
          onClick={stopCardNavigation}
          onKeyDown={stopCardNavigation}
        >
          <button
            type="button"
            title={readOnly ? READER_TOOLTIP : 'Editar'}
            aria-label={readOnly ? READER_TOOLTIP : 'Editar'}
            onClick={onEdit}
            disabled={readOnly}
            className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded text-muted transition-colors hover:bg-accent-50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Edit size={18} aria-hidden />
          </button>
          <button
            type="button"
            title={readOnly ? READER_TOOLTIP : 'Excluir'}
            onClick={onDelete}
            disabled={readOnly}
            className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded text-muted transition-colors hover:bg-accent-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 size={18} aria-hidden />
          </button>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold text-foreground" title={group.name}>
          {group.name}
        </span>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusBadge variant={group.status ? 'active' : 'inactive'} size="sm" />
          {congregationName ? (
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-brand-700">
              <MapPin size={12} className="shrink-0" aria-hidden />
              <span className="truncate">{congregationName}</span>
            </span>
          ) : null}
        </div>

        <p className="mt-2 truncate text-sm text-muted">
          {group.members?.name
            ? `Responsável: ${group.members.name}`
            : 'Responsável: —'}
        </p>
      </div>

      <MemberAvatarFacepile
        members={group.memberPreview ?? []}
        totalCount={memberCount}
      />
    </div>
  );
}
