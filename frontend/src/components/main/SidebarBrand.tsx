'use client';

import { FlockLogo } from '@/components/ui/FlockLogo';
import { ChurchSwitcher } from '@/components/main/ChurchSwitcher';
import { useAuth } from '@/context/AuthContext';

type SidebarBrandProps = {
  /** Extra action on the right (e.g. close drawer). Absolute so brand stays centered. */
  trailing?: React.ReactNode;
};

export function SidebarBrand({ trailing }: SidebarBrandProps) {
  const { user } = useAuth();
  const churchName = user?.name || 'Igreja';

  return (
    <div className="relative shrink-0 border-b border-white/10 px-4 py-4">
      {trailing ? (
        <div className="absolute right-2 top-3 z-10">{trailing}</div>
      ) : null}

      <div className="flex flex-col items-center text-center space-y-2.5">
        <div className="flex items-center justify-center gap-2">
          <FlockLogo size={28} className="text-white shrink-0" />
          <span className="text-base font-semibold text-white tracking-tight">Flock</span>
        </div>
        <h1
          className="w-full max-w-[13.5rem] text-sm font-medium text-white/85 leading-snug text-balance break-words whitespace-normal"
          title={churchName}
        >
          {churchName}
        </h1>
        <div className="w-full max-w-[13.5rem]">
          <ChurchSwitcher variant="onPrimary" />
        </div>
      </div>
    </div>
  );
}
