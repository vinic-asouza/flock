'use client';

import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { MobileNavDrawer } from '@/components/main/MobileNavDrawer';

/**
 * Chrome mínimo mobile: só hamburger para abrir o drawer (sem Header full).
 */
export function MobileShellBar() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const handleChange = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) setMobileNavOpen(false);
    };
    handleChange(mediaQuery);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return (
    <>
      <div className="md:hidden shrink-0 flex items-center min-h-12 px-3 pt-[env(safe-area-inset-top)] bg-app">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="inline-flex items-center justify-center rounded-lg min-h-11 min-w-11 text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Abrir menu de navegação"
        >
          <Menu size={22} />
        </button>
      </div>
      <MobileNavDrawer open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
    </>
  );
}
