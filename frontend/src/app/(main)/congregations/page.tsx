'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Plus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNavigationFeedback } from '@/context/NavigationFeedbackContext';
import { CongregationList } from '@/components/congregations/CongregationList';
import { CreateCongregationModal } from '@/components/congregations/CreateCongregationModal';
import {
  EditCongregationModal,
  type EditCongregationData,
} from '@/components/congregations/EditCongregationModal';
import { DeleteCongregationModal } from '@/components/congregations/DeleteCongregationModal';
import { MemberSearchInput } from '@/components/members/MemberSearchInput';
import { ViewModeSelector } from '@/components/members/ViewModeSelector';
import { useViewMode } from '@/hooks/useViewMode';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
import { apiService } from '@/services/api';
import toast from 'react-hot-toast';
import { formatDateForFilename } from '@/utils';
import { CongregationsSkeleton } from '@/components/congregations/CongregationsSkeleton';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';
const CREATE_DISABLED_TOOLTIP =
  'Apenas administradores podem criar congregações.';

function CongregationsPageContent() {
  const { canEdit, canCreateCongregations } = useAuth();
  const router = useRouter();
  const { navigate } = useNavigationFeedback();
  const searchParams = useSearchParams();
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [exporting, setExporting] = useState(false);
  const { viewMode, setViewMode, isLoaded: isViewModeLoaded } = useViewMode('list', {
    storageKey: 'flock_congregation_view_mode',
  });

  // Estados dos modais
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const editPrefetch = usePrefetchOpen<EditCongregationData>();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [selectedCongregationId, setSelectedCongregationId] = useState<string>('');
  const [selectedCongregationName, setSelectedCongregationName] = useState<string>('');
  const [selectedCongregationMembersCount, setSelectedCongregationMembersCount] = useState<number>(0);
  const [selectedCongregationIsPrimary, setSelectedCongregationIsPrimary] = useState<boolean>(false);

  // Sincronizar busca com a URL (preservar ao voltar do detalhe)
  useEffect(() => {
    const fromUrl = searchParams.get('search') || '';
    setSearch((prev) => (prev === fromUrl ? prev : fromUrl));
  }, [searchParams]);

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearch(value);
      const params = new URLSearchParams(searchParams.toString());
      const trimmed = value.trim();
      if (trimmed) {
        params.set('search', trimmed);
      } else {
        params.delete('search');
      }
      const qs = params.toString();
      router.replace(qs ? `/congregations?${qs}` : '/congregations', { scroll: false });
    },
    [router, searchParams]
  );

  const handleViewCongregation = (id: string) => {
    const trimmed = search.trim();
    if (typeof window !== 'undefined') {
      if (trimmed) {
        sessionStorage.setItem('flock_congregation_search', trimmed);
      } else {
        sessionStorage.removeItem('flock_congregation_search');
      }
    }
    navigate(`/congregations/${id}`);
  };

  const handleCreateSuccess = () => {
    setRefreshTrigger(prev => prev + 1);
    setCreateModalOpen(false);
  };

  const handleEditCongregation = (id: string) => {
    setSelectedCongregationId(id);
    void editPrefetch.openWith(
      () => apiService.getCongregation(id) as Promise<EditCongregationData>,
      id,
    );
  };

  const handleDeleteCongregation = (id: string, name: string, activeMembersCount: number = 0, isPrimary: boolean = false) => {
    setSelectedCongregationId(id);
    setSelectedCongregationName(name);
    setSelectedCongregationMembersCount(activeMembersCount);
    setSelectedCongregationIsPrimary(isPrimary);
    setDeleteModalOpen(true);
  };

  const handleEditSuccess = () => {
    setRefreshTrigger(prev => prev + 1);
    editPrefetch.close();
  };

  const handleDeleteSuccess = () => {
    setRefreshTrigger(prev => prev + 1);
    setDeleteModalOpen(false);
  };

  const handleExport = useCallback(async () => {
    try {
      setExporting(true);
      const filters = search.trim() ? { search: search.trim() } : {};
      const blob = await apiService.exportCongregationsList(filters);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `congregacoes-${formatDateForFilename()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('PDF exportado com sucesso!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao exportar PDF. Tente novamente.';
      toast.error(msg);
    } finally {
      setExporting(false);
    }
  }, [search]);

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <PageHeader
        title="Congregações"
        subtitle="Organize as congregações e acompanhe suas informações."
        actions={
          <Button
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 min-h-11"
            disabled={canCreateCongregations === false}
            title={
              canCreateCongregations === false
                ? canEdit === false
                  ? READER_TOOLTIP
                  : CREATE_DISABLED_TOOLTIP
                : undefined
            }
          >
            <Plus size={18} className="shrink-0" />
            <span className="hidden sm:inline">Adicionar Congregação</span>
            <span className="sm:hidden">Adicionar</span>
          </Button>
        }
      />

      <div className="w-full min-w-0">
        <MemberSearchInput
          value={search}
          onChange={handleSearchChange}
          isLoading={false}
          placeholder="Busque por nome da congregação"
        />
      </div>

      <CongregationList
        search={search}
        canEdit={canEdit}
        onView={handleViewCongregation}
        onEdit={handleEditCongregation}
        editOpeningId={editPrefetch.openingKey}
        onDelete={handleDeleteCongregation}
        onExport={handleExport}
        exporting={exporting}
        refreshTrigger={refreshTrigger}
        viewMode={isViewModeLoaded ? viewMode : 'card'}
        viewModeSelector={<ViewModeSelector mode={viewMode} onModeChange={setViewMode} />}
      />

      {canCreateCongregations && (
        <CreateCongregationModal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          onSuccess={handleCreateSuccess}
        />
      )}

      <EditCongregationModal
        isOpen={editPrefetch.isOpen}
        onClose={editPrefetch.close}
        congregation={editPrefetch.data}
        onSuccess={handleEditSuccess}
      />

      <DeleteCongregationModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        congregationId={selectedCongregationId}
        congregationName={selectedCongregationName}
        activeMembersCount={selectedCongregationMembersCount}
        isPrimary={selectedCongregationIsPrimary}
        onSuccess={handleDeleteSuccess}
      />
    </div>
  );
}

export default function CongregationsPage() {
  return (
    <Suspense fallback={<CongregationsSkeleton />}>
      <CongregationsPageContent />
    </Suspense>
  );
}
