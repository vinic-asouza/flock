'use client';

import {
  Children,
  Fragment,
  cloneElement,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { clsx } from 'clsx';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const DEFAULT_CAP = 8;

type ChildProps = {
  className?: string;
  style?: CSSProperties;
};

function canMergeOntoChild(element: ReactElement): boolean {
  if (element.type === Fragment) return false;
  if (typeof element.type === 'symbol') return false;
  return true;
}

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

        const key = child.key ?? index;

        if (!canMergeOntoChild(child)) {
          return <Fragment key={key}>{child}</Fragment>;
        }

        if (reduced) {
          return cloneElement(child, { key });
        }

        const delay = Math.min(index, staggerCap - 1) * 30;
        const props = child.props as ChildProps;
        return cloneElement(child, {
          key,
          className: clsx(props.className, 'motion-list-item'),
          style: mergeAnimationStyle(props.style, delay),
        });
      })}
    </div>
  );
}

function mergeAnimationStyle(
  existing: CSSProperties | undefined,
  delayMs: number
): CSSProperties {
  return { ...existing, animationDelay: `${delayMs}ms` };
}