'use client';

import { Eye, Edit, RefreshCw, Mail, MessageCircle, Phone, MapPin, Briefcase, Church, Users } from 'lucide-react';
import { calculateAge } from '@/utils';
import { formatMemberName } from '@/utils/formatMemberName';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  memberSituationBadgeVariant,
  memberSituationLabel,
  resolveMemberSituation,
} from '@/lib/memberSituation';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Spinner } from '@/components/ui/Spinner';
import { MemberAvatar } from '@/components/members/MemberAvatar';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

interface MemberCardGridProps {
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
    occupation?: string | null;
    spouse?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    address?: string | null;
    complement?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    state?: string | null;
    cep?: string | null;
  };
  canEdit?: boolean;
  isEditOpening?: boolean;
  onView?: () => void;
  onEdit?: () => void;
  onChangeSituation?: () => void;
}

function formatPhone(phone: string): string {
  const numbers = phone.replace(/\D/g, '');
  if (numbers.length === 10) {
    return numbers.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  } else if (numbers.length === 11) {
    return numbers.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
  return phone;
}

export function MemberCardGrid({
  member,
  canEdit = true,
  isEditOpening = false,
  onView,
  onEdit,
  onChangeSituation,
}: MemberCardGridProps) {
  const idade = calculateAge(member.birth);
  const readOnly = canEdit === false;
  const situation = resolveMemberSituation(member.situation, member.active);

  return (
    <div className={`flex flex-col border border-primary/10 rounded-xl px-6 py-4 h-full ${!member.active ? 'bg-gray-100' : 'bg-white'}`}>
      <div className="flex-1 min-w-0 space-y-2">
        {/* Linha 1: Avatar, nome e status */}
        <div className="flex flex-wrap items-center gap-2">
          <MemberAvatar name={member.name} size="md" />
          <span className="font-semibold text-foreground text-base truncate uppercase flex-1 min-w-0" title={member.name}>
            {formatMemberName(member.name)}
          </span>
          <StatusBadge
            variant={memberSituationBadgeVariant(situation)}
            label={memberSituationLabel(situation)}
            size="sm"
          />
        </div>
        
        {/* Informações Pessoais */}
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          {idade !== null && (
            <span>{idade} anos</span>
          )}
          {member.occupation && (
            <span className="flex items-center gap-1">
              <Briefcase size={12} className="text-brand-500" />
              {member.occupation}
            </span>
          )}
        </div>

        {/* Informações de Contato */}
        {(member.phone || member.whatsapp || member.email) && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            {member.phone && (
              <a href={`tel:${member.phone.replace(/\D/g, '')}`} className="flex items-center gap-1 hover:text-accent-600 transition-colors">
                <Phone size={14} className="text-brand-500 flex-shrink-0" />
                {formatPhone(member.phone)}
              </a>
            )}
            {member.whatsapp && (
              <a
                href={`https://wa.me/${member.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 hover:text-green-600 transition-colors"
              >
                <MessageCircle size={14} className="text-brand-500 flex-shrink-0" />
                {formatPhone(member.whatsapp)}
              </a>
            )}
            {member.email && (
              <a
                href={`mailto:${member.email}`}
                className="flex items-center gap-1 hover:text-accent-600 transition-colors truncate max-w-xs"
                title={member.email}
              >
                <Mail size={14} className="text-brand-500 flex-shrink-0" />
                {member.email}
              </a>
            )}
          </div>
        )}

        {/* Informações de Endereço */}
        {(member.address || member.neighborhood || member.city || member.state) && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            {member.address && (
              <span className="flex items-center gap-1">
                <MapPin size={14} className="text-brand-500 flex-shrink-0" />
                <span>{member.address}</span>
                {member.complement && <span>, {member.complement}</span>}
              </span>
            )}
            {(member.neighborhood || member.city || member.state) && (
              <span>
                {member.neighborhood && <span>{member.neighborhood}</span>}
                {member.neighborhood && (member.city || member.state) && <span> - </span>}
                {member.city && <span>{member.city}</span>}
                {member.city && member.state && <span>/</span>}
                {member.state && <span>{member.state}</span>}
              </span>
            )}
          </div>
        )}

        {/* Badges de congregação e grupos */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-brand-700">
            <Church size={12} className="text-muted" />
            {getCongregationDisplayName(member.congregation) || '—'}
          </span>
          {member.groups && member.groups.length > 0 && member.groups
            .filter(group => group.status) // Apenas grupos ativos
            .slice(0, 3) // Máximo de 3 grupos no card
            .map((group) => (
              <span 
                key={group.id} 
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700"
                title={group.name}
              >
                <Users size={12} className="text-purple-600" />
                <span>{group.name}</span>
              </span>
            ))}
          {member.groups && member.groups.filter(group => group.status).length > 3 && (
            <span className="px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
              +{member.groups.filter(group => group.status).length - 3}
            </span>
          )}
        </div>
      </div>
      
      {/* Ações alinhadas à direita */}
      <div className="flex gap-2 justify-end">
        <button
          title="Visualizar"
          onClick={onView}
          className="p-2 rounded hover:bg-accent-50 text-muted hover:text-primary transition-colors"
        >
          <Eye size={18} />
        </button>
        {onEdit && (
          <button
            title={readOnly ? READER_TOOLTIP : 'Editar'}
            onClick={onEdit}
            disabled={readOnly || isEditOpening}
            aria-busy={isEditOpening}
            className="inline-flex items-center justify-center min-h-11 min-w-11 p-2 rounded hover:bg-accent-50 text-muted hover:text-primary transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isEditOpening ? <Spinner size="sm" /> : <Edit size={18} />}
          </button>
        )}
        <button
          title={readOnly ? READER_TOOLTIP : 'Alterar situação'}
          onClick={onChangeSituation}
          disabled={readOnly}
          className="p-2 rounded hover:bg-accent-50 text-muted hover:text-accent-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw size={18} />
        </button>
      </div>
    </div>
  );
}
