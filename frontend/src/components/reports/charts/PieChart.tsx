'use client';

import { useId, useState } from 'react';
import { PieChartData } from '@/types';
import { CHART_STROKE, donutGradientStops, legendDotGradient } from '@/utils/chartPalette';

interface PieChartProps {
  data: PieChartData[];
  size?: number;
}

export function PieChart({ data, size = 200 }: PieChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gradientPrefix = useId();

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
    const endAngle = currentAngle + angle;
    currentAngle += angle;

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

  const createDonutPath = (startAngle: number, endAngle: number) => {
    const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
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

  return (
    <div className="relative flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="overflow-visible">
          <defs>
            {slices.map((slice) => {
              const base = slice.color || CHART_STROKE;
              const stops = donutGradientStops(base);
              return (
                <radialGradient
                  key={`grad-${slice.index}`}
                  id={`${gradientPrefix}-${slice.index}`}
                  cx="50%"
                  cy="50%"
                  r="75%"
                  fx="42%"
                  fy="38%"
                >
                  <stop offset="0%" stopColor={stops.inner} />
                  <stop offset="55%" stopColor={stops.mid} />
                  <stop offset="100%" stopColor={stops.outer} />
                </radialGradient>
              );
            })}
          </defs>
          {slices.map((slice) => {
            if (slice.value <= 0 || slice.endAngle - slice.startAngle < 0.01) return null;
            const isHovered = hoveredIndex === slice.index;
            const dimmed = hoveredIndex !== null && !isHovered;
            return (
              <path
                key={slice.index}
                d={createDonutPath(slice.startAngle, slice.endAngle)}
                fill={`url(#${gradientPrefix}-${slice.index})`}
                stroke="#fff"
                strokeWidth="3"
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
              {slices[hoveredIndex].value.toLocaleString('pt-BR')} ({slices[hoveredIndex].percentage}%)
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
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/5"
                style={{
                  background: legendDotGradient(slice.color || CHART_STROKE),
                }}
              />
              <span className="truncate text-gray-700">{slice.label}</span>
            </div>
            <div className="ml-3 shrink-0 tabular-nums text-gray-600">
              <span className="font-medium text-primary">{slice.value.toLocaleString('pt-BR')}</span>
              <span className="ml-1 text-gray-500">({slice.percentage}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
