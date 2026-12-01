'use client';

import { Church } from 'lucide-react';

interface ActiveViewStickyBarProps {
  label: string;
  visible: boolean;
}

/**
 * Faixa fina no topo do conteúdo scrollável do Painel quando o bloco
 * Visualização sai da viewport. Wrapper `h-0` evita jump de layout.
 * Visual: tint navy da paleta (`primary` #090725) + blur — sem bloco sólido.
 */
export function ActiveViewStickyBar({ label, visible }: ActiveViewStickyBarProps) {
  if (!visible) return null;

  return (
    <div className="sticky top-0 z-20 h-0">
      <div
        className="-mx-4 border-b border-primary/10 bg-primary/[0.06] px-4 py-1.5 text-primary shadow-sm backdrop-blur-sm sm:-mx-6 sm:px-6 md:-mx-10 md:px-10"
        aria-live="polite"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Church className="h-3.5 w-3.5 shrink-0 text-primary/55" aria-hidden />
          <span className="truncate text-sm font-medium tracking-wide text-primary">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}
