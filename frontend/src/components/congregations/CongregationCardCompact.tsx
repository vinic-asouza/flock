'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import { Edit, MapPin, Trash2 } from 'lucide-react';
import { Congregation } from '@/types/congregation';
import { MemberAvatarFacepile } from '@/components/members/MemberAvatarFacepile';
import { CardHeader } from '@/components/ui/CardHeader';
import { Spinner } from '@/components/ui/Spinner';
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
  isEditOpening?: boolean;
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function CongregationCardCompact({
  congregation,
  canEdit = true,
  listPosition = 'single',
  isEditOpening = false,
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
      role="link"
      tabIndex={0}
      onClick={onView}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onView?.();
        }
      }}
      className={`flex min-w-0 cursor-pointer flex-col gap-0.5 bg-white px-3 py-2.5 transition-colors hover:bg-accent-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500 sm:gap-1 sm:px-6 sm:py-4 md:flex-row md:items-center md:justify-between ${STACKED_LIST_POSITION_CLASSES[listPosition]}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary md:mt-0">
          <MapPin size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <CardHeader
            title={displayName}
            badges={[
              ...(congregation.is_primary
                ? [
                    <span
                      key="primary"
                      className="inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                    >
                      Principal
                    </span>,
                  ]
                : []),
              ...(abbreviation
                ? [
                    <span
                      key="abbreviation"
                      className="inline-flex max-w-full truncate rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-brand-700"
                    >
                      {abbreviation}
                    </span>,
                  ]
                : []),
            ]}
          />
          <p className="mt-0.5 truncate text-sm text-muted sm:mt-0">
            {congregation.leader ? `Líder: ${congregation.leader}` : 'Líder: —'}
            {' · '}
            <span title={`${congregation.address}, ${congregation.city} - ${congregation.state}`}>
              {congregation.city} - {congregation.state}
            </span>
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
          members={congregation.memberPreview ?? []}
          totalCount={memberCount}
          className="mr-1"
        />
        <button
          type="button"
          title={readOnly ? READER_TOOLTIP : 'Editar'}
          onClick={onEdit}
          disabled={readOnly || isEditOpening}
          aria-busy={isEditOpening}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted transition-colors hover:bg-accent-50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isEditOpening ? <Spinner size="sm" /> : <Edit size={18} />}
        </button>
        <button
          type="button"
          title={deleteTooltip}
          onClick={onDelete}
          disabled={deleteDisabled}
          aria-label={deleteTooltip}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded border transition-colors disabled:cursor-not-allowed ${
            deleteDisabled
              ? 'border-dashed border-brand-200 bg-canvas text-brand-300 opacity-100'
              : 'border-transparent text-muted hover:bg-accent-50 hover:text-red-600'
          }`}
        >
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );
}
