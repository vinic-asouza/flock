'use client';

import { MainNavLinks } from '@/components/main/MainNavLinks';
import { SidebarBrand } from '@/components/main/SidebarBrand';
import { SidebarAccount } from '@/components/main/SidebarAccount';
import { SHELL_SURFACE_CLASS } from '@/components/main/shellStyles';

export function Sidebar() {
  return (
    <aside className={`relative z-30 hidden md:flex flex-col w-64 h-full shrink-0 ${SHELL_SURFACE_CLASS}`}>
      <SidebarBrand />
      <MainNavLinks />
      <SidebarAccount />
    </aside>
  );
}
