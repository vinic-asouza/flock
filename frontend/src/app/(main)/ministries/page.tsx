'use client';

import { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/context/AuthContext';
import { GroupForm } from '@/components/groups/GroupForm';
import { GroupList } from '@/components/groups/GroupList';
import { GroupFiltersBar } from '@/components/groups/GroupFiltersBar';
import { GroupActiveFiltersChips } from '@/components/groups/GroupActiveFiltersChips';
import { GroupSummaryBar } from '@/components/groups/GroupSummaryBar';
import { MemberSearchInput } from '@/components/members/MemberSearchInput';
import { ViewModeSelector } from '@/components/members/ViewModeSelector';
import { Group, GroupPayload, GroupFilters, GroupSorting } from '@/types';
import apiService, { formatApiError } from '@/services/api';
import { useViewMode } from '@/hooks/useViewMode';
import { Plus, Loader2, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { ActiveViewStickyBar, type ViewMode as ScopeViewMode } from '@/components/reports/ActiveViewStickyBar';
import toast from 'react-hot-toast';
import { formatDateForFilename } from '@/utils';
import { saveViewingCongregationId } from '@/utils/viewingScope';

type GroupFormData = {
  name: string;
  description?: string;
  congregation_id: string;
  responsible_id?: string | null;
  status: boolean;
};

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';
const MINISTRIES_LIST_QS_KEY = 'flock_ministries_list_qs';

const initialFilters: GroupFilters = {
  search: '',
  congregationId: '',
  status: 'all',
};

const initialSorting: GroupSorting = {
  sort_by: 'name',
  sort_order: 'asc',
};

function buildMinistriesListQueryString(
  filters: GroupFilters,
  sorting: GroupSorting,
  current?: URLSearchParams | null
): string {
  const params = new URLSearchParams(current?.toString() || '');
  if (filters.search.trim()) params.set('search', filters.search.trim());
  else params.delete('search');

  if (filters.status && filters.status !== 'all') params.set('status', filters.status);
  else params.delete('status');

  if (filters.congregationId) params.set('congregation_id', filters.congregationId);
  else params.delete('congregation_id');

  if (
    sorting.sort_by !== initialSorting.sort_by ||
    sorting.sort_order !== initialSorting.sort_order
  ) {
    params.set('sort_by', sorting.sort_by);
    params.set('sort_order', sorting.sort_order);
  } else {
    params.delete('sort_by');
    params.delete('sort_order');
  }

  params.delete('create');
  return params.toString();
}

function MinistriesPageContent() {
  const { canEdit } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;

  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<GroupFilters>(initialFilters);
  const [sorting, setSorting] = useState<GroupSorting>(initialSorting);
  const [filtersHydrated, setFiltersHydrated] = useState(false);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExportingGroups, setIsExportingGroups] = useState(false);
  const { viewMode, setViewMode, isLoaded: isViewModeLoaded } = useViewMode('list', {
    storageKey: 'flock_ministry_view_mode',
  });

  useEffect(() => {
    const statusFromUrl = searchParams.get('status');
    const searchFromUrl = searchParams.get('search') || '';
    const congregationIdFromUrl = searchParams.get('congregation_id') || '';
    const sortBy = searchParams.get('sort_by');
    const sortOrder = searchParams.get('sort_order');

    setFilters({
      search: searchFromUrl,
      congregationId: congregationIdFromUrl,
      status:
        statusFromUrl === 'active' || statusFromUrl === 'inactive' || statusFromUrl === 'all'
          ? statusFromUrl
          : 'all',
    });

    const allowedSort = ['name', 'created_at', 'updated_at', 'status'] as const;
    setSorting({
      sort_by: allowedSort.includes(sortBy as (typeof allowedSort)[number])
        ? (sortBy as GroupSorting['sort_by'])
        : 'name',
      sort_order: sortOrder === 'desc' ? 'desc' : 'asc',
    });

    if (searchParams.get('create') === '1' && canEdit !== false) {
      setCreateModalOpen(true);
    }

    setFiltersHydrated(true);
    // Hidrata só na montagem / mudança de URL externa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncListUrl = useCallback((nextFilters: GroupFilters, nextSorting: GroupSorting) => {
    const qs = buildMinistriesListQueryString(nextFilters, nextSorting, searchParamsRef.current);
    try {
      if (qs) sessionStorage.setItem(MINISTRIES_LIST_QS_KEY, qs);
      else sessionStorage.removeItem(MINISTRIES_LIST_QS_KEY);
    } catch {
      // sessionStorage pode falhar em modo privado
    }
    const href = qs ? `/ministries?${qs}` : '/ministries';
    router.replace(href, { scroll: false });
  }, [router]);

  const loadGroups = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.listGroups({
        congregation_id: filters.congregationId || undefined,
        status: filters.status,
        search: filters.search.trim() || undefined,
        sort_by: sorting.sort_by,
        sort_order: sorting.sort_order,
      });
      setGroups(data);
    } catch (err: unknown) {
      const errorMessage = formatApiError(err) || 'Erro ao carregar ministérios';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [filters.congregationId, filters.status, filters.search, sorting.sort_by, sorting.sort_order]);

  useEffect(() => {
    if (!filtersHydrated) return;
    loadGroups();
  }, [loadGroups, filtersHydrated]);

  const handleFilterChange = useCallback((changes: Partial<GroupFilters>) => {
    setFilters((prev) => {
      const next = { ...prev, ...changes };
      syncListUrl(next, sorting);
      return next;
    });
  }, [sorting, syncListUrl]);

  const handleSortingChange = useCallback((newSorting: GroupSorting) => {
    setSorting(newSorting);
    syncListUrl(filters, newSorting);
  }, [filters, syncListUrl]);

  const handleRemoveFilter = useCallback((key: keyof GroupFilters) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: initialFilters[key] };
      syncListUrl(next, sorting);
      return next;
    });
  }, [sorting, syncListUrl]);

  const handleRemoveSorting = useCallback(() => {
    setSorting(initialSorting);
    syncListUrl(filters, initialSorting);
  }, [filters, syncListUrl]);

  const handleClearAllFilters = useCallback(() => {
    const nextFilters = { ...initialFilters };
    setFilters(nextFilters);
    setSorting(initialSorting);
    syncListUrl(nextFilters, initialSorting);
  }, [syncListUrl]);

  const handleScopeChange = useCallback((view: ScopeViewMode, congregationId?: string) => {
    const nextCongregationId = view === 'congregation' && congregationId ? congregationId : '';
    saveViewingCongregationId(nextCongregationId || null);
    handleFilterChange({
      congregationId: nextCongregationId,
    });
  }, [handleFilterChange]);

  const handleSearchChange = useCallback((value: string) => {
    setFilters((prev) => {
      const next = { ...prev, search: value };
      syncListUrl(next, sorting);
      return next;
    });
  }, [sorting, syncListUrl]);

  const handleCreateGroup = async (data: GroupFormData) => {
    try {
      setIsSubmitting(true);
      await apiService.createGroup(data as GroupPayload);
      toast.success('Ministério criado com sucesso!');
      setCreateModalOpen(false);
      await loadGroups();
    } catch (err: unknown) {
      const errorMessage = formatApiError(err) || 'Erro ao criar ministério';
      toast.error(errorMessage);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewGroup = useCallback((id: string) => {
    const qs = buildMinistriesListQueryString(filters, sorting);
    try {
      if (qs) sessionStorage.setItem(MINISTRIES_LIST_QS_KEY, qs);
      else sessionStorage.removeItem(MINISTRIES_LIST_QS_KEY);
    } catch {
      // ignore
    }
    router.push(`/ministries/${id}`);
  }, [filters, sorting, router]);

  const handleEditGroupOpen = useCallback((id: string) => {
    const group = groups.find((item) => item.id === id) ?? null;
    setSelectedGroup(group);
    setEditModalOpen(Boolean(group));
  }, [groups]);

  const handleDeleteGroupOpen = useCallback((group: Group) => {
    setSelectedGroup(group);
    setDeleteModalOpen(true);
  }, []);

  const handleEditGroup = async (data: GroupFormData) => {
    if (!selectedGroup) return;
    try {
      setIsSubmitting(true);
      await apiService.updateGroup(selectedGroup.id, data as Partial<GroupPayload>);
      toast.success('Ministério atualizado com sucesso!');
      setEditModalOpen(false);
      setSelectedGroup(null);
      await loadGroups();
    } catch (err: unknown) {
      toast.error(formatApiError(err));
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteGroup = async () => {
    if (!selectedGroup) return;
    try {
      setIsSubmitting(true);
      await apiService.deleteGroup(selectedGroup.id);
      toast.success('Ministério excluído com sucesso!');
      setDeleteModalOpen(false);
      setSelectedGroup(null);
      await loadGroups();
    } catch (err: unknown) {
      toast.error(formatApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportGroups = useCallback(async () => {
    if (groups.length === 0) {
      toast.error('Não há ministérios para exportar com os filtros atuais.');
      return;
    }
    try {
      setIsExportingGroups(true);

      const blob = await apiService.exportGroupsList({
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.congregationId ? { congregation_id: filters.congregationId } : {}),
        ...(filters.status && filters.status !== 'all' ? { status: filters.status } : {}),
        sort_by: sorting.sort_by,
        sort_order: sorting.sort_order,
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ministerios-${formatDateForFilename()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('PDF exportado com sucesso!');
    } catch (error) {
      const msg =
        formatApiError(error) || 'Erro ao exportar PDF. Tente novamente.';
      toast.error(msg);
    } finally {
      setIsExportingGroups(false);
    }
  }, [filters, groups.length, sorting]);

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.status !== 'all' ||
    Boolean(filters.congregationId) ||
    sorting.sort_by !== initialSorting.sort_by ||
    sorting.sort_order !== initialSorting.sort_order;

  const createFormId = 'create-ministry-form';
  const editFormId = 'edit-ministry-form';
  const scopeViewMode: ScopeViewMode = filters.congregationId ? 'congregation' : 'all';

  return (
    <>
      <ActiveViewStickyBar
        viewMode={scopeViewMode}
        selectedCongregationId={filters.congregationId || undefined}
        onScopeChange={handleScopeChange}
        hideWhenSingleCongregation
      />
      <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Ministérios"
        subtitle="Gerencie os ministérios da sua igreja"
        actions={
          <Button
            onClick={() => setCreateModalOpen(true)}
            disabled={canEdit === false}
            title={canEdit === false ? READER_TOOLTIP : undefined}
            className="inline-flex min-h-11 items-center justify-center"
          >
            <Plus size={18} className="mr-2 shrink-0" />
            <span className="sm:hidden">Criar</span>
            <span className="hidden sm:inline">Criar Ministério</span>
          </Button>
        }
      />

      <div className="flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex w-full min-w-0 flex-col gap-1 sm:min-w-[200px] sm:flex-1">
          <label htmlFor="ministries-search" className="block text-xs font-medium text-muted">
            Busca
          </label>
          <MemberSearchInput
            id="ministries-search"
            value={filters.search}
            onChange={handleSearchChange}
            isLoading={loading}
            placeholder="Busque por nome do ministério"
          />
        </div>
        <div className="w-full min-w-0 sm:w-auto sm:flex-shrink-0">
          <GroupFiltersBar
            filters={filters}
            onChange={handleFilterChange}
            sorting={sorting}
            onSortingChange={handleSortingChange}
          />
        </div>
      </div>

      <GroupActiveFiltersChips
        filters={filters}
        onRemoveFilter={handleRemoveFilter}
        onClearAll={handleClearAllFilters}
        sorting={sorting}
        onRemoveSorting={handleRemoveSorting}
        defaultSorting={initialSorting}
      />

      {loading || !isViewModeLoaded || !filtersHydrated ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={loadGroups}>Tentar novamente</Button>
        </div>
      ) : (
        <>
          <GroupSummaryBar
            congregationId={filters.congregationId}
            groups={groups}
            onRefreshClick={loadGroups}
            onExportClick={handleExportGroups}
            exporting={isExportingGroups}
            exportDisabled={groups.length === 0}
            viewModeSelector={<ViewModeSelector mode={viewMode} onModeChange={setViewMode} />}
          />
          <GroupList
            groups={groups}
            onGroupClick={handleViewGroup}
            onEdit={handleEditGroupOpen}
            onDelete={handleDeleteGroupOpen}
            canEdit={canEdit !== false}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearAllFilters}
            viewMode={viewMode}
          />
        </>
      )}

      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Criar Novo Ministério"
        size="lg"
        closeOnOverlayClick={!isSubmitting}
        closeOnEscape={!isSubmitting}
        footer={
          <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6">
            <Button type="button" variant="secondary" onClick={() => setCreateModalOpen(false)} disabled={isSubmitting} className="min-h-11 w-full sm:w-auto">Cancelar</Button>
            <Button type="submit" form={createFormId} isLoading={isSubmitting} disabled={isSubmitting} className="min-h-11 w-full sm:w-auto">Criar Ministério</Button>
          </div>
        }
      >
        <GroupForm formId={createFormId} showActions={false} mode="create" onSubmit={handleCreateGroup} onCancel={() => setCreateModalOpen(false)} isLoading={isSubmitting} selectedCongregationId={filters.congregationId} />
      </Modal>

      <Modal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setSelectedGroup(null);
        }}
        title="Editar Ministério"
        size="lg"
        closeOnOverlayClick={!isSubmitting}
        closeOnEscape={!isSubmitting}
        footer={
          <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditModalOpen(false);
                setSelectedGroup(null);
              }}
              disabled={isSubmitting}
              className="min-h-11 w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form={editFormId}
              isLoading={isSubmitting}
              disabled={isSubmitting}
              className="min-h-11 w-full sm:w-auto"
            >
              Salvar Alterações
            </Button>
          </div>
        }
      >
        {selectedGroup ? (
          <GroupForm
            formId={editFormId}
            showActions={false}
            mode="edit"
            group={selectedGroup}
            onSubmit={handleEditGroup}
            onCancel={() => {
              setEditModalOpen(false);
              setSelectedGroup(null);
            }}
            isLoading={isSubmitting}
          />
        ) : null}
      </Modal>

      <Modal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setSelectedGroup(null);
        }}
        title="Excluir Ministério"
        size="md"
        closeOnOverlayClick={!isSubmitting}
        closeOnEscape={!isSubmitting}
        footer={
          <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6">
            <Button
              variant="secondary"
              onClick={() => {
                setDeleteModalOpen(false);
                setSelectedGroup(null);
              }}
              disabled={isSubmitting}
              className="min-h-11 w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteGroup}
              isLoading={isSubmitting}
              className="min-h-11 w-full sm:w-auto"
            >
              <Trash2 size={16} className="mr-2 shrink-0" />
              Excluir ministério
            </Button>
          </div>
        }
      >
        <div className="p-4 sm:p-6">
          <p className="break-words text-brand-700">
            Tem certeza que deseja excluir o ministério{' '}
            <strong>{selectedGroup?.name?.trim() || 'sem nome'}</strong>? Os membros deixarão de
            estar vinculados a este ministério. Esta ação não pode ser desfeita.
          </p>
        </div>
      </Modal>

      </div>
    </>
  );
}

export default function MinistriesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <MinistriesPageContent />
    </Suspense>
  );
}
