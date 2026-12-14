'use client';

import { Children, isValidElement, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const DEFAULT_CAP = 8;

export function AnimateList({
  children,
  className,
  staggerCap = DEFAULT_CAP,
}: {
  children: ReactNode;
  className?: string;
  staggerCap?: number;
}) {
  const reduced = usePrefersReducedMotion();
  const items = Children.toArray(children);

  return (
    <div className={className}>
      {items.map((child, index) => {
        if (!isValidElement(child)) return child;
        const delay = reduced ? 0 : Math.min(index, staggerCap - 1) * 30;
        return (
          <div
            key={child.key ?? index}
            className={clsx(!reduced && 'motion-list-item')}
            style={!reduced ? { animationDelay: `${delay}ms` } : undefined}
          >
            {child}
          </div>
        );
      })}
    </div>
  );
}