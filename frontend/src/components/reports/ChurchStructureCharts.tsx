'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ChurchStructure } from '@/types';
import { BarChart } from '@/components/reports/charts/BarChart';
import { PieChart } from '@/components/reports/charts/PieChart';
import { Building, Settings } from 'lucide-react';
import { chartCategoryAt } from '@/utils/chartPalette';

interface ChurchStructureChartsProps {
  data: ChurchStructure;
  loading?: boolean;
}

interface ChartDataItem {
  label: string;
  value: number;
  id: string | null;
  color: string;
  badge?: string;
}

export function ChurchStructureCharts({ data, loading = false }: ChurchStructureChartsProps) {
  const router = useRouter();

  const congregationsData = useMemo((): ChartDataItem[] => {
    const regularCongregations: ChartDataItem[] = Object.entries(data.congregations)
      .filter(([label, congregationData]) => label !== 'Sem congregação' && congregationData.id)
      .map(([label, congregationData]) => ({
        label,
        value: congregationData.count,
        id: congregationData.id,
        color: getCongregationColor(),
        badge: congregationData.is_primary ? 'Principal' : undefined,
      }))
      .sort((a, b) => b.value - a.value);

    const noCongregationData = data.congregations['Sem congregação'];
    const noCongregationItem: ChartDataItem | null = noCongregationData
      ? {
          label: 'Sem congregação',
          value: noCongregationData.count,
          id: null,
          color: getCongregationColor(),
        }
      : null;

    const totalValue = Object.values(data.congregations).reduce((sum, item) => sum + item.count, 0);
    const totalItem: ChartDataItem = {
      label: 'Total',
      value: totalValue,
      id: null,
      color: getCongregationColor(),
    };

    const result: ChartDataItem[] = [];
    if (noCongregationItem) {
      result.push(noCongregationItem);
    }
    result.push(...regularCongregations);
    result.push(totalItem);

    return result;
  }, [data.congregations]);

  const congregationsPieData = useMemo(() => {
    const slices = congregationsData
      .filter((item) => item.label !== 'Total')
      .map((item, index) => ({
        label: item.label,
        value: item.value,
        color: chartCategoryAt(index),
      }));

    if (slices.length <= 10) {
      return slices;
    }

    const top = slices.slice(0, 9);
    const othersValue = slices.slice(9).reduce((sum, item) => sum + item.value, 0);
    return [
      ...top,
      { label: 'Outros', value: othersValue, color: '#9ca3af' },
    ];
  }, [congregationsData]);

  const handleManageCongregations = () => {
    router.push('/congregations');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-6 bg-gray-200 rounded w-48 animate-pulse"></div>
        <div className="rounded-lg border border-gray-200 bg-white p-6 animate-pulse">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(220px,30%)]">
            <div className="h-64 bg-gray-200 rounded"></div>
            <div className="h-64 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100">
            <Building size={16} className="text-accent-500" />
          </div>
          Congregações
        </h2>
        <button
          onClick={handleManageCongregations}
          className="inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 text-sm font-medium text-primary bg-gray-100 hover:bg-gray-200 rounded-lg touch-manipulation transition-colors"
        >
          <Settings size={14} />
          Gerenciar Congregações
        </button>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(220px,30%)]">
          <div className="min-w-0">
            <BarChart data={congregationsData} orientation="horizontal" maxBars={10} showPercentage={true} />
          </div>
          <div className="min-w-0">
            <h3 className="mb-4 text-base font-medium text-gray-900">Proporção</h3>
            <PieChart data={congregationsPieData} />
          </div>
        </div>
      </div>
    </div>
  );
}

function getCongregationColor(): string {
  return '#5346f0';
}
