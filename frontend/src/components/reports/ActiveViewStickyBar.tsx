'use client';

import { Church } from 'lucide-react';

interface ActiveViewStickyBarProps {
  label: string;
  visible: boolean;
}

/**
 * Faixa fina no topo do conteúdo scrollável do Painel quando o bloco
 * Visualização sai da viewport. Wrapper `h-0` evita jump de layout.
 * Visual: wash azul-navy da paleta (#090725) + blur, sem borda.
 */
export function ActiveViewStickyBar({ label, visible }: ActiveViewStickyBarProps) {
  if (!visible) return null;

  return (
    <div className="sticky top-0 z-20 h-0">
      <div
        className="-mx-4 bg-[#d8dcf0]/90 px-4 py-1.5 text-primary shadow-sm backdrop-blur-sm sm:-mx-6 sm:px-6 md:-mx-10 md:px-10"
        aria-live="polite"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Church className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden />
          <span className="truncate text-sm font-medium tracking-wide text-primary">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}
