'use client';

import { Edit, MapPin, Trash2 } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Congregation } from '@/types/congregation';
import { MemberAvatarFacepile } from '@/components/members/MemberAvatarFacepile';
import { getCongregationDisplayName } from '@/utils/congregation';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

interface CongregationCardProps {
  congregation: Congregation;
  canEdit?: boolean;
  isEditOpening?: boolean;
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function CongregationCard({
  congregation,
  canEdit = true,
  isEditOpening = false,
  onView,
  onEdit,
  onDelete,
}: CongregationCardProps) {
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
      className="relative flex h-full min-w-0 cursor-pointer flex-col rounded-xl border border-primary/10 bg-white px-4 py-4 transition-colors hover:bg-accent-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 sm:px-6"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <MapPin size={18} aria-hidden />
        </div>
        <div className="flex gap-0.5">
          <button
            type="button"
            title={readOnly ? READER_TOOLTIP : 'Editar'}
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.();
            }}
            disabled={readOnly || isEditOpening}
            aria-busy={isEditOpening}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted transition-colors hover:bg-accent-50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isEditOpening ? <Spinner size="sm" /> : <Edit size={18} />}
          </button>
          <button
            type="button"
            title={deleteTooltip}
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.();
            }}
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

      <div className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold text-foreground" title={congregation.name}>
          {displayName}
        </span>

        <div className="mt-2 flex flex-wrap items-center gap-2">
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

        <p className="mt-2 truncate text-sm text-muted">
          {congregation.leader ? `Líder: ${congregation.leader}` : 'Líder: —'}
        </p>

        <p
          className="mt-1 line-clamp-2 text-sm text-muted"
          title={`${congregation.address}, ${congregation.city} - ${congregation.state}`}
        >
          {congregation.address}, {congregation.city} - {congregation.state}
        </p>
      </div>

      <MemberAvatarFacepile
        members={congregation.memberPreview ?? []}
        totalCount={memberCount}
      />
    </div>
  );
}
