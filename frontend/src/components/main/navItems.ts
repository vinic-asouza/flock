import {
  Users,
  Home,
  Layers,
  Settings,
  UserPlus,
  BookOpen,
  UserCog,
  CalendarDays,
  GraduationCap,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Pin to the bottom of the sidebar / drawer (settings, tutorials). */
  footer?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { label: 'Painel', href: '/', icon: Home },
  { label: 'Membros', href: '/members', icon: Users },
  { label: 'Integração', href: '/integration', icon: UserPlus },
  { label: 'Ministérios', href: '/ministries', icon: UserCog },
  { label: 'Congregações', href: '/congregations', icon: Layers },
  { label: 'Eventos', href: '/events', icon: CalendarDays },
  { label: 'Ensino', href: '/teaching', icon: GraduationCap },
  // Calendário oculto no MVP (DEV-128); rethink via Eventos (DEV-102)
  { label: 'Configurações', href: '/settings', icon: Settings, footer: true },
  { label: 'Tutoriais', href: '/tutorials', icon: BookOpen, footer: true },
];

export const NAV_PRIMARY_ITEMS = NAV_ITEMS.filter((item) => !item.footer);
export const NAV_FOOTER_ITEMS = NAV_ITEMS.filter((item) => item.footer);

export function isNavItemActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(href));
}
