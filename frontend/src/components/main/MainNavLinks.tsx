'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import type { MouseEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import {
  NAV_FOOTER_ITEMS,
  NAV_PRIMARY_ITEMS,
  isNavItemActive,
  type NavItem,
} from '@/components/main/navItems';

type MainNavLinksProps = {
  /** Called after a successful in-app navigation (e.g. close mobile drawer). */
  onNavigate?: () => void;
  className?: string;
};

function NavLinkItem({
  item,
  isActive,
  isLoading,
  onClick,
}: {
  item: NavItem;
  isActive: boolean;
  isLoading: boolean;
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const Icon: LucideIcon = item.icon;

  return (
    <Link
      href={item.href}
      className={`group relative flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40
        ${
          isActive
            ? 'bg-white/15 text-white'
            : 'text-white/70 hover:bg-white/10 hover:text-white'
        }`}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      aria-disabled={isLoading}
    >
      {isLoading ? (
        <Spinner size={18} className="shrink-0 !text-current" />
      ) : (
        <Icon size={18} className="shrink-0 transition-colors text-current" />
      )}
      <span className="flex-1">{item.label}</span>
    </Link>
  );
}

export function MainNavLinks({ onNavigate, className }: MainNavLinksProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loadingHref, setLoadingHref] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isPending) {
      setLoadingHref(null);
    }
  }, [pathname, isPending]);

  const handleNavigation = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.button !== 0
    ) {
      return;
    }

    if (pathname === href) {
      onNavigate?.();
      return;
    }

    event.preventDefault();
    setLoadingHref(href);
    onNavigate?.();
    startTransition(() => {
      router.push(href);
    });
  };

  const renderItems = (items: NavItem[]) =>
    items.map((item) => {
      const isActive = isNavItemActive(pathname, item.href);
      const isLoading = loadingHref === item.href && isPending;

      return (
        <NavLinkItem
          key={item.href}
          item={item}
          isActive={isActive}
          isLoading={isLoading}
          onClick={handleNavigation(item.href)}
        />
      );
    });

  return (
    <nav
      className={className ?? 'flex flex-1 flex-col min-h-0 px-2 py-3'}
      aria-label="Navegação principal"
    >
      <div className="flex-1 min-h-0 overflow-y-auto space-y-1">{renderItems(NAV_PRIMARY_ITEMS)}</div>
      <div className="shrink-0 border-t border-white/10 pt-2 mt-2 space-y-1">
        {renderItems(NAV_FOOTER_ITEMS)}
      </div>
    </nav>
  );
}
