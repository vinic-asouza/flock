'use client';

import { useEffect, useRef, useState } from 'react';
import { MOTION_PANEL_MS } from '@/lib/motion';
import { easeOutCubic } from './easeOutCubic';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export function useCountUp(
  target: number,
  options?: { durationMs?: number; enabled?: boolean },
): number {
  const durationMs = options?.durationMs ?? MOTION_PANEL_MS;
  const enabled = options?.enabled ?? true;
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(0);
  const playedRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      if (!playedRef.current) setDisplay(0);
      return;
    }

    // After first play on this page load: snap to new targets (no replay).
    if (playedRef.current) {
      setDisplay(target);
      return;
    }

    if (reduced || durationMs <= 0) {
      playedRef.current = true;
      setDisplay(target);
      return;
    }

    playedRef.current = true;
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
