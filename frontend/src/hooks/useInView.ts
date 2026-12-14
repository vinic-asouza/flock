'use client';

import { useCallback, useEffect, useState, type RefCallback } from 'react';

export type UseInViewOptions = {
  /** Fraction of target visible (0–1). Default 0.25. */
  threshold?: number | number[];
  /** CSS margin around root. Default bottom inset so play starts slightly before full reveal. */
  rootMargin?: string;
  root?: Element | Document | null;
};

/**
 * Observe when an element intersects the viewport.
 * Used by panel motion: play on enter + when data changes while visible.
 */
export function useInView(options?: UseInViewOptions): {
  ref: RefCallback<Element>;
  inView: boolean;
} {
  const threshold = options?.threshold ?? 0.25;
  const rootMargin = options?.rootMargin ?? '0px 0px -8% 0px';
  const root = options?.root ?? null;
  const [node, setNode] = useState<Element | null>(null);
  const [inView, setInView] = useState(false);

  const ref = useCallback<RefCallback<Element>>((el) => {
    setNode(el);
  }, []);

  useEffect(() => {
    if (!node) {
      setInView(false);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(Boolean(entry?.isIntersecting));
      },
      { threshold, rootMargin, root },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, threshold, rootMargin, root]);

  return { ref, inView };
}
