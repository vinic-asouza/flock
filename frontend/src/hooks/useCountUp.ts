'use client';

import { useEffect, useState } from 'react';
import { easeOutCubic } from './easeOutCubic';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export function useCountUp(
  target: number,
  options?: { durationMs?: number; enabled?: boolean },
): number {
  const durationMs = options?.durationMs ?? 420;
  const enabled = options?.enabled ?? true;
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setDisplay(0);
      return;
    }
    if (reduced || durationMs <= 0) {
      setDisplay(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const value = from + (target - from) * easeOutCubic(t);
      setDisplay(Math.round(value));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, reduced, enabled]);

  return display;
}
