'use client';

import { useMemo } from 'react';
import { Demographics } from '@/types';
import { PieChart } from '@/components/reports/charts/PieChart';
import { BarChart } from '@/components/reports/charts/BarChart';
import {
  MembersModal,
  prefetchMembersModalFirstTab,
  type MembersModalListPayload,
} from './MembersModal';
import { Users, Heart, Calendar, Eye } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
import { chartCategoryAt } from '@/utils/chartPalette';

type ModalKind = 'gender' | 'marital' | 'children' | 'age';

interface DemographicsChartsProps {
  data: Demographics;
  loading?: boolean;
  viewMode?: 'all' | 'congregation';
  selectedCongregationId?: string;
}

export function DemographicsCharts({
  data,
  loading = false,
  viewMode = 'all',
  selectedCongregationId,
}: DemographicsChartsProps) {
  const modalPrefetch = usePrefetchOpen<MembersModalListPayload>();

  const genderData = Object.entries(data.gender)
    .map(([label, value], index) => ({
      label,
      value: value as number,
      color: getGenderColor(label, index),
    }))
    .sort((a, b) => b.value - a.value);

  const maritalStatusData = Object.entries(data.maritalStatus)
    .map(([label, value], index) => ({
      label,
      value: value as number,
      color: getMaritalStatusColor(label, index),
    }))
    .sort((a, b) => b.value - a.value);

  const hasChildrenSource = data.hasChildren ?? { 'Com filhos': 0, 'Sem filhos': 0 };
  const hasChildrenData = Object.entries(hasChildrenSource)
    .map(([label, value], index) => ({
      label,
      value: value as number,
      color: getHasChildrenColor(label, index),
    }))
    .sort((a, b) => b.value - a.value);

  const ageRangeData = useMemo(() => {
    return Object.entries(data.ageRanges)
      .map(([range, value], index) => ({
        label: getAgeRangeLabel(range),
        value: value as number,
        count: value as number,
        color: getAgeRangeColor(range, index),
        rangeKey: range,
      }))
      .sort((a, b) => b.value - a.value);
  }, [data.ageRanges]);

  const openModal = (kind: ModalKind) => {
    const common = {
      viewMode,
      selectedCongregationId,
      itemsPerPage: 10,
    };
    if (kind === 'gender') {
      void modalPrefetch.openWith(
        () =>
          prefetchMembersModalFirstTab({
            ...common,
            tabs: genderData.map((g) => ({ value: g.label })),
            filterKey: 'gender',
          }),
        kind,
      );
      return;
    }
    if (kind === 'marital') {
      void modalPrefetch.openWith(
        () =>
          prefetchMembersModalFirstTab({
            ...common,
            tabs: maritalStatusData.map((m) => ({ value: m.label })),
            filterKey: 'marital_status',
          }),
        kind,
      );
      return;
    }
    if (kind === 'children') {
      void modalPrefetch.openWith(
        () =>
          prefetchMembersModalFirstTab({
            ...common,
            tabs: hasChildrenData.map((item) => ({ value: item.label })),
            filterKey: 'has_children',
            customParamsBuilder: (tabValue) => ({
              has_children: tabValue === 'Com filhos',
              active: true,
            }),
          }),
        kind,
      );
      return;
    }
    void modalPrefetch.openWith(
      () =>
        prefetchMembersModalFirstTab({
          ...common,
          tabs: ageRangeData.map((a) => ({ value: a.rangeKey })),
          filterKey: 'age_range',
          customParamsBuilder: (tabValue) => {
            const [minAge, maxAge] = tabValue.includes('+')
              ? [parseInt(tabValue, 10), undefined]
              : tabValue.split('-').map((n) => parseInt(n, 10));
            return {
              min_age: minAge,
              max_age: maxAge,
              active: true,
            };
          },
        }),
      kind,
    );
  };

  const viewButton = (kind: ModalKind) => {
    const busy = modalPrefetch.opening && modalPrefetch.openingKey === kind;
    return (
      <button
        type="button"
        onClick={() => openModal(kind)}
        disabled={modalPrefetch.opening}
        aria-busy={busy}
        className="inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 text-sm font-medium text-primary bg-gray-100 hover:bg-gray-200 rounded-lg touch-manipulation transition-colors disabled:opacity-60"
      >
        {busy ? <Spinner size="sm" /> : <Eye size={14} />}
        Visualizar
      </button>
    );
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="bg-white rounded-lg border border-gray-200 p-4 animate-pulse"
          >
            <div className="h-3 bg-gray-200 rounded w-28 mb-3"></div>
            <div className="h-48 bg-gray-200 rounded"></div>
          </div>
        ))}
      </div>
    );
  }

  const openKind = modalPrefetch.openingKey as ModalKind | null;
  const modalOpen = modalPrefetch.isOpen;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
        <div className="p-1.5 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100">
          <Users size={16} className="text-accent-500" />
        </div>
        Demografia
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-medium text-gray-900 flex items-center gap-2">Gênero</h3>
            {viewButton('gender')}
          </div>
          <PieChart data={genderData} />
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-medium text-gray-900 flex items-center gap-2">
              Estado Civil
            </h3>
            {viewButton('marital')}
          </div>
          <PieChart data={maritalStatusData} />
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-medium text-gray-900">Filhos</h3>
            {viewButton('children')}
          </div>
          <PieChart data={hasChildrenData} />
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-medium text-gray-900 flex items-center gap-2">
              Faixa Etária
            </h3>
            {viewButton('age')}
          </div>
          <BarChart
            data={ageRangeData}
            orientation="horizontal"
            showPercentage={true}
            scaleBy="total"
          />
        </div>
      </div>

      <MembersModal
        isOpen={modalOpen && openKind === 'gender'}
        onClose={modalPrefetch.close}
        title="Membros por Gênero"
        icon={<Users size={20} className="text-primary" />}
        tabs={genderData.map((g) => ({ ...g, value: g.label, count: g.value }))}
        filterKey="gender"
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        sideLayout={true}
        initialPayload={openKind === 'gender' ? modalPrefetch.data : null}
      />

      <MembersModal
        isOpen={modalOpen && openKind === 'marital'}
        onClose={modalPrefetch.close}
        title="Membros por Estado Civil"
        icon={<Heart size={20} className="text-primary" />}
        tabs={maritalStatusData.map((m) => ({ ...m, value: m.label, count: m.value }))}
        filterKey="marital_status"
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        sideLayout={true}
        initialPayload={openKind === 'marital' ? modalPrefetch.data : null}
      />

      <MembersModal
        isOpen={modalOpen && openKind === 'children'}
        onClose={modalPrefetch.close}
        title="Membros por Filhos"
        icon={<Users size={20} className="text-primary" />}
        tabs={hasChildrenData.map((item) => ({
          ...item,
          value: item.label,
          count: item.value,
        }))}
        filterKey="has_children"
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        sideLayout={true}
        customParamsBuilder={(tabValue) => ({
          has_children: tabValue === 'Com filhos',
          active: true,
        })}
        initialPayload={openKind === 'children' ? modalPrefetch.data : null}
      />

      <MembersModal
        isOpen={modalOpen && openKind === 'age'}
        onClose={modalPrefetch.close}
        title="Membros por Faixa Etária"
        icon={<Calendar size={20} className="text-primary" />}
        tabs={ageRangeData.map((a) => ({ ...a, value: a.rangeKey }))}
        filterKey="age_range"
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        sideLayout={true}
        customParamsBuilder={(tabValue) => {
          const [minAge, maxAge] = tabValue.includes('+')
            ? [parseInt(tabValue, 10), undefined]
            : tabValue.split('-').map((n) => parseInt(n, 10));
          return {
            min_age: minAge,
            max_age: maxAge,
            active: true,
          };
        }}
        initialPayload={openKind === 'age' ? modalPrefetch.data : null}
      />
    </div>
  );
}

