'use client';

import { useState, useMemo } from 'react';
import { MapPin, Eye } from 'lucide-react';
import { BarChart } from '@/components/reports/charts/BarChart';
import { PieChart } from '@/components/reports/charts/PieChart';
import { MemberModalWithSelect } from './MemberModalWithSelect';
import { useGeographyData } from '@/hooks/useGeographyData';
import { getStateName } from '@/utils';
import { chartCategoryAt } from '@/utils/chartPalette';

interface GeographySectionProps {
  cities: Record<string, number>;
  states: Record<string, number>;
  loading?: boolean;
  viewMode?: 'all' | 'congregation';
  selectedCongregationId?: string;
}

const CITY_DONUT_TOP_N = 7;

export function GeographySection({ 
  cities, 
  states, 
  loading = false, 
  viewMode = 'all', 
  selectedCongregationId 
}: GeographySectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const {
    states: statesOptions,
    filteredCities: citiesOptions,
    selectedState,
    selectedCity,
    setSelectedState,
    setSelectedCity
  } = useGeographyData(cities, states);

  const selectedValues = {
    state: selectedState,
    city: selectedCity
  };

  const handleFilterChange = (key: string, value: string) => {
    if (key === 'state') {
      setSelectedState(value);
    } else if (key === 'city') {
      setSelectedCity(value);
    }
  };

  const filters = [
    {
      key: 'state',
      label: 'Estado',
      placeholder: 'Selecione um estado',
      options: statesOptions.map(state => ({
        value: state.code,
        label: state.name,
        count: state.count
      })),
      disabled: false
    },
    {
      key: 'city',
      label: `Cidade ${selectedState ? `(${getStateName(selectedState)})` : ''}`,
      placeholder: selectedState ? "Selecione uma cidade" : "Primeiro selecione um estado",
      options: citiesOptions.map(city => ({
        value: city.name,
        label: city.name,
        count: city.count
      })),
      disabled: !selectedState
    }
  ];

  const citiesData = useMemo(() => {
    const regularCities = Object.entries(cities)
      .map(([label, value]) => ({
        label,
        value,
        color: getCityColor(),
      }))
      .sort((a, b) => b.value - a.value);

    const totalValue = Object.values(cities).reduce((sum, value) => sum + value, 0);
    return [
      { label: 'Total', value: totalValue, color: getCityColor() },
      ...regularCities,
    ];
  }, [cities]);

  const statesData = useMemo(() => {
    const regularStates = Object.entries(states)
      .map(([label, value]) => ({
        label,
        value,
        color: getStateColor(),
      }))
      .sort((a, b) => b.value - a.value);

    const totalValue = Object.values(states).reduce((sum, value) => sum + value, 0);
    return [
      { label: 'Total', value: totalValue, color: getStateColor() },
      ...regularStates,
    ];
  }, [states]);

  const citiesPieData = useMemo(() => {
    const sorted = Object.entries(cities)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    if (sorted.length === 0) {
      return [];
    }

    if (sorted.length <= CITY_DONUT_TOP_N) {
      return sorted.map((item, index) => ({
        ...item,
        color: chartCategoryAt(index),
      }));
    }

    const top = sorted.slice(0, CITY_DONUT_TOP_N);
    const othersValue = sorted.slice(CITY_DONUT_TOP_N).reduce((sum, item) => sum + item.value, 0);

    return [
      ...top.map((item, index) => ({
        ...item,
        color: chartCategoryAt(index),
      })),
      { label: 'Outros', value: othersValue, color: '#9ca3af' },
    ];
  }, [cities]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-6 bg-gray-200 rounded w-48 animate-pulse"></div>
        <div className="rounded-lg border border-gray-200 bg-white p-6 animate-pulse">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(220px,30%)]">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="h-64 bg-gray-200 rounded"></div>
              <div className="h-64 bg-gray-200 rounded"></div>
            </div>
            <div className="h-64 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
        <div className="p-1.5 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100">
          <MapPin size={16} className="text-accent-500" />
        </div>
        Distribuição Geográfica
      </h2>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(220px,30%)]">
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="min-w-0">
              <div className="mb-4 flex min-h-11 items-center justify-between gap-2">
                <h3 className="text-base font-medium text-gray-900">Cidades</h3>
              </div>
              <BarChart data={citiesData} orientation="horizontal" maxBars={10} />
            </div>

            <div className="min-w-0">
              <div className="mb-4 flex min-h-11 items-center justify-between gap-2">
                <h3 className="text-base font-medium text-gray-900">Estados</h3>
                <button
                  onClick={() => setIsModalOpen(true)}
                  className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-gray-200"
                >
                  <Eye size={14} />
                  Visualizar
                </button>
              </div>
              <BarChart data={statesData} orientation="horizontal" maxBars={10} />
            </div>
          </div>

          <div className="min-w-0">
            <div className="mb-4 flex min-h-11 items-center">
              <h3 className="text-base font-medium text-gray-900">Por cidade</h3>
            </div>
            <PieChart data={citiesPieData} />
          </div>
        </div>
      </div>

      <MemberModalWithSelect
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Membros por Localização"
        icon={<MapPin size={20} className="text-primary" />}
        filters={filters}
        selectedValues={selectedValues}
        onFilterChange={handleFilterChange}
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
      />
    </div>
  );
}

function getCityColor(): string {
  return '#5346f0';
}

function getStateColor(): string {
  return '#5346f0';
}
