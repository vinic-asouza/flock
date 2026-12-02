'use client';

import { useState, useMemo } from 'react';
import { Demographics } from '@/types';
import { PieChart } from '@/components/reports/charts/PieChart';
import { BarChart } from '@/components/reports/charts/BarChart';
import { MembersModal } from './MembersModal';
import { Users, Heart, Calendar, Eye } from 'lucide-react';
import { chartCategoryAt } from '@/utils/chartPalette';

interface DemographicsChartsProps {
  data: Demographics;
  loading?: boolean;
  viewMode?: 'all' | 'congregation';
  selectedCongregationId?: string;
}

export function DemographicsCharts({ data, loading = false, viewMode = 'all', selectedCongregationId }: DemographicsChartsProps) {
  const [isGenderModalOpen, setIsGenderModalOpen] = useState(false);
  const [isMaritalStatusModalOpen, setIsMaritalStatusModalOpen] = useState(false);
  const [isHasChildrenModalOpen, setIsHasChildrenModalOpen] = useState(false);
  const [isAgeRangeModalOpen, setIsAgeRangeModalOpen] = useState(false);

  // Converter dados de gênero para formato do gráfico
  const genderData = Object.entries(data.gender).map(([label, value], index) => ({
    label,
    value: value as number,
    color: getGenderColor(label, index),
  }));

  // Converter dados de estado civil para formato do gráfico
  const maritalStatusData = Object.entries(data.maritalStatus).map(([label, value], index) => ({
    label,
    value: value as number,
    color: getMaritalStatusColor(label, index),
  }));

  const hasChildrenSource = data.hasChildren ?? { 'Com filhos': 0, 'Sem filhos': 0 };
  const hasChildrenData = Object.entries(hasChildrenSource).map(([label, value], index) => ({
    label,
    value: value as number,
    color: getHasChildrenColor(label, index),
  }));

  // Converter dados de faixa etária para formato do gráfico
  const ageRangeData = useMemo(() => {
    const regularAgeRanges = Object.entries(data.ageRanges).map(([range, value], index) => ({
      label: getAgeRangeLabel(range),
      value: value as number, // Para o gráfico, value é o número
      count: value as number,
      color: getAgeRangeColor(range, index),
      rangeKey: range, // Adicionar o range original para uso no modal
    }));

    // Calcular total
    const totalValue = Object.values(data.ageRanges).reduce((sum, value) => sum + (value as number), 0);
    const totalItem = {
      label: 'Total',
      value: totalValue,
      count: totalValue,
      color: AGE_RANGE_COLOR.Total,
      rangeKey: null, // Total não aparece no modal
    };

    // Total primeiro para alinhar tipografia com demais barras do Painel
    return [totalItem, ...regularAgeRanges];
  }, [data.ageRanges]);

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

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
        <div className="p-1.5 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100">
          <Users size={16} className="text-accent-500" />
        </div>
        Demografia
      </h2>
      
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Gráfico de Gênero */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-medium text-gray-900 flex items-center gap-2">
              Gênero
            </h3>
            <button
              onClick={() => setIsGenderModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 text-sm font-medium text-primary bg-gray-100 hover:bg-gray-200 rounded-lg touch-manipulation transition-colors"
            >
              <Eye size={14} />
              Visualizar
            </button>
          </div>
          <PieChart data={genderData} />
        </div>

        {/* Gráfico de Estado Civil */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-medium text-gray-900 flex items-center gap-2">
              Estado Civil
            </h3>
            <button
              onClick={() => setIsMaritalStatusModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 text-sm font-medium text-primary bg-gray-100 hover:bg-gray-200 rounded-lg touch-manipulation transition-colors"
            >
              <Eye size={14} />
              Visualizar
            </button>
          </div>
          <PieChart data={maritalStatusData} />
        </div>

        {/* Gráfico de Filhos */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-medium text-gray-900">Filhos</h3>
            <button
              onClick={() => setIsHasChildrenModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 text-sm font-medium text-primary bg-gray-100 hover:bg-gray-200 rounded-lg touch-manipulation transition-colors"
            >
              <Eye size={14} />
              Visualizar
            </button>
          </div>
          <PieChart data={hasChildrenData} />
        </div>

        {/* Gráfico de Faixa Etária */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-medium text-gray-900 flex items-center gap-2">
              Faixa Etária
            </h3>
            <button
              onClick={() => setIsAgeRangeModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 text-sm font-medium text-primary bg-gray-100 hover:bg-gray-200 rounded-lg touch-manipulation transition-colors"
            >
              <Eye size={14} />
              Visualizar
            </button>
          </div>
          <BarChart data={ageRangeData} orientation="horizontal" showPercentage={true} />
        </div>
      </div>

      {/* Modal de Membros por Gênero */}
      <MembersModal
        isOpen={isGenderModalOpen}
        onClose={() => setIsGenderModalOpen(false)}
        title="Membros por Gênero"
        icon={<Users size={20} className="text-primary" />}
        tabs={genderData.map(g => ({ ...g, value: g.label, count: g.value }))}
        filterKey="gender"
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        sideLayout={true}
      />

      {/* Modal de Membros por Estado Civil */}
      <MembersModal
        isOpen={isMaritalStatusModalOpen}
        onClose={() => setIsMaritalStatusModalOpen(false)}
        title="Membros por Estado Civil"
        icon={<Heart size={20} className="text-primary" />}
        tabs={maritalStatusData.map(m => ({ ...m, value: m.label, count: m.value }))}
        filterKey="marital_status"
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        sideLayout={true}
      />

      {/* Modal de Membros por Filhos */}
      <MembersModal
        isOpen={isHasChildrenModalOpen}
        onClose={() => setIsHasChildrenModalOpen(false)}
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
      />

      {/* Modal de Membros por Faixa Etária */}
      <MembersModal
        isOpen={isAgeRangeModalOpen}
        onClose={() => setIsAgeRangeModalOpen(false)}
        title="Membros por Faixa Etária"
        icon={<Calendar size={20} className="text-primary" />}
        tabs={ageRangeData
          .filter(a => a.rangeKey !== null) // Excluir Total (apenas para visualização no gráfico)
          .map(a => ({ ...a, value: a.rangeKey! }))}
        filterKey="age_range" // Não usado quando customParamsBuilder está presente
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        sideLayout={true}
        customParamsBuilder={(tabValue) => {
          const ageBounds = getAgeRangeBounds(tabValue);
          return {
            age_from: ageBounds.age_from,
            age_to: ageBounds.age_to,
            active: true,
          };
        }}
      />
    </div>
  );
}

const GENDER_COLOR: Record<string, string> = {
  feminino: '#db2777', // magenta
  masculino: '#2563eb', // blue
  outro: '#0d9488', // teal
  'não informado': '#6b6b8f',
  'nao informado': '#6b6b8f',
  'sem informação': '#6b6b8f',
  'sem informacao': '#6b6b8f',
};

const MARITAL_COLOR: Record<string, string> = {
  'solteiro(a)': '#5346f0',
  solteiro: '#5346f0',
  solteira: '#5346f0',
  'casado(a)': '#0d9488',
  casado: '#0d9488',
  casada: '#0d9488',
  'divorciado(a)': '#d97706',
  divorciado: '#d97706',
  divorciada: '#d97706',
  'viúvo(a)': '#7c3aed',
  viúvo: '#7c3aed',
  viúva: '#7c3aed',
  'união estável': '#db2777',
  'uniao estavel': '#db2777',
  'não informado': '#6b6b8f',
  'nao informado': '#6b6b8f',
  'sem informação': '#6b6b8f',
  'sem informacao': '#6b6b8f',
};

const HAS_CHILDREN_COLOR: Record<string, string> = {
  'com filhos': '#059669', // emerald
  'sem filhos': '#2563eb', // blue
};

/** Uma cor por faixa + Total — sem repetir hex na mesma série. */
const AGE_RANGE_COLOR: Record<string, string> = {
  Total: '#090725', // primary (agregado)
  '0-12': '#2563eb', // blue
  '13-17': '#db2777', // magenta
  '18-25': '#0d9488', // teal
  '26-35': '#d97706', // amber
  '36-50': '#5346f0', // accent
  '51-65': '#0891b2', // cyan
  '65+': '#7c3aed', // purple
};

function getGenderColor(label: string, fallbackIndex = 0): string {
  const key = label.toLowerCase().trim();
  return GENDER_COLOR[key] ?? chartCategoryAt(fallbackIndex);
}

function getMaritalStatusColor(status: string, fallbackIndex = 0): string {
  const normalizedStatus = status.toLowerCase().trim();
  return MARITAL_COLOR[normalizedStatus] ?? chartCategoryAt(fallbackIndex);
}

function getHasChildrenColor(label: string, fallbackIndex = 0): string {
  const key = label.toLowerCase().trim();
  return HAS_CHILDREN_COLOR[key] ?? chartCategoryAt(fallbackIndex);
}

function getAgeRangeColor(range: string, fallbackIndex = 0): string {
  return AGE_RANGE_COLOR[range] ?? chartCategoryAt(fallbackIndex);
}

// Função para obter nomenclatura da faixa etária
function getAgeRangeLabel(range: string): string {
  const labels: Record<string, string> = {
    '0-12': 'Crianças (0-12 anos)',
    '13-17': 'Adolescentes (13-17 anos)',
    '18-25': 'Jovens (18-25 anos)',
    '26-35': 'Jovens Adultos (26-35 anos)',
    '36-50': 'Adultos (36-50 anos)',
    '51-65': 'Meia-idade (51-65 anos)',
    '65+': 'Idosos (65+ anos)',
  };
  return labels[range] || range;
}

/** Alinhado aos buckets de getMemberReports (calculateAge). */
function getAgeRangeBounds(ageRange: string): { age_from: number; age_to: number } {
  const ageRanges: Record<string, { age_from: number; age_to: number }> = {
    '0-12': { age_from: 0, age_to: 12 },
    '13-17': { age_from: 13, age_to: 17 },
    '18-25': { age_from: 18, age_to: 25 },
    '26-35': { age_from: 26, age_to: 35 },
    '36-50': { age_from: 36, age_to: 50 },
    '51-65': { age_from: 51, age_to: 65 },
    '65+': { age_from: 66, age_to: 150 },
  };

  return ageRanges[ageRange] ?? { age_from: 0, age_to: 150 };
}
