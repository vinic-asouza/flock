'use client';

import { FlockLogo } from '@/components/ui/FlockLogo';
import { ChurchSwitcher } from '@/components/main/ChurchSwitcher';
import { useAuth } from '@/context/AuthContext';

type SidebarBrandProps = {
  /** Extra action on the right (e.g. close drawer). */
  trailing?: React.ReactNode;
};

export function SidebarBrand({ trailing }: SidebarBrandProps) {
  const { user } = useAuth();
  const churchName = user?.name || 'Igreja';

  return (
    <div className="shrink-0 border-b border-white/10 px-4 py-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2 min-w-0">
            <FlockLogo size={28} className="text-white shrink-0" />
            <span className="text-base font-semibold text-white tracking-tight">Flock</span>
          </div>
          <h1
            className="text-sm font-medium text-white/80 truncate leading-snug"
            title={churchName}
          >
            {churchName}
          </h1>
          <ChurchSwitcher variant="onPrimary" />
        </div>
        {trailing ? <div className="shrink-0 pt-0.5">{trailing}</div> : null}
      </div>
    </div>
  );
}
