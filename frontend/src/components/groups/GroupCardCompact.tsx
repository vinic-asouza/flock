'use client';

import { MapPin, Users } from 'lucide-react';
import { Group } from '@/types';
import { MemberAvatarFacepile } from '@/components/members/MemberAvatarFacepile';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  STACKED_LIST_POSITION_CLASSES,
  type StackedListPosition,
} from '@/lib/stackedListPosition';

interface GroupCardCompactProps {
  group: Group;
  listPosition?: StackedListPosition;
  onClick?: () => void;
}

export function GroupCardCompact({
  group,
  listPosition = 'single',
  onClick,
}: GroupCardCompactProps) {
  const inactive = !group.status;
  const memberCount = group.memberCount ?? 0;
  const congregationName = getCongregationDisplayName(group.congregations);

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
      className={`flex min-w-0 cursor-pointer flex-col gap-2 px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3 ${STACKED_LIST_POSITION_CLASSES[listPosition]} ${
        inactive
          ? 'bg-gray-100 hover:bg-gray-200/40'
          : 'bg-white hover:bg-accent-50/40'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:mt-0">
          <Users size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground" title={group.name}>
              {group.name}
            </span>
            <StatusBadge variant={group.status ? 'active' : 'inactive'} size="sm" />
            {congregationName ? (
              <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-brand-700">
                <MapPin size={12} className="shrink-0" aria-hidden />
                <span className="truncate">{congregationName}</span>
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted">
            {group.members?.name
              ? `Responsável: ${group.members.name}`
              : 'Responsável: —'}
          </p>
        </div>
      </div>

      <MemberAvatarFacepile
        variant="inline"
        members={group.memberPreview ?? []}
        totalCount={memberCount}
        className="sm:shrink-0"
      />
    </div>
  );
}
