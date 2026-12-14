'use client';

import { useEffect, useRef, useState } from 'react';
import { easeOutCubic } from '@/hooks/easeOutCubic';
import { useInView } from '@/hooks/useInView';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { MOTION_PANEL_MS } from '@/lib/motion';
import { PieChartData } from '@/types';
import { CHART_STROKE } from '@/utils/chartPalette';
import { formatPercentPtBr } from '@/utils';

interface PieChartProps {
  data: PieChartData[];
  size?: number;
}

export function PieChart({ data, size = 200 }: PieChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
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
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / MOTION_PANEL_MS);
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

  const total = data.reduce((sum, item) => sum + item.value, 0);
  const outerRadius = (size - 24) / 2;
  const innerRadius = outerRadius * 0.62;
  const center = size / 2;

  let currentAngle = -90;
  const slices = data.map((item, index) => {
    const percentage = total > 0 ? (item.value / total) * 100 : 0;
    const angle = total > 0 ? (item.value / total) * 360 : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle * progress;
    currentAngle += angle * progress;

    return {
      ...item,
      index,
      percentage: Math.round(percentage * 10) / 10,
      startAngle,
      endAngle,
    };
  });

  const polar = (angleDeg: number, radius: number) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: center + radius * Math.cos(rad),
      y: center + radius * Math.sin(rad),
    };
  };

  /**
   * SVG arcs with start === end (full 360°) are degenerate and draw nothing.
   * Split near-full circles into two half-arcs (non-recursive).
   */
  const buildDonutArc = (startAngle: number, endAngle: number) => {
    const sweep = endAngle - startAngle;
    const largeArcFlag = sweep > 180 ? 1 : 0;
    const outerStart = polar(startAngle, outerRadius);
    const outerEnd = polar(endAngle, outerRadius);
    const innerEnd = polar(endAngle, innerRadius);
    const innerStart = polar(startAngle, innerRadius);

    return [
      `M ${outerStart.x} ${outerStart.y}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${outerEnd.x} ${outerEnd.y}`,
      `L ${innerEnd.x} ${innerEnd.y}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${innerStart.x} ${innerStart.y}`,
      'Z',
    ].join(' ');
  };

  const createDonutPath = (startAngle: number, endAngle: number) => {
    const sweep = endAngle - startAngle;
    if (sweep >= 359.99) {
      const mid = startAngle + 180;
      return `${buildDonutArc(startAngle, mid)} ${buildDonutArc(mid, startAngle + 360)}`;
    }
    return buildDonutArc(startAngle, endAngle);
  };

  return (
    <div ref={inViewRef} className="relative flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="overflow-visible">
          {slices.map((slice) => {
            if (slice.value <= 0 || slice.endAngle - slice.startAngle < 0.01) return null;
            const isHovered = hoveredIndex === slice.index;
            const dimmed = hoveredIndex !== null && !isHovered;
            const isSingleFullSlice = slices.length === 1 && total > 0 && progress >= 1;
            const fill = slice.color || CHART_STROKE;
            return (
              <path
                key={slice.index}
                d={createDonutPath(slice.startAngle, slice.endAngle)}
                fill={fill}
                stroke={isSingleFullSlice ? fill : '#fff'}
                strokeWidth={isSingleFullSlice ? 0 : 3}
                opacity={dimmed ? 0.45 : 1}
                className="cursor-pointer transition-opacity duration-150"
                onMouseEnter={() => setHoveredIndex(slice.index)}
                onMouseLeave={() => setHoveredIndex(null)}
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold tabular-nums text-primary leading-none">
            {total.toLocaleString('pt-BR')}
          </span>
          <span className="mt-1 text-[10px] font-medium uppercase tracking-wide text-muted">
            Total
          </span>
        </div>

        {hoveredIndex !== null && (
          <div className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-gray-900 px-3 py-1.5 text-xs text-white shadow-lg">
            <span className="font-semibold">{slices[hoveredIndex].label}</span>
            <span className="ml-1.5 tabular-nums text-white/80">
              {slices[hoveredIndex].value.toLocaleString('pt-BR')} (
              {formatPercentPtBr(slices[hoveredIndex].percentage)})
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 w-full space-y-2">
        {slices.map((slice) => (
          <div
            key={slice.index}
            className="flex items-center justify-between text-sm"
            onMouseEnter={() => setHoveredIndex(slice.index)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <div className="flex min-w-0 items-center gap-2">
              <div
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: slice.color || CHART_STROKE }}
              />
              <span className="truncate text-gray-700">{slice.label}</span>
            </div>
            <div className="ml-3 shrink-0 tabular-nums text-gray-600">
              <span className="font-medium text-primary">{slice.value.toLocaleString('pt-BR')}</span>
              <span className="ml-1 text-gray-500">({formatPercentPtBr(slice.percentage)})</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}