'use client';

import { useEffect, useRef, useState } from 'react';
import { easeOutCubic } from '@/hooks/easeOutCubic';
import { useInView } from '@/hooks/useInView';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { MOTION_PANEL_MS } from '@/lib/motion';
import { BarChartData } from '@/types';
import { CHART_STROKE } from '@/utils/chartPalette';
import { formatPercentPtBr } from '@/utils';

interface BarChartProps {
  data: BarChartData[];
  orientation?: 'horizontal' | 'vertical';
  maxBars?: number;
  showPercentage?: boolean;
  /** `max` = maior barra 100%; `total` = largura/altura = valor/soma (proporção real). */
  scaleBy?: 'max' | 'total';
}

function animatedBarPct(percentage: number, index: number, progress: number): number {
  const start = (Math.min(index, 7) / 7) * 0.35;
  const localT = progress <= start ? 0 : Math.min(1, (progress - start) / (1 - start));
  return percentage * easeOutCubic(localT);
}

export function BarChart({
  data,
  orientation = 'vertical',
  maxBars = 10,
  showPercentage = false,
  scaleBy = 'max',
}: BarChartProps) {
  const [progress, setProgress] = useState(0);
  const reduced = usePrefersReducedMotion();
  const { ref: inViewRef, inView } = useInView({ once: true });
  const playedRef = useRef(false);
  const dataKey = data?.map((d) => `${d.label}:${d.value}`).join('|') ?? '';

  useEffect(() => {
    if (reduced) {
      playedRef.current = true;
      setProgress(1);
      return;
    }
    if (playedRef.current) {
      setProgress(1);
      return;
    }
    if (!inView || !dataKey) {
      setProgress(0);
      return;
    }
    playedRef.current = true;
    setProgress(0);
    let raf = 0;
    const animStart = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - animStart) / MOTION_PANEL_MS);
      setProgress(easeOutCubic(t));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dataKey, reduced, inView]);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-500">
        Nenhum dado disponível
      </div>
    );
  }

  const sortedData = [...data].sort((a, b) => b.value - a.value).slice(0, maxBars);
  const seriesWithoutTotal = sortedData.filter((item) => item.label !== 'Total');
  const maxValue = Math.max(...sortedData.map((item) => item.value), 1);
  const totalValue = seriesWithoutTotal.reduce((sum, item) => sum + item.value, 0);
  const scaleDenominator = scaleBy === 'total' ? Math.max(totalValue, 1) : maxValue;

  const totalForPercentage = showPercentage ? totalValue : 0;

  if (orientation === 'horizontal') {
    return (
      <div ref={inViewRef} className="space-y-3.5">
        {sortedData.map((item, index) => {
          const percentage = (item.value / scaleDenominator) * 100;
          const animatedPct = animatedBarPct(percentage, index, progress);
          const color = item.color || CHART_STROKE;

          return (
            <div key={`${item.label}-${index}`} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-gray-700">
                  <span className="truncate">{item.label}</span>
                  {item.badge ? (
                    <span className="inline-flex shrink-0 items-center rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      {item.badge}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold text-primary">{item.value.toLocaleString('pt-BR')}</span>
                  {showPercentage && item.label !== 'Total' && totalForPercentage > 0 && (
                    <span className="ml-1 text-gray-500">
                      ({formatPercentPtBr((item.value / totalForPercentage) * 100)})
                    </span>
                  )}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-accent-50">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${animatedPct}%`,
                    backgroundColor: color,
                    minWidth: item.value > 0 && animatedPct > 0 ? '6px' : '0px',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={inViewRef} className="flex h-64 items-end justify-between gap-2">
      {sortedData.map((item, index) => {
        const percentage = (item.value / scaleDenominator) * 100;
        const animatedPct = animatedBarPct(percentage, index, progress);
        const barHeight = (animatedPct / 100) * 200;
        const color = item.color || CHART_STROKE;

        return (
          <div key={`${item.label}-${index}`} className="flex flex-1 flex-col items-center">
            <div className="mb-1 text-center text-xs font-semibold tabular-nums text-primary">
              {item.value.toLocaleString('pt-BR')}
            </div>
            <div
              className="w-full rounded-t-md hover:opacity-90"
              style={{
                height: `${barHeight}px`,
                backgroundColor: color,
                minHeight: item.value > 0 && animatedPct > 0 ? '4px' : '0px',
              }}
            />
            <div className="mt-2 origin-left -rotate-45 text-center text-xs text-gray-600">
              {item.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}