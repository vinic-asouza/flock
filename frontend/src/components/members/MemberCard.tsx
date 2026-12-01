'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import { Eye, Edit, RefreshCw, Church, Users } from 'lucide-react';
import { formatMemberName } from '@/utils/formatMemberName';
import { calculateAge } from '@/utils';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CardHeader } from '@/components/ui/CardHeader';
import { ContactLinks } from '@/components/ui/ContactLinks';
import { MemberAvatar } from '@/components/members/MemberAvatar';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  memberSituationBadgeVariant,
  memberSituationLabel,
  resolveMemberSituation,
} from '@/lib/memberSituation';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

export type MemberCardListPosition = 'single' | 'first' | 'middle' | 'last';

const LIST_POSITION_CLASSES: Record<MemberCardListPosition, string> = {
  single: 'rounded-xl border border-primary/10',
  first: 'rounded-t-xl border border-primary/10',
  middle: 'rounded-none border-x border-b border-primary/10',
  last: 'rounded-b-xl border-x border-b border-primary/10',
};

interface MemberCardProps {
  member: {
    id: string;
    name: string;
    birth: string; // ISO date
    active: boolean;
    situation?: string;
    congregation?: { name: string; abbreviation?: string | null } | null;
    groups?: Array<{
      id: string;
      name: string;
      type: string;
      status: boolean;
    }>;
    gender: string;
    marital_status: string;
    whatsapp?: string | null;
    phone?: string | null;
    email?: string | null;
  };
  canEdit?: boolean;
  /** Posição na lista compacta: controla raio e bordas empilhadas. */
  listPosition?: MemberCardListPosition;
  onView?: () => void;
  onEdit?: () => void;
  onChangeSituation?: () => void;
}

export function MemberCard({
  member,
  canEdit = true,
  listPosition = 'single',
  onView,
  onEdit,
  onChangeSituation,
}: MemberCardProps) {
  const readOnly = canEdit === false;
  const idade = calculateAge(member.birth);
  const situation = resolveMemberSituation(member.situation, member.active);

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
      className={`flex flex-col gap-0.5 sm:gap-1 px-3 py-2.5 sm:px-6 sm:py-4 md:flex-row md:items-center md:justify-between min-w-0 cursor-pointer transition-colors ${LIST_POSITION_CLASSES[listPosition]} ${!member.active ? 'bg-gray-100 hover:bg-gray-200/40' : 'bg-white hover:bg-accent-50/40'}`}
    >
      <div className="flex flex-1 min-w-0 gap-3 items-start md:items-center">
        <MemberAvatar name={member.name} size="sm" className="mt-0.5 md:mt-0" />
        <div className="flex-1 min-w-0">
          {/* Linha 1: Nome e selos */}
          <CardHeader
            title={formatMemberName(member.name)}
            badges={[
              <StatusBadge key="status" variant={memberSituationBadgeVariant(situation)} label={memberSituationLabel(situation)} size="sm" />,
              <span key="congregation" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-brand-700 max-w-full">
                <Church size={12} className="text-muted shrink-0" />
                <span className="truncate">{getCongregationDisplayName(member.congregation) || '—'}</span>
              </span>,
              ...(member.groups && member.groups.length > 0
                ? member.groups
                    .filter(group => group.status)
                    .slice(0, 3)
                    .map((group) => (
                      <span
                        key={group.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700"
                        title={group.name}
                      >
                        <Users size={12} className="text-purple-600" />
                        <span>{group.name}</span>
                      </span>
                    ))
                : []),
              ...(member.groups && member.groups.filter(group => group.status).length > 3
                ? [
                    <span
                      key="more-groups"
                      className="px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700"
                    >
                      +{member.groups.filter(group => group.status).length - 3}
                    </span>,
                  ]
                : []),
            ]}
          />
          {/* Mobile: só contato (WhatsApp > telefone). Desktop: idade + contatos completos */}
          <div
            className="flex flex-wrap items-center gap-2 sm:gap-4 text-sm text-muted mt-0.5 sm:mt-0"
            onClick={stopCardNavigation}
            onKeyDown={stopCardNavigation}
          >
            <span className="hidden md:inline">{idade !== null ? `${idade} Anos` : '-'}</span>
            <ContactLinks
              whatsapp={member.whatsapp}
              phone={member.phone}
              className="md:hidden gap-2"
            />
            <ContactLinks
              whatsapp={member.whatsapp}
              phone={member.phone}
              email={member.email}
              className="hidden md:flex gap-4"
            />
          </div>
        </div>
      </div>
      {/* Ações */}
      <div
        className="flex flex-wrap gap-1 mt-2 sm:mt-3 md:mt-0 md:ml-4 shrink-0"
        onClick={stopCardNavigation}
        onKeyDown={stopCardNavigation}
      >
        <button
          type="button"
          title="Visualizar"
          onClick={onView}
          className="inline-flex items-center justify-center min-h-11 min-w-11 rounded hover:bg-accent-50 text-muted hover:text-primary transition-colors"
        >
          <Eye size={18} />
        </button>
        {member.active && (
          <button
            type="button"
            title={readOnly ? READER_TOOLTIP : 'Editar'}
            onClick={onEdit}
            disabled={readOnly}
            className="inline-flex items-center justify-center min-h-11 min-w-11 rounded hover:bg-accent-50 text-muted hover:text-primary transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Edit size={18} />
          </button>
        )}
        <button
          type="button"
          title={readOnly ? READER_TOOLTIP : 'Alterar situação'}
          onClick={onChangeSituation}
          disabled={readOnly}
          className="inline-flex items-center justify-center min-h-11 min-w-11 rounded hover:bg-accent-50 text-muted hover:text-accent-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw size={18} />
        </button>
      </div>
    </div>
  );
}
