'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { FileText, LinkIcon, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDateForFilename } from '@/utils';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAuth } from '@/context/AuthContext';
import { useNavigationFeedback } from '@/context/NavigationFeedbackContext';
import { IntegrationList } from '@/components/integration/IntegrationList';
import { CreateIntegrationModal } from '@/components/integration/CreateIntegrationModal';
import { EditIntegrationModal } from '@/components/integration/EditIntegrationModal';
import { DeleteIntegrationModal } from '@/components/integration/DeleteIntegrationModal';
import { ConvertIntegrationModal } from '@/components/integration/ConvertIntegrationModal';
import { IntegrationProvider, useIntegration } from '@/context/IntegrationContext';
import { IntegrationFilters, IntegrationMember } from '@/types';
import { MemberSearchInput } from '@/components/members/MemberSearchInput';
import { IntegrationFiltersBar } from '@/components/integration/IntegrationFiltersBar';
import { IntegrationActiveFiltersChips } from '@/components/integration/IntegrationActiveFiltersChips';
import { ListPageSkeleton } from '@/components/ui/ListPageSkeleton';
import { ExportIntegrationModal } from '@/components/integration/ExportIntegrationModal';
import {
  IntegrationLinksModal,
  prefetchIntegrationLinksData,
  type IntegrationLinksInitialData,
} from '@/components/integration/IntegrationLinksModal';
import { ActiveViewStickyBar, type ViewMode as ScopeViewMode } from '@/components/reports/ActiveViewStickyBar';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { Spinner } from '@/components/ui/Spinner';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
import apiService, { formatApiError } from '@/services/api';
import { formatMemberName } from '@/utils/formatMemberName';
import { saveViewingCongregationId } from '@/utils/viewingScope';

const initialFilters: IntegrationFilters = {
  search: '',
  status: 'todos',
  expectedCongregationId: '',
  mentorId: '',
  sort_by: 'created_at',
  sort_order: 'desc'
};

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

