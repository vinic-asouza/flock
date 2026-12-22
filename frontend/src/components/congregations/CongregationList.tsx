'use client';

import { useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import type { ViewMode } from '@/components/members/ViewModeSelector';
import { getStackedListPosition } from '@/lib/stackedListPosition';
import { apiService, formatApiError } from '@/services/api';
import { Congregation } from '@/types/congregation';
import { CongregationCard } from './CongregationCard';
import { CongregationCardCompact } from './CongregationCardCompact';
import { CongregationSummaryBar } from './CongregationSummaryBar';
import { CongregationsSkeleton } from './CongregationsSkeleton';
import { AnimateList } from '@/components/ui/AnimateList';
import { ViewModeTransition } from '@/components/ui/ViewModeTransition';

interface CongregationListProps {
  search?: string;
  canEdit?: boolean;
  onView?: (id: string) => void;
  onEdit: (id: string) => void;
  editOpeningId?: string | null;
  onDelete: (id: string, name: string, activeMembersCount?: number, isPrimary?: boolean) => void;
  onExport?: () => void;
  exporting?: boolean;
  refreshTrigger?: number;
  viewMode?: ViewMode;
  viewModeSelector?: ReactNode;
}

export function CongregationList({
  search = '',
  canEdit = true,
  onView,
  onEdit,
  editOpeningId = null,
  onDelete,
  onExport,
  exporting = false,
  refreshTrigger,
  viewMode = 'list',
  viewModeSelector,
}: CongregationListProps) {
  const [congregations, setCongregations] = useState<Congregation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadCongregations = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);
      setError(null);
      const congregationsData = await apiService.listCongregations(
        search.trim() ? { search: search.trim() } : undefined
      );
      if (requestId !== requestIdRef.current) {
        return;
      }
      setCongregations(congregationsData);
    } catch (err: unknown) {
      if (requestId !== requestIdRef.current) {
        return;
      }
      setError(formatApiError(err));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [search]);

  useEffect(() => {
    loadCongregations();
  }, [loadCongregations, refreshTrigger]);

  // Padrão DEV-231 item 9: contador "Membros (N)" sem F5
  useEffect(() => {
    const handleMemberUpdate = () => {
      void loadCongregations();
    };
    window.addEventListener('memberUpdated', handleMemberUpdate);
    return () => window.removeEventListener('memberUpdated', handleMemberUpdate);
  }, [loadCongregations]);

  const handleEdit = (id: string) => {
    onEdit(id);
  };

  const handleDelete = (id: string, name: string, activeMembersCount: number = 0, isPrimary: boolean = false) => {
    onDelete(id, name, activeMembersCount, isPrimary);
  };

  if (loading) {
    return <CongregationsSkeleton />;
  }
  
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <p className="text-lg font-medium text-foreground mb-2">Erro ao carregar congregações</p>
        <p className="text-sm text-muted mb-4">{error}</p>
        <button
          onClick={loadCongregations}
          className="inline-flex items-center justify-center min-h-11 px-4 py-2 bg-primary text-white rounded-lg hover:bg-brand-900 transition-colors"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (congregations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        </div>
        <p className="text-lg font-medium text-foreground mb-2">
          {search.trim() ? 'Nenhuma congregação encontrada' : 'Nenhuma congregação cadastrada'}
        </p>
        <p className="text-sm text-muted">
          {search.trim()
            ? 'Tente ajustar o termo de busca.'
            : 'Comece adicionando uma nova congregação.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <CongregationSummaryBar
        congregations={congregations}
        onExportClick={onExport}
        onRefreshClick={loadCongregations}
        exporting={exporting}
        viewModeSelector={viewModeSelector}
      />
      <ViewModeTransition mode={viewMode}>
        {viewMode === 'list' ? (
          <AnimateList className="flex min-w-0 flex-col">
            {congregations.map((congregation, index) => (
              <CongregationCardCompact
                key={congregation.id}
                congregation={congregation}
                canEdit={canEdit}
                listPosition={getStackedListPosition(index, congregations.length)}
                isEditOpening={editOpeningId === congregation.id}
                onView={onView ? () => onView(congregation.id) : undefined}
                onEdit={() => handleEdit(congregation.id)}
                onDelete={() =>
                  handleDelete(
                    congregation.id,
                    congregation.name,
                    congregation.activeMembersCount || 0,
                    congregation.is_primary
                  )
                }
              />
            ))}
          </AnimateList>
        ) : (
          <AnimateList className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
            {congregations.map((congregation) => (
              <CongregationCard
                key={congregation.id}
                congregation={congregation}
                canEdit={canEdit}
                isEditOpening={editOpeningId === congregation.id}
                onView={onView ? () => onView(congregation.id) : undefined}
                onEdit={() => handleEdit(congregation.id)}
                onDelete={() =>
                  handleDelete(
                    congregation.id,
                    congregation.name,
                    congregation.activeMembersCount || 0,
                    congregation.is_primary
                  )
                }
              />
            ))}
          </AnimateList>
        )}
      </ViewModeTransition>
    </div>
  );
}
