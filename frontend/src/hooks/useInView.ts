'use client';

import { useCallback, useEffect, useState, type RefCallback } from 'react';

export type UseInViewOptions = {
  /** Fraction of target visible (0–1). Default 0.25. */
  threshold?: number | number[];
  /** CSS margin around root. Default bottom inset so play starts slightly before full reveal. */
  rootMargin?: string;
  root?: Element | Document | null;
  /**
   * When true, latch `inView` on first intersection and disconnect the observer.
   * Panel motion uses this so effects run once per page load.
   */
  once?: boolean;
};

/**
 * Observe when an element intersects the viewport.
 */
export function useInView(options?: UseInViewOptions): {
  ref: RefCallback<Element>;
  inView: boolean;
} {
  const threshold = options?.threshold ?? 0.25;
  const rootMargin = options?.rootMargin ?? '0px 0px -8% 0px';
  const root = options?.root ?? null;
  const once = options?.once ?? false;
  const [node, setNode] = useState<Element | null>(null);
  const [inView, setInView] = useState(false);

  const ref = useCallback<RefCallback<Element>>((el) => {
    setNode(el);
  }, []);

  useEffect(() => {
    if (!node) {
      if (!once) setInView(false);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          if (!once) setInView(false);
          return;
        }
        setInView(true);
        if (once) observer.disconnect();
      },
      { threshold, rootMargin, root },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, threshold, rootMargin, root, once]);

  return { ref, inView };
}
