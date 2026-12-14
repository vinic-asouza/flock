'use client';

import { useState } from 'react';
import { Briefcase, Users, Eye } from 'lucide-react';
import { TopOccupation, Member } from '@/types';
import {
  MemberModalWithSelect,
  prefetchMemberModalWithSelect,
  type MemberModalWithSelectPayload,
} from './MemberModalWithSelect';
import { apiService } from '@/services/api';
import { Spinner } from '@/components/ui/Spinner';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';

interface OccupationsTableProps {
  data: TopOccupation[];
  loading?: boolean;
  viewMode?: 'all' | 'congregation';
  selectedCongregationId?: string;
}

type OccupationsModalPayload = {
  occupations: TopOccupation[];
  list: MemberModalWithSelectPayload;
};

async function fetchAllOccupations(
  viewMode: 'all' | 'congregation',
  selectedCongregationId: string | undefined,
  fallback: TopOccupation[],
): Promise<TopOccupation[]> {
  const filters: {
    active: boolean;
    limit: number;
    page: number;
    congregation_id?: string;
  } = {
    active: true,
    limit: 100,
    page: 1,
  };

  if (viewMode === 'congregation' && selectedCongregationId) {
    filters.congregation_id = selectedCongregationId;
  }

  const firstPageResponse = await apiService.listMembers(filters);

  if (!firstPageResponse.data || !Array.isArray(firstPageResponse.data)) {
    return fallback;
  }

  const occupationMap = new Map<string, number>();

  firstPageResponse.data.forEach((member: Member) => {
    const occupation = member.occupation || 'Não informado';
    occupationMap.set(occupation, (occupationMap.get(occupation) || 0) + 1);
  });

  const totalPages = firstPageResponse.pagination?.totalPages || 1;
  if (totalPages > 1) {
    const allPagesPromises = [];
    for (let page = 2; page <= totalPages; page++) {
      allPagesPromises.push(apiService.listMembers({ ...filters, page }));
    }

    const allPagesResults = await Promise.all(allPagesPromises);
    allPagesResults.forEach((pageResponse) => {
      if (pageResponse.data && Array.isArray(pageResponse.data)) {
        pageResponse.data.forEach((member: Member) => {
          const occupation = member.occupation || 'Não informado';
          occupationMap.set(occupation, (occupationMap.get(occupation) || 0) + 1);
        });
      }
    });
  }

  return Array.from(occupationMap.entries())
    .map(([occupation, count]) => ({ occupation, count }))
    .sort((a, b) => b.count - a.count);
}

export function OccupationsTable({
  data,
  loading = false,
  viewMode = 'all',
  selectedCongregationId,
}: OccupationsTableProps) {
  const [selectedOccupation, setSelectedOccupation] = useState('');
  const modalPrefetch = usePrefetchOpen<OccupationsModalPayload>();

  const selectedValues = {
    occupation: selectedOccupation,
  };

  const handleFilterChange = (key: string, value: string) => {
    if (key === 'occupation') {
      setSelectedOccupation(value);
    }
  };

  const allOccupations = modalPrefetch.data?.occupations ?? [];
  const occupationOptions =
    allOccupations.length > 0
      ? allOccupations.map((occupation) => ({
          value: occupation.occupation,
          label: occupation.occupation,
          count: occupation.count,
        }))
      : data.map((occupation) => ({
          value: occupation.occupation,
          label: occupation.occupation,
          count: occupation.count,
        }));

  const filters = [
    {
      key: 'occupation',
      label: 'Ocupação',
      placeholder: 'Digite para buscar uma ocupação...',
      options: occupationOptions,
      disabled: false,
      useSearch: true,
    },
  ];

  const openModal = () => {
    void modalPrefetch.openWith(async () => {
      const occupations = await fetchAllOccupations(viewMode, selectedCongregationId, data);
      const list = await prefetchMemberModalWithSelect({
        selectedValues: { occupation: '' },
        filterKeys: ['occupation'],
        viewMode,
        selectedCongregationId,
        skipList: true,
      });
      return { occupations, list };
    });
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-5 bg-gray-200 rounded w-32 animate-pulse"></div>
        <div className="bg-white rounded-lg border border-primary/10 p-4 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="px-4 py-3 border-b border-gray-100 last:border-b-0 md:odd:border-r md:odd:border-gray-100"
              >
                <div className="flex justify-between items-center">
                  <div className="h-3 bg-gray-200 rounded w-28"></div>
                  <div className="h-3 bg-gray-200 rounded w-12"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100">
            <Briefcase size={16} className="text-accent-500" />
          </div>
          Ocupações
        </h2>
        <div className="bg-white rounded-lg border border-primary/10 p-4">
          <div className="text-center text-gray-500 py-6">Nenhuma ocupação registrada</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
        <div className="p-1.5 rounded-lg bg-gradient-to-br from-accent-50 to-accent-100">
          <Briefcase size={16} className="text-accent-500" />
        </div>
        Ocupações
      </h2>
      <p className="text-sm text-gray-500 -mt-2">Somente membros ativos</p>

      <div className="bg-white rounded-lg border border-primary/10 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Users size={14} className="text-gray-500" />
              Distribuição por Profissão
            </h3>
            <button
              type="button"
              onClick={openModal}
              disabled={modalPrefetch.opening}
              aria-busy={modalPrefetch.opening}
              className="inline-flex items-center justify-center gap-2 min-h-11 px-3 py-2 text-sm font-medium text-primary bg-gray-100 hover:bg-gray-200 rounded-lg touch-manipulation transition-colors disabled:opacity-60"
            >
              {modalPrefetch.opening ? <Spinner size="sm" /> : <Eye size={14} />}
              Visualizar
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
          <div className="space-y-0">
            {data.slice(0, 5).map((occupation, index) => (
              <div
                key={index}
                className="px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0 md:border-r md:border-gray-100"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-6 h-6 bg-accent-50 text-primary rounded-full text-xs font-medium">
                      {index + 1}
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 truncate max-w-[12rem] sm:max-w-none">
                        {occupation.occupation}
                      </h4>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-semibold text-primary">{occupation.count}</div>
                    <div className="text-xs text-gray-500">
                      {occupation.count === 1 ? 'membro' : 'membros'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-0">
            {data.slice(5, 10).map((occupation, index) => (
              <div
                key={index + 5}
                className="px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-6 h-6 bg-accent-50 text-primary rounded-full text-xs font-medium">
                      {index + 6}
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 truncate max-w-[12rem] sm:max-w-none">
                        {occupation.occupation}
                      </h4>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-semibold text-primary">{occupation.count}</div>
                    <div className="text-xs text-gray-500">
                      {occupation.count === 1 ? 'membro' : 'membros'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {data.length > 10 && (
          <div className="px-4 py-2 bg-gray-50 text-center text-xs text-gray-500">
            Mostrando as 10 ocupações mais comuns
          </div>
        )}
      </div>

      <MemberModalWithSelect
        isOpen={modalPrefetch.isOpen}
        onClose={() => {
          modalPrefetch.close();
          setSelectedOccupation('');
        }}
        title="Membros por Ocupação"
        icon={<Briefcase size={20} className="text-primary" />}
        filters={filters}
        selectedValues={selectedValues}
        onFilterChange={handleFilterChange}
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        initialPayload={modalPrefetch.data?.list ?? null}
      />
    </div>
  );
}
