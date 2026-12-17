'use client';

import { MemberList } from '@/components/members/MemberList';
import { MemberSearchInput } from '@/components/members/MemberSearchInput';
import { ViewModeSelector } from '@/components/members/ViewModeSelector';
import { useState, useCallback, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MemberFiltersBar } from '@/components/members/MemberFiltersBar';
import { MemberFiltersAdvanced } from '@/components/members/MemberFiltersAdvanced';
import { ActiveFiltersChips } from '@/components/members/ActiveFiltersChips';
import { CreateMemberModal } from '@/components/members/CreateMemberModal';
import { EditMemberModal, type EditMemberData } from '@/components/members/EditMemberModal';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
import { DeleteMemberModal } from '@/components/members/DeleteMemberModal';
import { ConfirmSituationChangeModal } from '@/components/members/ConfirmSituationChangeModal';
import {
  MemberSituation,
  MemberSituationFilter,
  normalizeSituationFilter,
  resolveMemberSituation,
  situationToActive,
} from '@/lib/memberSituation';
import { ExportMembersModal } from '@/components/members/ExportMembersModal';
import { ExportMembersCSVModal } from '@/components/members/ExportMembersCSVModal';
import {
  MemberImportModal,
  prefetchMemberImportData,
} from '@/components/members/MemberImportModal';
import { MembersSkeleton } from '@/components/members/MembersSkeleton';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { PageHeader } from '@/components/ui/PageHeader';
import { MembersBirthdaysBar } from '@/components/members/MembersBirthdaysBar';
import { Plus, Upload, Link as LinkIcon, FileText } from 'lucide-react';
import {
  RegistrationLinksModal,
  prefetchRegistrationLinksData,
  type RegistrationLinksInitialData,
} from '@/components/members/RegistrationLinksModal';
import type { Congregation } from '@/types/congregation';
import { MembersProvider, useMembers } from '@/context/MembersContext';
import { useAuth } from '@/context/AuthContext';
import { useNavigationFeedback } from '@/context/NavigationFeedbackContext';
import { useViewMode } from '@/hooks/useViewMode';
import { apiService } from '@/services/api';
import { Member } from '@/types';
import { ActiveViewStickyBar, type ViewMode as ScopeViewMode } from '@/components/reports/ActiveViewStickyBar';
import toast from 'react-hot-toast';
import { formatDateForFilename } from '@/utils';
import {
  loadViewingCongregationId,
  saveViewingCongregationId,
} from '@/utils/viewingScope';

export type MemberFilters = {
  search: string;
  status: MemberSituationFilter;
  congregationId: string;
  gender: '' | 'Masculino' | 'Feminino';
  maritalStatus: '' | 'Solteiro' | 'Casado' | 'Divorciado' | 'Viúvo' | 'Outro';
  nationality: string;
  state: string;
  city: string;
  neighborhood: string;
  ageFrom: string;
  ageTo: string;
  occupation: string;
  birthDateFrom: string;
  birthDateTo: string;
  baptismDateFrom: string;
  baptismDateTo: string;
  admissionDateFrom: string;
  admissionDateTo: string;
};

const initialFilters: MemberFilters = {
  search: '',
  status: 'ativo',
  congregationId: '',
  gender: '',
  maritalStatus: '',
  nationality: '',
  state: '',
  city: '',
  neighborhood: '',
  ageFrom: '',
  ageTo: '',
  occupation: '',
  birthDateFrom: '',
  birthDateTo: '',
  baptismDateFrom: '',
  baptismDateTo: '',
  admissionDateFrom: '',
  admissionDateTo: '',
};

const initialSorting = {
  sort_by: 'created_at',
  sort_order: 'desc' as 'asc' | 'desc'
};

const MEMBERS_LIST_QS_KEY = 'flock_members_list_qs';

