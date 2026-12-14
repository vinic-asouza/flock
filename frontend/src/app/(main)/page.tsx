'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiService, formatApiError } from '@/services/api';
import { MemberReports, ReportFilters } from '@/types';
import { RefreshCw, Download } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { PageHeader } from '@/components/ui/PageHeader';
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
import { formatDateForFilename, formatDateTimeWithSeconds, toReportFilenameSlug } from '@/utils';
import { saveViewingCongregationId } from '@/utils/viewingScope';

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
      setReportsData(null);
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
    saveViewingCongregationId(view === 'congregation' ? congregationId : null);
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
        filename = `relatorio-${toReportFilenameSlug(selectedCongregationName)}`;
      }
      filename += `-${formatDateForFilename()}.pdf`;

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
        className={`inline-flex h-8 min-h-8 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium touch-manipulation transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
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
        className={`inline-flex h-8 min-h-8 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium touch-manipulation transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
          exporting || loading || exportBlocked
            ? 'cursor-not-allowed bg-primary/40 text-white'
            : 'bg-primary text-white hover:bg-brand-900'
        }`}
      >
        {exporting ? <Spinner size={12} /> : <Download size={12} />}
        PDF
      </button>
    </div>
  );

  const pageHeader = (
    <PageHeader
      title="Relatórios"
      subtitle={
        <>
          Análise detalhada dos membros da igreja
          {lastUpdated ? (
            <span className="block sm:ml-2 sm:inline">• Atualizado em {lastUpdated}</span>
          ) : null}
        </>
      }
    />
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
        <div className="max-w-lg space-y-4 py-6">
          <Alert variant="error" title="Erro ao carregar relatórios" message={reportsError} />
          <Button onClick={handleRefresh} variant="secondary">
            <RefreshCw size={16} className="mr-2" />
            Tentar novamente
          </Button>
        </div>
      )}

      {reportsError && reportsData && (
        <div className="mt-4 max-w-2xl space-y-3">
          <Alert variant="error" title="Erro ao carregar relatórios" message={reportsError} />
          <Button onClick={handleRefresh} variant="secondary" size="sm">
            <RefreshCw size={14} className="mr-2" />
            Tentar novamente
          </Button>
        </div>
      )}

      {!reportsError && !reportsData && !loading && (
        <div className="py-12 text-center">
          <p className="text-gray-600">Nenhum dado disponível</p>
        </div>
      )}

      {(showDashboardContent || reportsData) && (
        <div className="mt-6 space-y-6">
          {loading && reportsData ? (
            <ReportsSkeleton />
          ) : (
            reportsData && (
              <>
                <SummaryCards
                  data={reportsData.summary}
                  loading={loading}
                  integrationInProgress={reportsData.integration?.totals.inProgress ?? 0}
                  integrationUnavailable={reportsData.integrationMeta?.available === false}
                  integrationErrorMessage={reportsData.integrationMeta?.error}
                />

                <div className="border-t border-primary/10" />

                <TimelineCharts
                  data={reportsData.timeline}
                  loading={loading}
                  showCongregationColumn={viewMode === 'all'}
                  integrationTimeline={reportsData.integration?.timeline}
                  integrationUnavailable={reportsData.integrationMeta?.available === false}
                  integrationErrorMessage={reportsData.integrationMeta?.error}
                />

                <div className="border-t border-primary/10" />

                <DemographicsCharts
                  data={reportsData.demographics}
                  loading={loading}
                  viewMode={viewMode}
                  selectedCongregationId={selectedCongregationId}
                />

                {viewMode !== 'congregation' && (
                  <>
                    <div className="border-t border-primary/10" />

                    <ChurchStructureCharts
                      data={reportsData.churchStructure}
                      loading={loading}
                    />
                  </>
                )}

                <div className="border-t border-primary/10" />

                <GroupsCharts
                  loading={loading}
                  viewMode={viewMode}
                  selectedCongregationId={selectedCongregationId}
                  totalMembers={reportsData.summary.activeMembers}
                />

                <div className="border-t border-primary/10" />

                <GeographySection
                  cities={reportsData.demographics.cities}
                  states={reportsData.demographics.states}
                  loading={loading}
                  viewMode={viewMode}
                  selectedCongregationId={selectedCongregationId}
                />

                <div className="border-t border-primary/10" />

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
