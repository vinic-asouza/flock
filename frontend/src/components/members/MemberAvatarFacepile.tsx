'use client';

import { MemberAvatar } from '@/components/members/MemberAvatar';

type PreviewMember = {
  id: string;
  name: string;
};

type MemberAvatarFacepileProps = {
  members: PreviewMember[];
  totalCount: number;
  /** Rótulo no singular/plural — default "integrante(s)" */
  noun?: { singular: string; plural: string };
  /** `card` = rodapé do card; `inline` = linha compacta */
  variant?: 'card' | 'inline';
  className?: string;
};

/**
 * Contagem tipograficamente maior + stack de avatares quando totalCount > 1.
 */
export function MemberAvatarFacepile({
  members,
  totalCount,
  noun = { singular: 'integrante', plural: 'integrantes' },
  variant = 'card',
  className = '',
}: MemberAvatarFacepileProps) {
  const label =
    totalCount === 0
      ? `Nenhum ${noun.singular}`
      : `${totalCount} ${totalCount === 1 ? noun.singular : noun.plural}`;

  const showPile = totalCount > 1 && members.length > 0;
  const visible = members.slice(0, 4);
  const layoutClass =
    variant === 'inline'
      ? 'flex items-center justify-end gap-2'
      : 'mt-auto flex items-center justify-between gap-3 pt-3';

  return (
    <div className={`${layoutClass} ${className}`}>
      {showPile ? (
        <div className="flex items-center -space-x-2" aria-hidden>
          {visible.map((member) => (
            <MemberAvatar
              key={member.id}
              name={member.name}
              size="xs"
              className="ring-2 ring-white"
            />
          ))}
        </div>
      ) : variant === 'card' ? (
        <span className="min-w-0" />
      ) : null}
      <span className="shrink-0 text-sm font-medium text-foreground">{label}</span>
    </div>
  );
}
