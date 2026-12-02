'use client';

import { BarChartData } from '@/types';
import { CHART_STROKE, barFillGradient, barFillGradientVertical } from '@/utils/chartPalette';

interface BarChartProps {
  data: BarChartData[];
  orientation?: 'horizontal' | 'vertical';
  maxBars?: number;
  showPercentage?: boolean;
}

export function BarChart({
  data,
  orientation = 'vertical',
  maxBars = 10,
  showPercentage = false,
}: BarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-500">
        Nenhum dado disponível
      </div>
    );
  }

  const sortedData = [...data].sort((a, b) => b.value - a.value).slice(0, maxBars);
  const maxValue = Math.max(...sortedData.map((item) => item.value), 1);

  const totalForPercentage = showPercentage
    ? sortedData.filter((item) => item.label !== 'Total').reduce((sum, item) => sum + item.value, 0)
    : 0;

  if (orientation === 'horizontal') {
    return (
      <div className="space-y-3.5">
        {sortedData.map((item, index) => {
          const percentage = (item.value / maxValue) * 100;
          const color = item.color || CHART_STROKE;

          return (
            <div key={`${item.label}-${index}`} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-gray-700">{item.label}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold text-primary">{item.value.toLocaleString('pt-BR')}</span>
                  {showPercentage && item.label !== 'Total' && totalForPercentage > 0 && (
                    <span className="ml-1 text-gray-500">
                      ({((item.value / totalForPercentage) * 100).toFixed(1)}%)
                    </span>
                  )}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-accent-50/80">
                <div
                  className="h-full rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-all duration-300"
                  style={{
                    width: `${percentage}%`,
                    background: barFillGradient(color),
                    minWidth: item.value > 0 ? '6px' : '0px',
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
    <div className="flex h-64 items-end justify-between gap-2">
      {sortedData.map((item, index) => {
        const percentage = (item.value / maxValue) * 100;
        const barHeight = (percentage / 100) * 200;
        const color = item.color || CHART_STROKE;

        return (
          <div key={`${item.label}-${index}`} className="flex flex-1 flex-col items-center">
            <div className="mb-1 text-center text-xs font-semibold tabular-nums text-primary">
              {item.value.toLocaleString('pt-BR')}
            </div>
            <div
              className="w-full rounded-t-md transition-all duration-300 hover:opacity-90"
              style={{
                height: `${barHeight}px`,
                background: barFillGradientVertical(color),
                minHeight: item.value > 0 ? '4px' : '0px',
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