function IntegrationPageContent() {
  const { canEdit, currentRole } = useAuth();
  const canHardDelete = currentRole === 'admin' || currentRole === 'owner';
  const { navigate } = useNavigationFeedback();
  const {
    loading,
    loadIntegrationMembers,
    addIntegrationMemberOptimistic,
    updateIntegrationMemberOptimistic,
    removeIntegrationMemberOptimistic
  } = useIntegration();

  const [filters, setFilters] = useState<IntegrationFilters>(initialFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [isInitializing, setIsInitializing] = useState(true);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [hardDeleteModalOpen, setHardDeleteModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<IntegrationMember | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [discardError, setDiscardError] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportingList, setExportingList] = useState(false);
  const [preRegistrationLoading, setPreRegistrationLoading] = useState(false);
  const integrationLinksPrefetch = usePrefetchOpen<IntegrationLinksInitialData>();

  useEffect(() => {
    const initialize = async () => {
      await loadIntegrationMembers(filters, 1);
      setIsInitializing(false);
    };
    initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasLoadedOnce = useRef(false);
  useEffect(() => {
    if (!isInitializing) {
      if (!hasLoadedOnce.current) {
        hasLoadedOnce.current = true;
        return;
      }
      loadIntegrationMembers(filters, currentPage);
    }
  }, [filters, currentPage, loadIntegrationMembers, isInitializing]);

  const handleSearchChange = (value: string) => {
    setFilters(prev => ({ ...prev, search: value }));
    setCurrentPage(1);
  };

  const handleFilterChange = (changes: Partial<IntegrationFilters>) => {
    setFilters(prev => ({
      ...prev,
      ...changes
    }));
    setCurrentPage(1);
  };

  const handleRemoveFilter = (key: keyof IntegrationFilters) => {
    setFilters(prev => ({
      ...prev,
      [key]: initialFilters[key]
    }));
    setCurrentPage(1);
  };

  const handleClearAllFilters = () => {
    setFilters((prev) => ({
      ...initialFilters,
      expectedCongregationId: prev.expectedCongregationId,
    }));
    setCurrentPage(1);
  };

  const handleScopeChange = (view: ScopeViewMode, congregationId?: string) => {
    const nextCongregationId = view === 'congregation' && congregationId ? congregationId : '';
    saveViewingCongregationId(nextCongregationId || null);
    handleFilterChange({
      expectedCongregationId: nextCongregationId,
    });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleCreateSuccess = (member: IntegrationMember) => {
    addIntegrationMemberOptimistic(member);
    setCreateModalOpen(false);
  };

  const handleEditSuccess = (member: IntegrationMember) => {
    updateIntegrationMemberOptimistic(member.id, member);
    setEditModalOpen(false);
    setSelectedMember(null);
  };

  const handleDiscardConfirm = async () => {
    if (!selectedMember) return;
    try {
      setDiscarding(true);
      setDiscardError(null);
      // update exige name; status-only com name é suficiente
      const updated = await apiService.updateIntegrationMember(selectedMember.id, {
        name: selectedMember.name,
        status: 'descartado',
      });
      updateIntegrationMemberOptimistic(updated.id, updated);
      setDiscardModalOpen(false);
      setSelectedMember(null);
      toast.success('Integrante descartado');
      void loadIntegrationMembers(filters, currentPage);
    } catch (err) {
      setDiscardError(formatApiError(err));
    } finally {
      setDiscarding(false);
    }
  };

  const handleHardDeleteSuccess = () => {
    if (selectedMember) {
      removeIntegrationMemberOptimistic(selectedMember.id);
    }
    setHardDeleteModalOpen(false);
    setSelectedMember(null);
    void loadIntegrationMembers(filters, currentPage);
  };

  const handleConvertSuccess = (result: { member: unknown; integrationMember: IntegrationMember }) => {
    updateIntegrationMemberOptimistic(result.integrationMember.id, result.integrationMember);
    setConvertModalOpen(false);
    setSelectedMember(null);
  };

  const handleDownloadPreRegistrationForm = useCallback(async () => {
    try {
      setPreRegistrationLoading(true);
      const { blob, filename } = await apiService.exportIntegrationRegistrationFormPDF();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Ficha de pré-cadastro baixada com sucesso!');
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Erro ao baixar ficha de pré-cadastro.';
      toast.error(errorMessage);
    } finally {
      setPreRegistrationLoading(false);
    }
  }, []);

  const handleExportIntegrationList = async (selectedFields: string[]) => {
    try {
      setExportingList(true);
      const blob = await apiService.exportIntegrationList(filters, selectedFields);

      // Verificar se a resposta é um JSON de erro disfarçado de blob
      if (blob.type === 'application/json') {
        const text = await blob.text();
        let errorMsg = 'Erro ao gerar PDF. Tente novamente.';
        try {
          const json = JSON.parse(text) as { error?: string; details?: string };
          const detail = Array.isArray(json.details) ? (json.details as string[]).join('; ') : json.details;
          errorMsg = detail ? `${json.error}: ${detail}` : (json.error || errorMsg);
        } catch {
          // parse falhou — manter mensagem genérica
        }
        throw new Error(errorMsg);
      }

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `lista-integrantes-${formatDateForFilename()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao exportar lista. Tente novamente.';
      throw new Error(errorMessage);
    } finally {
      setExportingList(false);
    }
  };

  const isPageReady = !isInitializing;
  if (!isPageReady) {
    return <ListPageSkeleton />;
  }

  const scopeViewMode: ScopeViewMode = filters.expectedCongregationId ? 'congregation' : 'all';

  return (
    <>
      <ActiveViewStickyBar
        viewMode={scopeViewMode}
        selectedCongregationId={filters.expectedCongregationId || undefined}
        onScopeChange={handleScopeChange}
        hideWhenSingleCongregation
      />
      <div className="flex flex-col gap-6">
      <PageHeader
        title="Integração"
        subtitle="Gerencie integrantes em processo de integração e converta-os em membros."
        actions={
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Button
              variant="secondary"
              onClick={handleDownloadPreRegistrationForm}
              className="inline-flex items-center justify-center gap-2 min-h-11"
              isLoading={preRegistrationLoading}
              title="Baixar ficha em branco para impressão e preenchimento manual"
            >
              <FileText size={18} className="shrink-0" />
              <span className="hidden sm:inline">Ficha de pré-cadastro</span>
              <span className="sm:hidden">Ficha</span>
            </Button>
            <Button
              onClick={() => {
                void integrationLinksPrefetch.openWith(prefetchIntegrationLinksData);
              }}
              variant="secondary"
              className="inline-flex items-center justify-center gap-2 min-h-11"
              disabled={integrationLinksPrefetch.opening}
              aria-busy={integrationLinksPrefetch.opening}
              title={canEdit === false ? 'Visualizar e copiar links de autocadastro' : undefined}
            >
              {integrationLinksPrefetch.opening ? (
                <Spinner size="sm" className="shrink-0" />
              ) : (
                <LinkIcon size={18} className="shrink-0" />
              )}
              <span className="hidden sm:inline">Links de Autocadastro</span>
              <span className="sm:hidden">Links</span>
            </Button>
            <Button
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 min-h-11"
              disabled={canEdit === false}
              title={canEdit === false ? READER_TOOLTIP : undefined}
            >
              <Plus size={18} className="shrink-0" />
              <span className="hidden sm:inline">Novo integrante</span>
              <span className="sm:hidden">Novo</span>
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 w-full min-w-0 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="w-full min-w-0 sm:min-w-[200px] sm:flex-1 flex flex-col gap-1">
          <label htmlFor="integration-search" className="block text-xs font-medium text-muted">
            Busca
          </label>
          <MemberSearchInput
            id="integration-search"
            value={filters.search}
            onChange={handleSearchChange}
            isLoading={loading}
          />
        </div>
        <div className="w-full min-w-0 sm:w-auto sm:flex-shrink-0">
          <IntegrationFiltersBar
            filters={filters}
            onChange={handleFilterChange}
          />
        </div>
      </div>

      <IntegrationActiveFiltersChips
        filters={filters}
        onRemoveFilter={handleRemoveFilter}
        onClearAll={handleClearAllFilters}
      />

      <IntegrationList
        canEdit={canEdit}
        canHardDelete={canHardDelete}
        onEdit={(member) => {
          setSelectedMember(member);
          setEditModalOpen(true);
        }}
        onConvert={(member) => {
          setSelectedMember(member);
          setConvertModalOpen(true);
        }}
        onDiscard={(member) => {
          setSelectedMember(member);
          setDiscardError(null);
          setDiscardModalOpen(true);
        }}
        onHardDelete={(member) => {
          setSelectedMember(member);
          setHardDeleteModalOpen(true);
        }}
        onView={(member) => {
          navigate(`/integration/${member.id}`);
        }}
        onPageChange={handlePageChange}
        onExport={() => setExportModalOpen(true)}
        onRetry={() => loadIntegrationMembers(filters, currentPage)}
        onCreate={() => setCreateModalOpen(true)}
        isExporting={exportingList}
        filters={filters}
        currentPage={currentPage}
      />

      <CreateIntegrationModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      <EditIntegrationModal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setSelectedMember(null);
        }}
        member={selectedMember ?? undefined}
        onSuccess={handleEditSuccess}
      />

      <ConfirmDeleteModal
        isOpen={discardModalOpen}
        onClose={() => {
          if (!discarding) {
            setDiscardModalOpen(false);
            setDiscardError(null);
            setSelectedMember(null);
          }
        }}
        onConfirm={handleDiscardConfirm}
        title="Descartar integrante"
        message={
          selectedMember
            ? `Tem certeza de que deseja descartar ${formatMemberName(selectedMember.name)}? O registro permanece na lista com status Descartado e o status pode ser alterado depois.`
            : 'Tem certeza de que deseja descartar este integrante? O registro permanece na lista e o status pode ser alterado depois.'
        }
        confirmLabel="Descartar"
        isLoading={discarding}
        error={discardError}
        variant="danger"
        size="md"
      />

      <DeleteIntegrationModal
        isOpen={hardDeleteModalOpen}
        onClose={() => {
          setHardDeleteModalOpen(false);
          setSelectedMember(null);
        }}
        memberId={selectedMember?.id}
        memberName={selectedMember?.name}
        onSuccess={handleHardDeleteSuccess}
        permanentDelete
      />

      <ConvertIntegrationModal
        isOpen={convertModalOpen}
        onClose={() => {
          setConvertModalOpen(false);
          setSelectedMember(null);
        }}
        integrationMember={selectedMember ?? undefined}
        onSuccess={handleConvertSuccess}
      />

      <ExportIntegrationModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExport={handleExportIntegrationList}
      />

      <IntegrationLinksModal
        isOpen={integrationLinksPrefetch.isOpen}
        onClose={integrationLinksPrefetch.close}
        initialData={integrationLinksPrefetch.data}
        canEdit={canEdit}
      />
      </div>
    </>
  );
}

export default function IntegrationPage() {
  return (
    <IntegrationProvider>
      <IntegrationPageContent />
    </IntegrationProvider>
  );
}

