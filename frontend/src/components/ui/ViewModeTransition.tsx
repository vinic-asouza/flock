'use client';

import { type ReactNode } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

export function ViewModeTransition({
  mode,
  children,
}: {
  mode: string;
  children: ReactNode;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <div key={mode} className={!reduced ? 'motion-view-enter' : undefined}>
      {children}
    </div>
  );
}