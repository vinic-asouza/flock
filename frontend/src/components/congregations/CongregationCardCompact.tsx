'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import { Edit, MapPin, Trash2 } from 'lucide-react';
import { Congregation } from '@/types/congregation';
import { MemberAvatarFacepile } from '@/components/members/MemberAvatarFacepile';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  STACKED_LIST_POSITION_CLASSES,
  type StackedListPosition,
} from '@/lib/stackedListPosition';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

interface CongregationCardCompactProps {
  congregation: Congregation;
  canEdit?: boolean;
  listPosition?: StackedListPosition;
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function CongregationCardCompact({
  congregation,
  canEdit = true,
  listPosition = 'single',
  onView,
  onEdit,
  onDelete,
}: CongregationCardCompactProps) {
  const readOnly = canEdit === false;
  const deleteDisabled = readOnly || congregation.is_primary;
  const deleteTooltip = congregation.is_primary
    ? 'A congregação principal não pode ser excluída'
    : readOnly
      ? READER_TOOLTIP
      : 'Excluir';
  const displayName = congregation.name?.trim() || getCongregationDisplayName(congregation);
  const abbreviation = congregation.abbreviation?.trim();
  const memberCount = congregation.activeMembersCount ?? 0;

  const stopCardNavigation = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onView}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onView?.();
        }
      }}
      className={`flex min-w-0 cursor-pointer flex-col gap-2 px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3 ${STACKED_LIST_POSITION_CLASSES[listPosition]} bg-white hover:bg-accent-50/40`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:mt-0">
          <MapPin size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground" title={congregation.name}>
              {displayName}
            </span>
            {congregation.is_primary ? (
              <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Principal
              </span>
            ) : null}
            {abbreviation ? (
              <span className="inline-flex max-w-full truncate rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-brand-700">
                {abbreviation}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted">
            {congregation.leader ? `Líder: ${congregation.leader}` : 'Líder: —'}
            {' · '}
            <span title={`${congregation.address}, ${congregation.city} - ${congregation.state}`}>
              {congregation.city} - {congregation.state}
            </span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
        <MemberAvatarFacepile
          variant="inline"
          members={congregation.memberPreview ?? []}
          totalCount={memberCount}
        />
        <div className="flex gap-0.5" onClick={stopCardNavigation} onKeyDown={stopCardNavigation}>
          <button
            type="button"
            title={readOnly ? READER_TOOLTIP : 'Editar'}
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.();
            }}
            disabled={readOnly}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted transition-colors hover:bg-accent-50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Edit size={18} />
          </button>
          <button
            type="button"
            title={deleteTooltip}
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.();
            }}
            disabled={deleteDisabled}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted transition-colors hover:bg-accent-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