function getGenderColor(gender: string, index: number): string {
  const colors: Record<string, string> = {
    Masculino: '#3B82F6',
    Feminino: '#EC4899',
    Outro: '#8B5CF6',
  };
  return colors[gender] || chartCategoryAt(index);
}

function getMaritalStatusColor(status: string, index: number): string {
  const colors: Record<string, string> = {
    Solteiro: '#10B981',
    Casado: '#3B82F6',
    Divorciado: '#F59E0B',
    Viúvo: '#6B7280',
    Outro: '#8B5CF6',
  };
  return colors[status] || chartCategoryAt(index);
}

function getHasChildrenColor(label: string, index: number): string {
  const colors: Record<string, string> = {
    'Com filhos': '#0EA5E9',
    'Sem filhos': '#94A3B8',
  };
  return colors[label] || chartCategoryAt(index);
}

function getAgeRangeColor(_range: string, index: number): string {
  return chartCategoryAt(index);
}

function getAgeRangeLabel(range: string): string {
  const labels: Record<string, string> = {
    '0-12': '0-12 anos',
    '13-17': '13-17 anos',
    '18-25': '18-25 anos',
    '26-35': '26-35 anos',
    '36-50': '36-50 anos',
    '51-65': '51-65 anos',
    '65+': '65+ anos',
  };
  return labels[range] || range;
}
