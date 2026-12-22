'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import { Edit, MapPin, Trash2, Users } from 'lucide-react';
import { Group } from '@/types';
import { MemberAvatarFacepile } from '@/components/members/MemberAvatarFacepile';
import { CardHeader } from '@/components/ui/CardHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  STACKED_LIST_POSITION_CLASSES,
  type StackedListPosition,
} from '@/lib/stackedListPosition';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

interface GroupCardCompactProps {
  group: Group;
  canEdit?: boolean;
  listPosition?: StackedListPosition;
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function GroupCardCompact({
  group,
  canEdit = true,
  listPosition = 'single',
  onClick,
  onEdit,
  onDelete,
}: GroupCardCompactProps) {
  const readOnly = canEdit === false;
  const inactive = !group.status;
  const memberCount = group.memberCount ?? 0;
  const congregationName = getCongregationDisplayName(group.congregations);

  const stopCardNavigation = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`flex min-w-0 cursor-pointer flex-col gap-0.5 px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500 sm:gap-1 sm:px-6 sm:py-4 md:flex-row md:items-center md:justify-between ${STACKED_LIST_POSITION_CLASSES[listPosition]} ${
        inactive
          ? 'bg-gray-100 hover:bg-gray-200/40'
          : 'bg-white hover:bg-accent-50/40'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary md:mt-0">
          <Users size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <CardHeader
            title={group.name}
            badges={[
              <StatusBadge
                key="status"
                variant={group.status ? 'active' : 'inactive'}
                size="sm"
              />,
              ...(congregationName
                ? [
                    <span
                      key="congregation"
                      className="inline-flex max-w-full items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-brand-700"
                    >
                      <MapPin size={12} className="shrink-0 text-muted" aria-hidden />
                      <span className="truncate">{congregationName}</span>
                    </span>,
                  ]
                : []),
            ]}
          />
          <p className="mt-0.5 truncate text-sm text-muted sm:mt-0">
            {group.members?.name
              ? `Responsável: ${group.members.name}`
              : 'Responsável: —'}
          </p>
        </div>
      </div>

      <div
        className="mt-2 flex flex-wrap items-center gap-1 sm:mt-3 md:ml-4 md:mt-0 md:shrink-0"
        onClick={stopCardNavigation}
        onKeyDown={stopCardNavigation}
      >
        <MemberAvatarFacepile
          variant="inline"
          members={group.memberPreview ?? []}
          totalCount={memberCount}
          className="mr-1"
        />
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
          aria-label={readOnly ? READER_TOOLTIP : 'Excluir'}
          onClick={onDelete}
          disabled={readOnly}
          className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded text-muted transition-colors hover:bg-accent-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Trash2 size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
