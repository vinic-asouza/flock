'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiService, formatApiError } from '@/services/api';
import { MemberReports, ReportFilters } from '@/types';
import { Loader, RefreshCw, Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import toast from 'react-hot-toast';

import { SummaryCards } from '@/components/reports/SummaryCards';
import { DemographicsCharts } from '@/components/reports/DemographicsCharts';
import { GroupsCharts } from '@/components/reports/GroupsCharts';
import { ChurchStructureCharts } from '@/components/reports/ChurchStructureCharts';
import { TimelineCharts } from '@/components/reports/TimelineCharts';
import { GeographySection } from '@/components/reports/GeographySection';
import { OccupationsTable } from '@/components/reports/OccupationsTable';
import { ActiveViewStickyBar, type ViewMode } from '@/components/reports/ActiveViewStickyBar';
import { ReportsSkeleton } from '@/components/reports/ReportsSkeleton';
import { formatDateTimeWithSeconds } from '@/utils';

export default function HomePage() {
  const { isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const [reportsData, setReportsData] = useState<MemberReports | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [selectedCongregationId, setSelectedCongregationId] = useState<string | undefined>();
  const [selectedCongregationName, setSelectedCongregationName] = useState<string | undefined>();
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const loadReportsRequestIdRef = useRef(0);

  const loadReports = async (view: ViewMode, congregationId?: string) => {
    const requestId = ++loadReportsRequestIdRef.current;
    setLastUpdated(formatDateTimeWithSeconds(new Date()));
    try {
      setLoading(true);
      setReportsError(null);

      const filters: ReportFilters = {};

      if (view === 'congregation' && congregationId) {
        filters.congregation_id = congregationId;
      }

      const data = await apiService.getMemberReports(filters);
      if (requestId !== loadReportsRequestIdRef.current) {
        return;
      }
      setReportsData(data);
      setLastUpdated(formatDateTimeWithSeconds(new Date()));
    } catch (err: unknown) {
      if (requestId !== loadReportsRequestIdRef.current) {
        return;
      }
      const errorWithStatus = err as Error & { status?: number };
      if (errorWithStatus.status === 401) {
        setReportsError(null);
        return;
      }

      const errorMessage = formatApiError(err);
      toast.error(errorMessage);
      setReportsError(errorMessage);
    } finally {
      if (requestId === loadReportsRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (!isAuthenticated) {
      setLoading(false);
      setReportsError(null);
      return;
    }

    // Escopo inválido transitório (ex.: troca no select) — não limpa o painel
    if (viewMode === 'congregation' && !selectedCongregationId) {
      return;
    }

    loadReports(viewMode, selectedCongregationId);
  }, [viewMode, selectedCongregationId, isAuthLoading, isAuthenticated]);

  const handleScopeChange = (
    view: ViewMode,
    congregationId?: string,
    congregationName?: string
  ) => {
    setViewMode(view);
    setSelectedCongregationId(congregationId);
    setSelectedCongregationName(congregationName);
  };

  const handleRefresh = () => {
    if (viewMode === 'congregation' && !selectedCongregationId) return;
    loadReports(viewMode, selectedCongregationId);
  };

  const handleExportPDF = async () => {
    if (viewMode === 'congregation' && !selectedCongregationId) {
      toast.error('Selecione uma igreja antes de exportar o relatório.');
      return;
    }

    try {
      setExporting(true);

      const congregationParam =
        viewMode === 'congregation' && selectedCongregationId ? selectedCongregationId : undefined;

      const blob = await apiService.exportDashboardPDF(congregationParam);

      let filename = 'relatorio-geral';
      if (viewMode === 'congregation' && selectedCongregationName) {
        filename = `relatorio-${selectedCongregationName.toLowerCase().replace(/\s+/g, '-')}`;
      }
      filename += `-${new Date().toISOString().split('T')[0]}.pdf`;

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('PDF exportado com sucesso!');
    } catch (err: unknown) {
      toast.error(formatApiError(err));
    } finally {
      setExporting(false);
    }
  };

  const showInitialSkeleton = loading && !reportsData && !reportsError;
  const showDashboardContent = Boolean(reportsData) || (loading && Boolean(reportsData));
  const exportBlocked = viewMode === 'congregation' && !selectedCongregationId;

  const stickyActions = (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={handleRefresh}
        disabled={loading || exportBlocked}
        className={`inline-flex h-8 min-h-8 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium touch-manipulation transition-colors ${
          loading || exportBlocked
            ? 'cursor-not-allowed bg-white/50 text-primary/40'
            : 'bg-white/70 text-primary hover:bg-white'
        }`}
      >
        <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
        <span className="hidden sm:inline">Atualizar</span>
      </button>

      <button
        type="button"
        onClick={handleExportPDF}
        disabled={exporting || loading || exportBlocked}
        title={exportBlocked ? 'Selecione uma igreja para exportar' : undefined}
        className={`inline-flex h-8 min-h-8 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium touch-manipulation transition-colors ${
          exporting || loading || exportBlocked
            ? 'cursor-not-allowed bg-primary/40 text-white'
            : 'bg-primary text-white hover:bg-primary/90'
        }`}
      >
        {exporting ? <Loader size={12} className="animate-spin" /> : <Download size={12} />}
        PDF
      </button>
    </div>
  );

  const pageHeader = (
    <div className="min-w-0 pt-12">
      <h1 className="text-xl font-semibold text-gray-900">Relatórios</h1>
      <p className="mt-1 break-words text-sm text-gray-500">
        Análise detalhada dos membros da igreja
        {lastUpdated && (
          <span className="block sm:ml-2 sm:inline">• Atualizado em {lastUpdated}</span>
        )}
      </p>
    </div>
  );

  if (showInitialSkeleton) {
    return (
      <>
        <ActiveViewStickyBar
          viewMode={viewMode}
          selectedCongregationId={selectedCongregationId}
          onScopeChange={handleScopeChange}
          actions={stickyActions}
        />
        {pageHeader}
        <ReportsSkeleton />
      </>
    );
  }

  return (
    <>
      <ActiveViewStickyBar
        viewMode={viewMode}
        selectedCongregationId={selectedCongregationId}
        onScopeChange={handleScopeChange}
        actions={stickyActions}
      />
      {pageHeader}

      {reportsError && !reportsData && (
        <div className="py-6">
          <div className="max-w-lg rounded-lg border border-red-200 bg-red-50 p-6">
            <h3 className="mb-2 text-lg font-medium text-red-800">Erro ao carregar relatórios</h3>
            <p className="mb-4 text-red-600">{reportsError}</p>
            <Button onClick={handleRefresh} variant="secondary">
              <RefreshCw size={16} className="mr-2" />
              Tentar novamente
            </Button>
          </div>
        </div>
      )}

      {!reportsError && !reportsData && !loading && (
        <div className="py-12 text-center">
          <p className="text-gray-600">Nenhum dado disponível</p>
        </div>
      )}

      {(showDashboardContent || reportsData) && (
        <div className="mt-4 space-y-6">
          {loading && reportsData ? (
            <ReportsSkeleton />
          ) : (
            reportsData && (
              <>
                <SummaryCards
                  data={reportsData.summary}
                  loading={loading}
                  filterInfo={reportsData.filters}
                  congregationName={selectedCongregationName}
                  integrationInProgress={reportsData.integration?.totals.inProgress ?? 0}
                  integrationUnavailable={reportsData.integrationMeta?.available === false}
                  integrationErrorMessage={reportsData.integrationMeta?.error}
                />

                <div className="border-t border-gray-200" />

                <TimelineCharts
                  data={reportsData.timeline}
                  loading={loading}
                  showCongregationColumn={viewMode === 'all'}
                  integrationTimeline={reportsData.integration?.timeline}
                  integrationUnavailable={reportsData.integrationMeta?.available === false}
                  integrationErrorMessage={reportsData.integrationMeta?.error}
                />

                <div className="border-t border-gray-200" />

                <DemographicsCharts
                  data={reportsData.demographics}
                  loading={loading}
                  viewMode={viewMode}
                  selectedCongregationId={selectedCongregationId}
                />

                <div className="border-t border-gray-200" />

                <GroupsCharts
                  loading={loading}
                  viewMode={viewMode}
                  selectedCongregationId={selectedCongregationId}
                  totalMembers={reportsData.summary.totalMembers}
                />

                {viewMode !== 'congregation' && (
                  <>
                    <div className="border-t border-gray-200" />

                    <ChurchStructureCharts
                      data={reportsData.churchStructure}
                      loading={loading}
                    />
                  </>
                )}

                <div className="border-t border-gray-200" />

                <GeographySection
                  cities={reportsData.demographics.cities}
                  states={reportsData.demographics.states}
                  loading={loading}
                  viewMode={viewMode}
                  selectedCongregationId={selectedCongregationId}
                />

                <div className="border-t border-gray-200" />

                <OccupationsTable
                  data={reportsData.topOccupations}
                  loading={loading}
                  viewMode={viewMode}
                  selectedCongregationId={selectedCongregationId}
                />
              </>
            )
          )}
        </div>
      )}
    </>
  );
}
