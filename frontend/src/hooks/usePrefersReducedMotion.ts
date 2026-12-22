'use client';

import { useEffect, useState } from 'react';

export function prefersReducedMotionFromMedia(media: { matches: boolean }): boolean {
  return media.matches;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(prefersReducedMotionFromMedia(mq));
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return reduced;
}