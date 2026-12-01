'use client';

import { MainNavLinks } from '@/components/main/MainNavLinks';
import { SidebarBrand } from '@/components/main/SidebarBrand';
import { SidebarAccount } from '@/components/main/SidebarAccount';

export function Sidebar() {
  return (
    <aside className="hidden md:flex flex-col w-64 bg-primary h-full shrink-0">
      <SidebarBrand />
      <MainNavLinks />
      <SidebarAccount />
    </aside>
  );
}
