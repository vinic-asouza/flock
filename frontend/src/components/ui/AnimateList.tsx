'use client';

import { type ReactNode } from 'react';
import { clsx } from 'clsx';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

export function AnimateList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  staggerCap?: number;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <div className={clsx(className, !reduced && 'motion-list')}>
      {children}
    </div>
  );
}