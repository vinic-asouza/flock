'use client';

import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { formatMemberName } from '@/utils/formatMemberName';
import { getCongregationDisplayName } from '@/utils/congregation';
import { calculateAge } from '@/utils';
import {
  STACKED_LIST_POSITION_CLASSES,
  type StackedListPosition,
} from '@/lib/stackedListPosition';
import { useNavigationFeedback } from '@/context/NavigationFeedbackContext';

interface MemberCardCompactProps {
  href?: string;
  leading?: ReactNode;
  actions?: ReactNode;
  listPosition?: StackedListPosition;
  /** Quando false, omite o pill de congregação ao lado do nome (ex.: roster de ministério). */
  showCongregation?: boolean;
  member: {
    id: string;
    name: string;
    birth?: string | null;
    active?: boolean;
    congregation?: { name: string; abbreviation?: string | null } | null;
    gender?: string | null;
    marital_status?: string | null;
    occupation?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    state?: string | null;
  };
}

export function MemberCardCompact({
  member,
  href,
  leading,
  actions,
  listPosition = 'single',
  showCongregation = true,
}: MemberCardCompactProps) {
  const { navigate } = useNavigationFeedback();
  const idade = member.birth ? calculateAge(member.birth) : null;
  const nameClassName = 'font-medium text-foreground text-sm truncate max-w-xs uppercase';
  const isClickable = Boolean(href);

  const stopCardNavigation = (event: MouseEvent | KeyboardEvent) => {
    event.stopPropagation();
  };

  const openDetail = (event: MouseEvent) => {
    if (!href) return;
    // Modified / middle-click → new tab (no nested <a>/<Link> around contact links).
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
    navigate(href);
  };

  return (
    <div
      role={isClickable ? 'link' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={isClickable ? openDetail : undefined}
      onAuxClick={
        isClickable
          ? (event) => {
              if (event.button === 1 && href) {
                event.preventDefault();
                window.open(href, '_blank', 'noopener,noreferrer');
              }
            }
          : undefined
      }
      onKeyDown={
        isClickable
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (href) navigate(href);
              }
            }
          : undefined
      }
      className={`px-4 py-3 transition-colors ${STACKED_LIST_POSITION_CLASSES[listPosition]} ${
        member.active === false ? 'bg-gray-100 hover:bg-gray-200/40' : 'bg-white hover:bg-accent-50/40'
      } ${leading || actions ? 'flex items-center gap-3' : 'flex flex-col gap-1'} ${isClickable ? 'cursor-pointer' : ''}`}
    >
      {leading}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className={nameClassName} title={member.name}>
            {formatMemberName(member.name)}
          </span>
          {showCongregation ? (
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-brand-700">
              {getCongregationDisplayName(member.congregation) || '—'}
            </span>
          ) : null}
        </div>
        <div
          className="flex flex-wrap items-center gap-3 text-xs text-muted"
          onClick={stopCardNavigation}
          onAuxClick={stopCardNavigation}
          onKeyDown={stopCardNavigation}
        >
          {idade !== null && <span>{idade} Anos</span>}
          {member.phone && (
            <a
              href={`tel:${member.phone.replace(/\D/g, '')}`}
              className="flex items-center gap-1 cursor-pointer text-muted hover:text-accent-600 transition-colors"
            >
              <Phone size={14} className="transition-colors" />
              {member.phone}
            </a>
          )}
          {member.whatsapp && (
            <a
              href={`https://wa.me/${member.whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 cursor-pointer text-muted hover:text-green-600 transition-colors"
            >
              <MessageCircle size={14} className="transition-colors" />
              {member.whatsapp}
            </a>
          )}
          {member.email && (
            <a
              href={`mailto:${member.email}`}
              className="flex items-center gap-1 cursor-pointer text-muted hover:text-accent-600 transition-colors"
            >
              <Mail size={14} className="transition-colors" />
              {member.email}
            </a>
          )}
        </div>
      </div>
      {actions ? (
        <div
          className="flex shrink-0 items-center gap-1"
          onClick={stopCardNavigation}
          onAuxClick={stopCardNavigation}
          onKeyDown={stopCardNavigation}
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}
