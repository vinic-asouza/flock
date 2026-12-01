'use client';

import { Church } from 'lucide-react';

interface ActiveViewStickyBarProps {
  label: string;
  visible: boolean;
}

/**
 * Faixa fina no topo do conteúdo scrollável do Painel quando o bloco
 * Visualização sai da viewport. Wrapper `h-0` evita jump de layout.
 */
export function ActiveViewStickyBar({ label, visible }: ActiveViewStickyBarProps) {
  if (!visible) return null;

  return (
    <div className="sticky top-0 z-20 h-0">
      <div
        className="-mx-4 border-b border-white/10 bg-primary px-4 py-1.5 text-white shadow-sm sm:-mx-6 sm:px-6 md:-mx-10 md:px-10"
        aria-live="polite"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Church className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          <span className="truncate text-sm font-semibold tracking-wide">{label}</span>
        </div>
      </div>
    </div>
  );
}
