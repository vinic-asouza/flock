'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useInView } from '@/hooks/useInView';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { LineChartData } from '@/types';
import { CHART_STROKE, withAlpha } from '@/utils/chartPalette';

interface LineChartProps {
  data: LineChartData[];
  height?: number;
}

export function LineChart({ data, height = 300 }: LineChartProps) {
  const reduced = usePrefersReducedMotion();
  const { ref: inViewRef, inView } = useInView({ once: true });
  const playedRef = useRef(false);
  const [hoveredPoint, setHoveredPoint] = useState<{ index: number; x: number; y: number } | null>(null);
  const [containerWidth, setContainerWidth] = useState(640);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const areaRef = useRef<SVGPathElement>(null);
  const gradientId = useId();
  const glowId = useId();
  const dataKey = data?.map((d) => `${d.label}:${d.total}`).join('|') ?? '';

  const setContainerNode = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      inViewRef(node);
    },
    [inViewRef],
  );

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    };

    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // pathLength=1 keeps dash units stable; play once per page load when in view
  useEffect(() => {
    const path = pathRef.current;
    const area = areaRef.current;
    if (!path) return;

    const showFinal = () => {
      path.style.strokeDasharray = '';
      path.style.strokeDashoffset = '';
      path.style.transition = '';
      if (area) {
        area.style.opacity = '1';
        area.style.transition = '';
      }
    };

    if (reduced) {
      playedRef.current = true;
      showFinal();
      return;
    }
    if (playedRef.current) {
      showFinal();
      return;
    }
    if (!inView || !dataKey) {
      path.style.transition = 'none';
      path.style.strokeDasharray = '1';
      path.style.strokeDashoffset = '1';
      if (area) {
        area.style.transition = 'none';
        area.style.opacity = '0';
      }
      return;
    }

    playedRef.current = true;
    path.style.transition = 'none';
    path.style.strokeDasharray = '1';
    path.style.strokeDashoffset = '1';
    if (area) {
      area.style.transition = 'none';
      area.style.opacity = '0';
    }
    path.getBoundingClientRect(); // flush
    path.style.transition = `stroke-dashoffset var(--motion-panel) var(--motion-ease)`;
    path.style.strokeDashoffset = '0';
    if (area) {
      area.style.transition = `opacity var(--motion-panel) var(--motion-ease)`;
      requestAnimationFrame(() => {
        if (areaRef.current) areaRef.current.style.opacity = '1';
      });
    }

    const clearDash = (event: TransitionEvent) => {
      if (event.propertyName !== 'stroke-dashoffset') return;
      path.style.strokeDasharray = '';
      path.style.strokeDashoffset = '';
      path.style.transition = '';
    };
    path.addEventListener('transitionend', clearDash);
    return () => path.removeEventListener('transitionend', clearDash);
  }, [dataKey, reduced, inView]);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-500">
        Nenhum dado disponível
      </div>
    );
  }

  const width = Math.max(containerWidth, 280);
  const paddingX = 16;
  const paddingTop = 24;
  const paddingBottom = 36;
  const chartWidth = width - paddingX * 2;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxValue = Math.max(...data.map((d) => d.total));
  const safeMaxValue = maxValue === 0 ? 1 : maxValue;
  const indexDivisor = data.length > 1 ? data.length - 1 : 1;

  const getY = (value: number) => chartHeight - (value / safeMaxValue) * chartHeight;
  const getX = (index: number) => (index / indexDivisor) * chartWidth;

  const points = data.map((d, index) => ({
    x: getX(index) + paddingX,
    y: getY(d.total) + paddingTop,
    label: d.label,
    total: d.total,
  }));

  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingBottom} L ${points[0].x} ${height - paddingBottom} Z`;
  const stroke = CHART_STROKE;

  return (
    <div ref={setContainerNode} className="relative w-full">
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
          <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <line
          x1={paddingX}
          y1={height - paddingBottom}
          x2={width - paddingX}
          y2={height - paddingBottom}
          stroke="#e5e7eb"
          strokeWidth="1"
        />

        <path
          ref={areaRef}
          d={areaPath}
          fill={`url(#${gradientId})`}
          style={reduced ? undefined : { opacity: 0 }}
        />
        <path
          ref={pathRef}
          d={linePath}
          fill="none"
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          style={
            reduced
              ? undefined
              : { strokeDasharray: 1, strokeDashoffset: 1 }
          }
          filter={hoveredPoint ? `url(#${glowId})` : undefined}
        />

        {points.map((p, index) => {
          const isActive = hoveredPoint?.index === index;
          return (
            <g
              key={`point-${index}`}
              onMouseEnter={() => setHoveredPoint({ index, x: p.x, y: p.y })}
              onMouseLeave={() => setHoveredPoint(null)}
              className="cursor-pointer"
            >
              {isActive && (
                <circle cx={p.x} cy={p.y} r="10" fill={withAlpha(stroke, 0.22)} />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={isActive ? 5 : 3.5}
                fill={stroke}
                stroke="#fff"
                strokeWidth="2"
              />
              {/* Hit area */}
              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
            </g>
          );
        })}

        {points.map((p, index) => {
          const showLabel =
            data.length <= 8 ||
            index === 0 ||
            index === data.length - 1 ||
            index % Math.ceil(data.length / 6) === 0;
          if (!showLabel) return null;
          return (
            <text
              key={`label-${index}`}
              x={p.x}
              y={height - paddingBottom + 18}
              textAnchor="middle"
              className="fill-gray-500 text-[11px]"
            >
              {p.label}
            </text>
          );
        })}
      </svg>

      {hoveredPoint && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+10px)] whitespace-nowrap rounded-full bg-gray-900 px-3 py-1.5 text-xs text-white shadow-lg"
          style={{
            left: `${(hoveredPoint.x / width) * 100}%`,
            top: `${(hoveredPoint.y / height) * 100}%`,
          }}
        >
          <span className="font-semibold tabular-nums">
            {data[hoveredPoint.index].total.toLocaleString('pt-BR')}
          </span>
          <span className="ml-1.5 text-white/70">{data[hoveredPoint.index].label}</span>
        </div>
      )}

      <div className="mt-3 flex justify-center gap-6">
        <div className="flex items-center gap-2">
          <div className="h-0.5 w-5 rounded-full" style={{ backgroundColor: stroke }} />
          <span className="text-sm text-gray-700">Total de Membros (Acumulado)</span>
        </div>
      </div>
    </div>
  );
}
