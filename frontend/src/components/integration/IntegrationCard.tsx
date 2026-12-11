import type { KeyboardEvent, MouseEvent } from 'react';
import { IntegrationMember } from '@/types';
import { IntegrationStatusBadge } from './IntegrationStatusBadge';
import { Edit, UserPlus, Trash2, XCircle } from 'lucide-react';
import { formatMemberName } from '@/utils/formatMemberName';
import { calculateAge } from '@/utils';
import { CardHeader } from '@/components/ui/CardHeader';
import { ContactLinks } from '@/components/ui/ContactLinks';
import { MemberAvatar } from '@/components/members/MemberAvatar';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  STACKED_LIST_POSITION_CLASSES,
  type StackedListPosition,
} from '@/lib/stackedListPosition';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

interface IntegrationCardProps {
  member: IntegrationMember;
  canEdit?: boolean;
  /** Admin/owner: permite exclusão permanente. */
  canHardDelete?: boolean;
  listPosition?: StackedListPosition;
  onEdit?: () => void;
  onConvert?: () => void;
  /** Soft discard (status → descartado). Preferido sobre onDelete. */
  onDiscard?: () => void;
  /** @deprecated Use onDiscard. Mantido para compatibilidade. */
  onDelete?: () => void;
  onHardDelete?: () => void;
  onView?: () => void;
}

const statusBackground: Record<string, string> = {
  em_progresso: 'bg-white hover:bg-accent-50/40',
  integrado: 'bg-canvas hover:bg-accent-50/40',
  descartado: 'bg-gray-100 hover:bg-gray-200/40',
};

const admissionLabels: Record<string, string> = {
  batismo: 'Batismo',
  transferencia: 'Transferência',
  'profissao de fe': 'Profissão de Fé',
  outro: 'Outro',
};

export function IntegrationCard({
  member,
  canEdit = true,
  canHardDelete = false,
  listPosition = 'single',
  onEdit,
  onConvert,
  onDiscard,
  onDelete,
  onHardDelete,
  onView,
}: IntegrationCardProps) {
  const readOnly = canEdit === false;
  const age = calculateAge(member.birth);
  const admissionLabel = member.expected_admission_type
    ? admissionLabels[member.expected_admission_type] || member.expected_admission_type
    : null;
  const canIntegrate = member.status === 'em_progresso';
  const canDiscard = member.status === 'em_progresso';
  const isDiscarded = member.status === 'descartado';
  const isIntegrated = member.status === 'integrado';
  const discardHandler = onDiscard ?? onDelete;
  const showNonIntegratedActions = !isIntegrated;

  const stopCardNavigation = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={onView}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onView?.();
        }
      }}
      className={`flex flex-col gap-1 sm:gap-2 px-3 py-3 sm:px-6 sm:py-4 md:flex-row md:items-center md:justify-between cursor-pointer transition-colors ${STACKED_LIST_POSITION_CLASSES[listPosition]} ${
        statusBackground[member.status] ?? 'bg-white hover:bg-accent-50/40'
      }`}
    >
      <div className="flex flex-1 min-w-0 gap-3 items-start md:items-center">
        <MemberAvatar name={member.name} size="sm" className="mt-0.5 md:mt-0" />
        <div className="flex-1 min-w-0">
          <CardHeader
            title={formatMemberName(member.name)}
            titleClassName="text-base break-words"
            badges={[
              <IntegrationStatusBadge key="status" status={member.status} />,
              <span key="congregation" className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-brand-700 max-w-[12rem] truncate">
                {getCongregationDisplayName(member.expected_congregation) || 'Não definida'}
              </span>,
              ...(admissionLabel
                ? [
                    <span
                      key="admission"
                      className="px-2 py-0.5 rounded-full text-xs font-medium bg-accent-100 text-accent-600"
                    >
                      {admissionLabel}
                    </span>,
                  ]
                : []),
            ]}
          />

          <div
            className="hidden md:flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted"
            onClick={stopCardNavigation}
            onKeyDown={stopCardNavigation}
          >
            <div className="flex items-center gap-1">
              <span>{age !== null ? `${age} anos` : 'Idade não informada'}</span>
            </div>

            {member.gender && (
              <span>
                {member.gender === 'masculino'
                  ? 'Masculino'
                  : member.gender === 'feminino'
                    ? 'Feminino'
                    : member.gender}
              </span>
            )}

            <ContactLinks whatsapp={member.whatsapp} phone={member.phone} />
          </div>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-2 mt-2 sm:mt-3 md:mt-0 md:ml-4 md:shrink-0"
        onClick={stopCardNavigation}
        onKeyDown={stopCardNavigation}
      >
        {showNonIntegratedActions && (
          <>
            <button
              type="button"
              title={
                readOnly
                  ? READER_TOOLTIP
                  : isDiscarded
                    ? 'Editar (pode alterar o status)'
                    : 'Editar'
              }
              onClick={onEdit}
              disabled={readOnly}
              className="inline-flex items-center justify-center min-h-11 min-w-11 p-2 rounded hover:bg-accent-50 text-muted hover:text-primary transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Edit size={18} />
            </button>
            {canDiscard && discardHandler ? (
              <button
                type="button"
                title={readOnly ? READER_TOOLTIP : 'Descartar'}
                onClick={discardHandler}
                disabled={readOnly}
                className="inline-flex items-center justify-center min-h-11 min-w-11 p-2 rounded hover:bg-accent-50 text-muted hover:text-red-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <XCircle size={18} />
              </button>
            ) : null}
            {canHardDelete && onHardDelete ? (
              <button
                type="button"
                title={readOnly ? READER_TOOLTIP : 'Excluir permanentemente'}
                onClick={onHardDelete}
                disabled={readOnly}
                className="inline-flex items-center justify-center min-h-11 min-w-11 p-2 rounded hover:bg-accent-50 text-muted hover:text-red-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Trash2 size={18} />
              </button>
            ) : null}
            {!isDiscarded ? (
              <button
                type="button"
                title={readOnly ? READER_TOOLTIP : 'Integrar'}
                onClick={onConvert}
                disabled={!canIntegrate || readOnly}
                className={`inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 rounded-lg text-sm font-medium transition-colors flex-1 sm:flex-initial ${
                  canIntegrate && !readOnly
                    ? 'bg-accent-100 text-primary hover:bg-accent-500/20'
                    : 'bg-gray-200 text-brand-500 cursor-not-allowed'
                }`}
              >
                <UserPlus size={18} className="shrink-0" />
                Integrar
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
