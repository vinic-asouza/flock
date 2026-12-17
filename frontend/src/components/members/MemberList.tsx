'use client';

import { useEffect, useRef } from 'react';
import { MemberCard } from './MemberCard';
import { MemberCardGrid } from './MemberCardGrid';
import { ViewMode } from './ViewModeSelector';
import { Pagination } from '../common/Pagination';
import { MemberFilters } from '@/app/(main)/members/page';
import { useMembers } from '@/context/MembersContext';
import { Download, RefreshCcw, FileSpreadsheet, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { AnimateList } from '@/components/ui/AnimateList';
import { ViewModeTransition } from '@/components/ui/ViewModeTransition';
import { getStackedListPosition } from '@/lib/stackedListPosition';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

export function MemberList({ 
  onTotalChange, 
  filters, 
  sorting,
  canEdit,
  onView,
  onEdit,
  editOpeningId,
  onChangeSituation,
  viewModeSelector,
  viewMode,
  isViewModeLoaded,
  onExport,
  onExportCSV,
  onPageChange,
  onAddMember,
  canAddMember = true,
}: { 
  onTotalChange?: (total: number) => void; 
  filters: MemberFilters;
  sorting?: { sort_by: string; sort_order: 'asc' | 'desc' };
  canEdit?: boolean;
  onPageChange?: (page: number) => void;
  onView?: (id: string, name: string) => void;
  onEdit?: (id: string) => void;
  /** Member id whose edit modal is prefetching (LOAD-008). */
  editOpeningId?: string | null;
  onChangeSituation?: (id: string, name: string, situation?: string, active?: boolean) => void;
  viewModeSelector?: React.ReactNode;
  viewMode: ViewMode;
  isViewModeLoaded?: boolean;
  onExport?: () => void;
  onExportCSV?: () => void;
  onAddMember?: () => void;
  canAddMember?: boolean;
}) {
  const readOnly = canEdit === false;
  const {
    members,
    pagination,
    loading,
    error,
    currentPage,
    loadMembers,
    setPage
  } = useMembers();
  const isInitialMount = useRef(true);
  const filtersKeyRef = useRef(JSON.stringify(filters));
  const sortingKeyRef = useRef(JSON.stringify(sorting));

  // Carregar membros quando filtros, ordenação ou página mudarem (pula o primeiro run: a página já carregou na inicialização)
  useEffect(() => {
    if (!sorting) return;
    if (isInitialMount.current) {
      isInitialMount.current = false;
      filtersKeyRef.current = JSON.stringify(filters);
      sortingKeyRef.current = JSON.stringify(sorting);
      return;
    }

    const filtersKey = JSON.stringify(filters);
    const sortingKey = JSON.stringify(sorting);
    const filtersOrSortingChanged =
      filtersKeyRef.current !== filtersKey || sortingKeyRef.current !== sortingKey;

    if (filtersOrSortingChanged) {
      filtersKeyRef.current = filtersKey;
      sortingKeyRef.current = sortingKey;
      if (onPageChange) {
        onPageChange(1);
      } else if (currentPage !== 1) {
        setPage(1);
      }
      loadMembers(filters, sorting, 1);
      return;
    }

    loadMembers(filters, sorting, currentPage);
  }, [filters, sorting, currentPage, loadMembers, setPage, onPageChange]);

  // Recarregar lista quando necessário
  useEffect(() => {
    const handleRefresh = () => {
      if (sorting) {
        loadMembers(filters, sorting, currentPage);
      }
    };

    // Adicionar listener para eventos de atualização
    window.addEventListener('memberUpdated', handleRefresh);
    
    return () => {
      window.removeEventListener('memberUpdated', handleRefresh);
    };
  }, [filters, sorting, currentPage, loadMembers]);

  // Notificar mudança no total
  useEffect(() => {
    if (pagination && onTotalChange) {
      onTotalChange(pagination.total);
    }
  }, [pagination, onTotalChange]);

  const handleView = (id: string, name: string) => {
    onView?.(id, name);
  };

  const handleEdit = (id: string) => {
    onEdit?.(id);
  };

  const handleChangeSituation = (id: string, name: string, situation?: string, active?: boolean) => {
    onChangeSituation?.(id, name, situation, active);
  };

  const handlePageChange = (newPage: number) => {
    if (onPageChange) {
      onPageChange(newPage);
    } else {
      setPage(newPage);
    }
  };

  const handleRefresh = () => {
    if (sorting) {
      loadMembers(filters, sorting, currentPage);
    }
  };

  if (loading || !isViewModeLoaded) {
    return <PageLoadingState label="Carregando membros…" />;
  }
  
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <p className="text-lg font-medium text-foreground mb-2">Erro ao carregar</p>
        <p className="text-sm text-muted mb-4">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-brand-900 transition-colors"
        >
          Tentar novamente
        </button>
      </div>
    );
  }
  
  const total = pagination?.total ?? 0;
  const page = pagination?.page ?? currentPage;
  const limit = pagination?.limit ?? 10;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = total === 0 ? 0 : Math.min(page * limit, total);

  if (!members.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
        <p className="text-lg font-medium text-foreground mb-2">Nenhum membro encontrado</p>
        <p className="text-sm text-muted text-center max-w-md">
          Não encontramos membros com os filtros aplicados. Tente ajustar os critérios de busca ou cadastre um novo membro.
        </p>
        {onAddMember && !readOnly && canAddMember && (
          <Button
            onClick={onAddMember}
            className="mt-4 inline-flex items-center justify-center gap-2 min-h-11"
          >
            <Plus size={18} className="shrink-0" />
            Adicionar Membro
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Seletor de modo de visualização e botão exportar */}
      <div className="flex flex-col gap-2 mb-2 sm:flex-row sm:items-center sm:justify-between min-w-0">
        {typeof pagination?.total === 'number' && (
          <div className="text-muted text-sm shrink-0">
            {total === 0 ? '0 membros encontrados' : `${from}–${to} de ${total}`}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center justify-center gap-1 min-h-9 px-3 py-1.5 rounded text-xs font-medium transition-colors bg-white text-brand-700 shadow-sm hover:bg-accent-50"
          >
            <RefreshCcw size={12} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center justify-center gap-1 min-h-9 px-3 py-1.5 rounded text-xs font-medium transition-colors bg-primary text-white hover:bg-brand-900"
          >
            <Download size={12} />
            <span className="hidden xs:inline sm:inline">Exportar PDF</span>
            <span className="sm:hidden">PDF</span>
          </button>
          {onExportCSV && (
            <button
              type="button"
              onClick={onExportCSV}
              disabled={readOnly}
              title={readOnly ? READER_TOOLTIP : undefined}
              className="inline-flex items-center justify-center gap-1 min-h-9 px-3 py-1.5 rounded text-xs font-medium transition-colors bg-primary text-white hover:bg-brand-900 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet size={12} />
              <span className="hidden sm:inline">Exportar CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>
          )}
          {viewModeSelector}
        </div>
      </div>

      {/* Lista de membros */}
      <ViewModeTransition mode={viewMode}>
        {viewMode === 'list' ? (
          <AnimateList className="flex flex-col">
            {members.map((member, index) => (
              <MemberCard
                key={member.id}
                member={member}
                canEdit={canEdit}
                listPosition={getStackedListPosition(index, members.length)}
                isEditOpening={editOpeningId === member.id}
                onView={() => handleView(member.id, member.name)}
                onEdit={() => handleEdit(member.id)}
                onChangeSituation={() => handleChangeSituation(member.id, member.name, member.situation, member.active)}
              />
            ))}
          </AnimateList>
        ) : (
          <AnimateList className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {members.map((member) => (
              <MemberCardGrid
                key={member.id}
                member={member}
                canEdit={canEdit}
                isEditOpening={editOpeningId === member.id}
                onView={() => handleView(member.id, member.name)}
                onEdit={() => handleEdit(member.id)}
                onChangeSituation={() => handleChangeSituation(member.id, member.name, member.situation, member.active)}
              />
            ))}
          </AnimateList>
        )}
      </ViewModeTransition>

      {/* Paginação */}
      {pagination && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={handlePageChange}
        />
      )}
    </div>
  );
} 