function buildMembersListQueryString(
  filters: MemberFilters,
  page: number,
  preserve: URLSearchParams
): string {
  const params = new URLSearchParams();
  // Filter state is source of truth for Visualizando (cleared scope must drop URL param)
  if (filters.congregationId) params.set('congregation_id', filters.congregationId);
  const status = preserve.get('status');
  if (status) params.set('status', status);
  const search = filters.search.trim();
  if (search) params.set('search', search);
  if (page > 1) params.set('page', String(page));
  return params.toString();
}

function MembersPageContent() {
  const router = useRouter();
  const { navigate } = useNavigationFeedback();
  const searchParams = useSearchParams();
  // const [total, setTotal] = useState<number | null>(null);
  const [filters, setFilters] = useState<MemberFilters>(initialFilters);
  const [sorting, setSorting] = useState<{ sort_by: string; sort_order: 'asc' | 'desc' }>(initialSorting);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const { viewMode, setViewMode, isLoaded } = useViewMode('list');
  
  // Estados dos modais
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const editPrefetch = usePrefetchOpen<EditMemberData>();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [situationModalOpen, setSituationModalOpen] = useState(false);
  const [selectedMemberSituation, setSelectedMemberSituation] = useState<MemberSituation>('ativo');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportCSVModalOpen, setExportCSVModalOpen] = useState(false);
  const importPrefetch = usePrefetchOpen<Congregation[]>();
  const registrationLinksPrefetch = usePrefetchOpen<RegistrationLinksInitialData>();
  const [registrationFormLoading, setRegistrationFormLoading] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [selectedMemberName, setSelectedMemberName] = useState<string>('');
  const [memberLimit, setMemberLimit] = useState<{
    currentCount: number;
    limit: number | null;
    canAdd: boolean;
    isPastDue?: boolean;
    message?: string;
  } | null>(null);
  // ACHADO 08: estado separado para distinguir "ainda carregando" (null) de "falhou" (true)
  const [memberLimitLoadError, setMemberLimitLoadError] = useState(false);

  const { canEdit } = useAuth();
  const {
    loadMembers,
    addMemberOptimistic,
    updateMemberOptimistic,
    removeMemberOptimistic,
    currentPage,
    setPage,
  } = useMembers();

  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;

  // Função para atualizar o limite de membros
  const updateMemberLimit = useCallback(async (force = false) => {
    const loadLimit = () => apiService.getMemberLimit(force ? { force: true } : undefined);
    try {
      let limitData;
      try {
        limitData = await loadLimit();
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 400));
        limitData = await apiService.getMemberLimit({ force: true });
      }
      setMemberLimit({
        currentCount: limitData.currentCount,
        limit: limitData.limit,
        canAdd: limitData.canAdd,
        isPastDue: limitData.isPastDue,
        message: limitData.message,
      });
      setMemberLimitLoadError(false);
    } catch {
      setMemberLimitLoadError(true);
    }
  }, []);

  // Carregar informações do limite de membros
  useEffect(() => {
    updateMemberLimit();
  }, [updateMemberLimit]);

  // Atualizar limite quando membros forem atualizados (invalida cache)
  useEffect(() => {
    const handleMemberUpdate = () => {
      void updateMemberLimit(true);
    };

    window.addEventListener('memberUpdated', handleMemberUpdate);
    return () => {
      window.removeEventListener('memberUpdated', handleMemberUpdate);
    };
  }, [updateMemberLimit]);

  // Aplicar filtros da URL no mount (voltar do detalhe / deep link).
  // Não reexecutar em todo searchParams: sync de search/page na URL não deve
  // zerar filtros avançados nem disparar reload completo.
  useEffect(() => {
    let cancelled = false;

    const initializePage = async () => {
      setIsInitializing(true);

      try {
        const congregationIdFromUrl = searchParams.get('congregation_id');
        const statusFromUrl = searchParams.get('status');
        const searchFromUrl = searchParams.get('search') || '';
        const pageFromUrl = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const restoredCongregationId =
          congregationIdFromUrl || loadViewingCongregationId() || '';

        const filtersToUse = { ...initialFilters };

        if (searchFromUrl) {
          filtersToUse.search = searchFromUrl;
        }

        if (restoredCongregationId) {
          filtersToUse.congregationId = restoredCongregationId;
          saveViewingCongregationId(restoredCongregationId);
        }

        if (statusFromUrl) {
          filtersToUse.status = normalizeSituationFilter(statusFromUrl);
        }

        if (!cancelled) {
          setFilters(filtersToUse);
          filtersRef.current = filtersToUse;
          setPage(pageFromUrl);
          // Sync URL when scope came from sessionStorage (no congregation_id in URL)
          if (!congregationIdFromUrl && restoredCongregationId) {
            const qs = buildMembersListQueryString(filtersToUse, pageFromUrl, searchParams);
            router.replace(qs ? `/members?${qs}` : '/members', { scroll: false });
          }
          await loadMembers(filtersToUse, sorting, pageFromUrl);
        }
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    };

    void initializePage();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Estável: não depende de searchParams (evita religar efeito do MemberList)
  const syncMembersListUrl = useCallback((nextFilters: MemberFilters, page: number) => {
    const qs = buildMembersListQueryString(nextFilters, page, searchParamsRef.current);
    router.replace(qs ? `/members?${qs}` : '/members', { scroll: false });
  }, [router]);

  const handleFilterChange = useCallback((changes: Partial<MemberFilters>) => {
    const next = { ...filtersRef.current, ...changes };
    filtersRef.current = next;
    setFilters(next);
    setPage(1);
    syncMembersListUrl(next, 1);
  }, [setPage, syncMembersListUrl]);

  const handleSortingChange = useCallback((newSorting: { sort_by: string; sort_order: 'asc' | 'desc' }) => {
    setSorting(newSorting);
    setPage(1);
    syncMembersListUrl(filtersRef.current, 1);
  }, [setPage, syncMembersListUrl]);

  const handleShowAdvanced = useCallback(() => {
    setShowAdvanced((v) => !v);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    const next = { ...filtersRef.current, search: value };
    filtersRef.current = next;
    setFilters(next);
    setPage(1);
    syncMembersListUrl(next, 1);
  }, [setPage, syncMembersListUrl]);

  const handleRemoveFilter = useCallback((filterKey: keyof MemberFilters) => {
    const defaultValue = initialFilters[filterKey];
    handleFilterChange({ [filterKey]: defaultValue });
  }, [handleFilterChange]);

  const handleClearAllFilters = useCallback(() => {
    const next = {
      ...initialFilters,
      congregationId: filtersRef.current.congregationId,
    };
    filtersRef.current = next;
    setFilters(next);
    setSorting(initialSorting);
    setPage(1);
    syncMembersListUrl(next, 1);
  }, [setPage, syncMembersListUrl]);

  const handleScopeChange = useCallback((view: ScopeViewMode, congregationId?: string) => {
    const nextCongregationId = view === 'congregation' && congregationId ? congregationId : '';
    saveViewingCongregationId(nextCongregationId || null);
    handleFilterChange({
      congregationId: nextCongregationId,
    });
  }, [handleFilterChange]);

  // Handlers dos modais
  const handleViewMember = useCallback((id: string) => {
    const qs = buildMembersListQueryString(filtersRef.current, currentPage, searchParamsRef.current);
    if (typeof window !== 'undefined') {
      if (qs) {
        sessionStorage.setItem(MEMBERS_LIST_QS_KEY, qs);
      } else {
        sessionStorage.removeItem(MEMBERS_LIST_QS_KEY);
      }
    }
    navigate(`/members/${id}`);
  }, [navigate, currentPage]);

  const handleListPageChange = useCallback(
    (newPage: number) => {
      setPage(newPage);
      syncMembersListUrl(filtersRef.current, newPage);
    },
    [setPage, syncMembersListUrl]
  );

  const handleEditMember = useCallback(
    (id: string) => {
      setSelectedMemberId(id);
      void editPrefetch.openWith(() => apiService.getMember(id) as Promise<EditMemberData>, id);
    },
    [editPrefetch],
  );

  // const handleDeleteMember = useCallback((id: string, name: string) => {
  //   setSelectedMemberId(id);
  //   setSelectedMemberName(name);
  //   setDeleteModalOpen(true);
  // }, []);

  const handleChangeSituation = useCallback((id: string, name: string, situation?: string, active?: boolean) => {
    setSelectedMemberId(id);
    setSelectedMemberName(name);
    setSelectedMemberSituation(resolveMemberSituation(situation, active));
    setSituationModalOpen(true);
  }, []);

  const handleConfirmSituationChange = useCallback(async (nextSituation: MemberSituation) => {
    if (!selectedMemberId) return;

    try {
      const result = await apiService.setMemberStatus(selectedMemberId, { situation: nextSituation });
      updateMemberOptimistic(selectedMemberId, {
        active: result.member.active ?? situationToActive(nextSituation),
        situation: result.member.situation ?? nextSituation,
        situation_changed_at: result.member.situation_changed_at,
      });
      toast.success(result.message || 'Situação atualizada');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('memberUpdated'));
      }, 100);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { details?: string; error?: string } }; message?: string };
      const msg = err?.response?.data?.details || err?.response?.data?.error || err?.message || 'Erro ao alterar situação';
      toast.error(msg);
      throw error;
    }
  }, [selectedMemberId, updateMemberOptimistic]);

  // Handlers para atualização otimista
  const handleCreateSuccess = useCallback((memberData: { id: string; [key: string]: unknown }) => {
    // Adicionar otimisticamente
    // A API retorna um Member completo, então fazemos cast através de unknown
    addMemberOptimistic(memberData as unknown as Member);
    setCreateModalOpen(false);
    
    // Disparar evento para recarregar a lista e atualizar o limite de membros no Header
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('memberUpdated'));
    }, 100);
  }, [addMemberOptimistic]);

  const handleEditSuccess = useCallback((memberData: { id: string; [key: string]: unknown }) => {
    // Atualizar otimisticamente
    // A API retorna um Member completo, então fazemos cast através de unknown
    updateMemberOptimistic(memberData.id, memberData as unknown as Partial<Member>);
    editPrefetch.close();
    // Toast + memberUpdated já disparados pelo EditMemberModal
  }, [updateMemberOptimistic, editPrefetch]);

  const handleDeleteSuccess = useCallback((memberId: string) => {
    // Remover otimisticamente
    removeMemberOptimistic(memberId);
    setDeleteModalOpen(false);
  }, [removeMemberOptimistic]);

  // Handler para exportação
  const handleOpenExport = useCallback(() => {
    setExportModalOpen(true);
  }, []);

  const handleOpenExportCSV = useCallback(() => {
    setExportCSVModalOpen(true);
  }, []);

  const handleExportMembers = useCallback(async (selectedFields: string[]) => {
    try {
      // Construir parâmetros de filtro
      const params: Record<string, string | number | boolean | null | undefined> = {};
      
      // Adicionar filtros ativos
      if (filters.search) params.search = filters.search;
      if (filters.status && filters.status !== 'all') params.status = filters.status;
      if (filters.congregationId) params.congregation_id = filters.congregationId;
      if (filters.gender) params.gender = filters.gender;
      if (filters.maritalStatus) params.marital_status = filters.maritalStatus;
      if (filters.nationality) params.nationality = filters.nationality;
      if (filters.state) params.state = filters.state;
      if (filters.city) params.city = filters.city;
      if (filters.neighborhood) params.neighborhood = filters.neighborhood;
      let ageFrom = filters.ageFrom?.trim();
      let ageTo = filters.ageTo?.trim();
      if (ageFrom && ageTo) {
        const fromNum = parseInt(ageFrom, 10);
        const toNum = parseInt(ageTo, 10);
        if (!Number.isNaN(fromNum) && !Number.isNaN(toNum) && fromNum > toNum) {
          [ageFrom, ageTo] = [ageTo, ageFrom];
        }
      }
      if (ageFrom) params.age_from = ageFrom;
      if (ageTo) params.age_to = ageTo;
      if (filters.occupation) params.occupation = filters.occupation;
      if (filters.birthDateFrom) params.birth_date_from = filters.birthDateFrom;
      if (filters.birthDateTo) params.birth_date_to = filters.birthDateTo;
      if (filters.baptismDateFrom) params.baptism_date_from = filters.baptismDateFrom;
      if (filters.baptismDateTo) params.baptism_date_to = filters.baptismDateTo;
      if (filters.admissionDateFrom) params.admission_date_from = filters.admissionDateFrom;
      if (filters.admissionDateTo) params.admission_date_to = filters.admissionDateTo;
      
      // Adicionar ordenação
      if (sorting) {
        params.sort_by = sorting.sort_by;
        params.sort_order = sorting.sort_order;
      }

      // Chamar API para exportar
      const blob = await apiService.exportMembersList(params, selectedFields);
      
      // Criar URL para download
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `membros-${formatDateForFilename()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success('PDF exportado com sucesso!');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao exportar PDF. Tente novamente.';
      toast.error(errorMessage);
    }
  }, [filters, sorting]);

  const handleDownloadRegistrationForm = useCallback(async () => {
    try {
      setRegistrationFormLoading(true);
      const { blob, filename } = await apiService.exportMemberRegistrationFormPDF();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Ficha de cadastro baixada com sucesso!');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao baixar ficha de cadastro.';
      toast.error(errorMessage);
    } finally {
      setRegistrationFormLoading(false);
    }
  }, []);

  const handleExportMembersCSV = useCallback(async (selectedFields: string[], delimiter: string, includeHeaders: boolean) => {
    try {
      // Construir parâmetros de filtro
      const params: Record<string, string | number | boolean | null | undefined> = {};
      
      // Adicionar filtros ativos
      if (filters.search) params.search = filters.search;
      if (filters.status && filters.status !== 'all') params.status = filters.status;
      if (filters.congregationId) params.congregation_id = filters.congregationId;
      if (filters.gender) params.gender = filters.gender;
      if (filters.maritalStatus) params.marital_status = filters.maritalStatus;
      if (filters.nationality) params.nationality = filters.nationality;
      if (filters.state) params.state = filters.state;
      if (filters.city) params.city = filters.city;
      if (filters.neighborhood) params.neighborhood = filters.neighborhood;
      let ageFrom = filters.ageFrom?.trim();
      let ageTo = filters.ageTo?.trim();
      if (ageFrom && ageTo) {
        const fromNum = parseInt(ageFrom, 10);
        const toNum = parseInt(ageTo, 10);
        if (!Number.isNaN(fromNum) && !Number.isNaN(toNum) && fromNum > toNum) {
          [ageFrom, ageTo] = [ageTo, ageFrom];
        }
      }
      if (ageFrom) params.age_from = ageFrom;
      if (ageTo) params.age_to = ageTo;
      if (filters.occupation) params.occupation = filters.occupation;
      if (filters.birthDateFrom) params.birth_date_from = filters.birthDateFrom;
      if (filters.birthDateTo) params.birth_date_to = filters.birthDateTo;
      if (filters.baptismDateFrom) params.baptism_date_from = filters.baptismDateFrom;
      if (filters.baptismDateTo) params.baptism_date_to = filters.baptismDateTo;
      if (filters.admissionDateFrom) params.admission_date_from = filters.admissionDateFrom;
      if (filters.admissionDateTo) params.admission_date_to = filters.admissionDateTo;
      
      // Adicionar ordenação
      if (sorting) {
        params.sort_by = sorting.sort_by;
        params.sort_order = sorting.sort_order;
      }

      // Chamar API para exportar CSV
      const blob = await apiService.exportMembersListCSV(params, selectedFields, delimiter, includeHeaders);
      
      // Criar URL para download
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `membros-${formatDateForFilename()}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success('CSV exportado com sucesso!');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao exportar CSV. Tente novamente.';
      toast.error(errorMessage);
    }
  }, [filters, sorting]);

  // Mostrar skeleton até membros e viewMode estarem prontos
  const isPageReady = !isInitializing && isLoaded;
  if (!isPageReady) {
    return <MembersSkeleton />;
  }

  const scopeViewMode: ScopeViewMode = filters.congregationId ? 'congregation' : 'all';

  return (
    <>
      <ActiveViewStickyBar
        viewMode={scopeViewMode}
        selectedCongregationId={filters.congregationId || undefined}
        onScopeChange={handleScopeChange}
        hideWhenSingleCongregation
      />
      <div className="flex flex-col gap-6">
      <PageHeader
        title="Membros"
        subtitle="Visualize, cadastre e gerencie os membros da igreja."
        actions={
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Button
            variant="secondary"
            onClick={handleDownloadRegistrationForm}
            className="inline-flex items-center justify-center gap-2 min-h-11"
            isLoading={registrationFormLoading}
            title="Baixar ficha em branco para impressão e preenchimento manual"
          >
            <FileText size={18} className="shrink-0" />
            <span className="hidden sm:inline">Ficha de Cadastro</span>
            <span className="sm:hidden">Ficha</span>
          </Button>
          {/* Mostrar botões apenas se:
              - Não houver limite definido (memberLimit === null) OU
              - Puder adicionar (canAdd === true) OU  
              - O limite for infinito (sem plano ou plano custom)
          */}
          {/* ACHADO 08: três estados distintos:
              - null + sem erro = ainda carregando → mostrar botões (estado inicial seguro)
              - erro ao carregar = mostrar aviso discreto em vez de esconder botões indevidamente
              - carregado = verificar canAdd */}
          {memberLimitLoadError ? (
            <div className="text-sm text-amber-600 italic px-3 py-2 bg-amber-50 rounded-lg border border-amber-200 max-w-full break-words">
              Não foi possível verificar o limite de membros.
            </div>
          ) : null}
          {memberLimit === null || memberLimit.canAdd === true || memberLimit.limit === Infinity ? (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  void registrationLinksPrefetch.openWith(prefetchRegistrationLinksData);
                }}
                className="inline-flex items-center justify-center gap-2 min-h-11"
                disabled={registrationLinksPrefetch.opening}
                aria-busy={registrationLinksPrefetch.opening}
                title={canEdit === false ? 'Visualizar e copiar links de autocadastro' : undefined}
              >
                {registrationLinksPrefetch.opening ? (
                  <Spinner size="sm" className="shrink-0" />
                ) : (
                  <LinkIcon size={18} className="shrink-0" />
                )}
                <span className="hidden sm:inline">Links de Autocadastro</span>
                <span className="sm:hidden">Links</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  void importPrefetch.openWith(prefetchMemberImportData);
                }}
                className="inline-flex items-center justify-center gap-2 min-h-11"
                disabled={canEdit === false || importPrefetch.opening}
                aria-busy={importPrefetch.opening}
                title={canEdit === false ? 'Seu usuário tem permissão apenas de leitura nesta igreja.' : undefined}
              >
                {importPrefetch.opening ? (
                  <Spinner size="sm" className="shrink-0" />
                ) : (
                  <Upload size={18} className="shrink-0" />
                )}
                <span className="hidden sm:inline">Importar CSV</span>
                <span className="sm:hidden">Importar</span>
              </Button>
              <Button
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 min-h-11"
                disabled={canEdit === false}
                title={canEdit === false ? 'Seu usuário tem permissão apenas de leitura nesta igreja.' : undefined}
              >
                <Plus size={18} className="shrink-0" />
                <span className="hidden sm:inline">Adicionar Membro</span>
                <span className="sm:hidden">Adicionar</span>
              </Button>
            </>
          ) : (
            <div
              className={`text-sm italic px-3 py-2 rounded-lg border max-w-full break-words ${
                memberLimit.isPastDue
                  ? 'text-yellow-800 bg-yellow-50 border-yellow-200'
                  : 'text-muted bg-canvas border-primary/10'
              }`}
            >
              {memberLimit.message ||
                `Limite de membros atingido (${memberLimit.currentCount} de ${memberLimit.limit})`}
              {memberLimit.isPastDue && (
                <>
                  {' '}
                  <a href="/settings?tab=payment" className="underline font-medium text-yellow-900">
                    Regularizar pagamento
                  </a>
                </>
              )}
            </div>
          )}
          </div>
        }
      />
      <MembersBirthdaysBar
        congregationId={filters.congregationId}
        onOpenMember={(id) => handleViewMember(id)}
      />
      <div className="flex flex-col gap-3 w-full min-w-0 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="w-full min-w-0 sm:min-w-[200px] sm:flex-1 flex flex-col gap-1">
          <label htmlFor="members-search" className="block text-xs font-medium text-muted">
            Busca
          </label>
          <MemberSearchInput
            id="members-search"
            value={filters.search}
            onChange={handleSearchChange}
            isLoading={false}
          />
        </div>
        <div className="w-full min-w-0 sm:w-auto sm:flex-shrink-0 overflow-x-auto">
          <MemberFiltersBar
            filters={filters}
            onChange={handleFilterChange}
            onShowAdvanced={handleShowAdvanced}
            showAdvanced={showAdvanced}
            sorting={sorting}
            onSortingChange={handleSortingChange}
          />
        </div>
      </div>
      {showAdvanced && (
        <MemberFiltersAdvanced filters={filters} onChange={handleFilterChange} />
      )}
      <ActiveFiltersChips
        filters={filters}
        onRemoveFilter={handleRemoveFilter}
        onClearAll={handleClearAllFilters}
        sorting={sorting}
        onRemoveSorting={() => setSorting(initialSorting)}
        defaultSorting={initialSorting}
      />
      <MemberList 
        filters={filters} 
        sorting={sorting}
        canEdit={canEdit}
        onPageChange={handleListPageChange}
        onView={handleViewMember}
        onEdit={handleEditMember}
        editOpeningId={editPrefetch.openingKey}
        onChangeSituation={handleChangeSituation}
        onExport={handleOpenExport}
        onExportCSV={handleOpenExportCSV}
        onAddMember={() => setCreateModalOpen(true)}
        canAddMember={memberLimit === null || memberLimit.canAdd === true || memberLimit.limit === Infinity}
        viewMode={viewMode}
        isViewModeLoaded={isLoaded}
        viewModeSelector={<ViewModeSelector mode={viewMode} onModeChange={setViewMode} />}
      />

      {/* Modais */}
      <CreateMemberModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      <EditMemberModal
        isOpen={editPrefetch.isOpen}
        onClose={editPrefetch.close}
        member={editPrefetch.data}
        onSuccess={handleEditSuccess}
      />

      <DeleteMemberModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        memberId={selectedMemberId}
        memberName={selectedMemberName}
        onSuccess={handleDeleteSuccess}
      />

      <ConfirmSituationChangeModal
        isOpen={situationModalOpen}
        onClose={() => setSituationModalOpen(false)}
        memberName={selectedMemberName}
        currentSituation={selectedMemberSituation}
        onConfirm={handleConfirmSituationChange}
      />

      <ExportMembersModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExport={handleExportMembers}
      />

      <ExportMembersCSVModal
        isOpen={exportCSVModalOpen}
        onClose={() => setExportCSVModalOpen(false)}
        onExport={handleExportMembersCSV}
      />

      <MemberImportModal
        isOpen={importPrefetch.isOpen}
        onClose={importPrefetch.close}
        initialCongregations={importPrefetch.data}
        onSuccess={() => {
          // Recarregar lista de membros após importação
          loadMembers(filters, sorting, 1);
          // Disparar evento para atualizar o limite de membros no Header
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('memberUpdated'));
          }, 100);
        }}
      />

      <RegistrationLinksModal
        isOpen={registrationLinksPrefetch.isOpen}
        onClose={registrationLinksPrefetch.close}
        initialData={registrationLinksPrefetch.data}
        canEdit={canEdit}
      />
      </div>
    </>
  );
}

export default function MembersPage() {
  return (
    <MembersProvider>
      <Suspense fallback={<MembersSkeleton />}>
        <MembersPageContent />
      </Suspense>
    </MembersProvider>
  );
} 