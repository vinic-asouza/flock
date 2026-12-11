'use client';

import { IntegrationMember, IntegrationFilters } from '@/types';
import { IntegrationCard } from './IntegrationCard';
import { Pagination } from '@/components/common/Pagination';
import { useIntegration } from '@/context/IntegrationContext';
import { Download, RefreshCcw } from 'lucide-react';
import { getStackedListPosition } from '@/lib/stackedListPosition';
import { Spinner } from '@/components/ui/Spinner';

interface IntegrationListProps {
  canEdit?: boolean;
  canHardDelete?: boolean;
  onEdit: (member: IntegrationMember) => void;
  onConvert: (member: IntegrationMember) => void;
  /** Soft discard (status → descartado). Preferido sobre onDelete. */
  onDiscard?: (member: IntegrationMember) => void;
  /** @deprecated Use onDiscard. Mantido para compatibilidade. */
  onDelete?: (member: IntegrationMember) => void;
  onHardDelete?: (member: IntegrationMember) => void;
  onView: (member: IntegrationMember) => void;
  onPageChange: (page: number) => void;
  onExport: () => void;
  onRetry?: () => void;
  onCreate?: () => void;
  isExporting?: boolean;
  filters?: IntegrationFilters;
  currentPage?: number;
}

function hasActiveListFilters(filters?: IntegrationFilters): boolean {
  if (!filters) return false;
  return Boolean(
    filters.search?.trim() ||
      (filters.status && filters.status !== 'todos') ||
      filters.expectedCongregationId?.trim() ||
      filters.mentorId?.trim()
  );
}

export function IntegrationList({
  canEdit = true,
  canHardDelete = false,
  onEdit,
  onConvert,
  onDiscard,
  onDelete,
  onHardDelete,
  onView,
  onPageChange,
  onExport,
  onRetry,
  onCreate,
  isExporting = false,
  filters,
  currentPage
}: IntegrationListProps) {
  const discardHandler = onDiscard ?? onDelete;
  const { integrationMembers, pagination, loading, error, loadIntegrationMembers } = useIntegration();

  const handleRefresh = () => {
    if (filters && currentPage) {
      loadIntegrationMembers(filters, currentPage);
    }
  };

  const filtersActive = hasActiveListFilters(filters);
  const totalFound = pagination?.total;
  const foundLabel =
    typeof totalFound === 'number'
      ? totalFound === 1
        ? '1 integrante encontrado'
        : `${totalFound} integrantes encontrados`
      : null;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Spinner className="mx-auto mb-4" />
        <p className="text-lg font-medium text-foreground mb-2">Carregando integrantes...</p>
        <p className="text-sm text-muted">Buscando informações</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <p className="text-lg font-medium text-foreground mb-2">Erro ao carregar</p>
        <p className="text-sm text-muted mb-4">{error}</p>
        <button
          type="button"
          onClick={() => onRetry ? onRetry() : window.location.reload()}
          className="inline-flex items-center justify-center min-h-11 px-4 py-2 bg-primary text-white rounded-lg hover:bg-brand-900 transition-colors"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!integrationMembers.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        </div>
        {filtersActive ? (
          <>
            <p className="text-lg font-medium text-foreground mb-2">Nenhum integrante encontrado</p>
            <p className="text-sm text-muted text-center max-w-md">
              Não encontramos integrantes com os filtros aplicados. Ajuste os critérios de busca para visualizar outros resultados.
            </p>
          </>
        ) : (
          <>
            <p className="text-lg font-medium text-foreground mb-2">Nenhum integrante cadastrado</p>
            <p className="text-sm text-muted text-center max-w-md mb-4">
              Comece cadastrando o primeiro integrante ou compartilhe um link público de integração.
            </p>
            {canEdit && onCreate ? (
              <button
                type="button"
                onClick={onCreate}
                className="inline-flex items-center justify-center min-h-11 px-4 py-2 bg-primary text-white rounded-lg hover:bg-brand-900 transition-colors"
              >
                Cadastrar integrante
              </button>
            ) : null}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="flex flex-col gap-2 mb-2 sm:flex-row sm:items-center sm:justify-between min-w-0">
        {foundLabel && (
          <div className="text-muted text-sm shrink-0">{foundLabel}</div>
        )}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1 min-h-9 px-3 py-1.5 rounded text-xs font-medium transition-colors bg-white text-brand-700 shadow-sm hover:bg-accent-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCcw size={12} className={loading ? 'animate-spin' : ''} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={onExport}
            disabled={isExporting}
            className="inline-flex items-center justify-center gap-1 min-h-9 px-3 py-1.5 rounded text-xs font-medium transition-colors bg-primary text-white hover:bg-brand-900 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isExporting ? (
              <>
                <span className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Exportando...
              </>
            ) : (
              <>
                <Download size={12} />
                <span className="hidden xs:inline sm:inline">Exportar PDF</span>
                <span className="sm:hidden">PDF</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col">
        {integrationMembers.map((member, index) => (
          <IntegrationCard
            key={member.id}
            member={member}
            canEdit={canEdit}
            canHardDelete={canHardDelete}
            listPosition={getStackedListPosition(index, integrationMembers.length)}
            onEdit={() => onEdit(member)}
            onConvert={() => onConvert(member)}
            onDiscard={discardHandler ? () => discardHandler(member) : undefined}
            onHardDelete={onHardDelete ? () => onHardDelete(member) : undefined}
            onView={() => onView(member)}
          />
        ))}
      </div>

      {pagination && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}

