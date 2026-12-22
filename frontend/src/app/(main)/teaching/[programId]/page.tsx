'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, CalendarDays, Clock, Pencil, Plus, School, User } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { Button } from '@/components/ui/Button';
import { ClassFormModal, ProgramFormModal } from '@/components/teaching/TeachingModals';
import {
  TeachingClassFiltersBar,
  DEFAULT_CLASS_FILTERS,
  hasActiveClassFilters,
  parseClassSort,
  type TeachingClassListFilters,
} from '@/components/teaching/TeachingClassFiltersBar';
import { CongregationBadge, StatusBadge, TeachingEmptyState } from '@/components/teaching/TeachingUi';
import { formatClassPeriod } from '@/components/teaching/dates';
import { READER_TOOLTIP } from '@/components/teaching/constants';
import {
  TeachingViewSelector,
  useTeachingViewParams,
} from '@/components/teaching/useTeachingViewParams';
import { useAuth } from '@/context/AuthContext';
import { useNavigationFeedback } from '@/context/NavigationFeedbackContext';
import apiService, { formatApiError } from '@/services/api';
import type { TeachingClass, TeachingPagination, TeachingProgram } from '@/types';
import { getCongregationDisplayName } from '@/utils/congregation';

function TeachingProgramContent() {
  const { canEdit } = useAuth();
  const readOnly = canEdit === false;
  const router = useRouter();
  const { navigate } = useNavigationFeedback();
  const params = useParams();
  const programId = String(params.programId || '');
  const { view, congregationId, queryString } = useTeachingViewParams();

  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState<TeachingProgram | null>(null);
  const [classes, setClasses] = useState<TeachingClass[]>([]);
  const [classesPage, setClassesPage] = useState(1);
  const [classesPagination, setClassesPagination] = useState<TeachingPagination | null>(null);
  const [loadingMoreClasses, setLoadingMoreClasses] = useState(false);
  const [congregations, setCongregations] = useState<Array<{ value: string; label: string }>>([]);
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<TeachingClass | null>(null);
  const [filters, setFilters] = useState<TeachingClassListFilters>(DEFAULT_CLASS_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search.trim()), 300);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const programLockedCongregation = program?.congregation_id || null;
  const showViewSelector = Boolean(program) && !programLockedCongregation;
  const waitingForCongregation =
    showViewSelector && view === 'congregation' && !congregationId;

  const classListParams = useMemo(() => {
    const { sort_by, sort_order } = parseClassSort(filters.sort);
    const dateRangeValid =
      !filters.startDateFrom ||
      !filters.startDateTo ||
      filters.startDateTo >= filters.startDateFrom;
    const classParams: {
      program_id: string;
      congregation_id?: string;
      status?: string;
      search?: string;
      start_date_from?: string;
      start_date_to?: string;
      sort_by?: string;
      sort_order?: string;
      page: number;
      limit: number;
    } = {
      program_id: programId,
      sort_by,
      sort_order,
      page: 1,
      limit: 50,
    };
    if (filters.status) classParams.status = filters.status;
    if (debouncedSearch) classParams.search = debouncedSearch;
    if (dateRangeValid) {
      if (filters.startDateFrom) classParams.start_date_from = filters.startDateFrom;
      if (filters.startDateTo) classParams.start_date_to = filters.startDateTo;
    }
    if (program && !program.congregation_id && view === 'congregation' && congregationId) {
      classParams.congregation_id = congregationId;
    }
    return classParams;
  }, [
    congregationId,
    debouncedSearch,
    filters.sort,
    filters.startDateFrom,
    filters.startDateTo,
    filters.status,
    program,
    programId,
    view,
  ]);

  useEffect(() => {
    if (!programId) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const programData = await apiService.getTeachingProgram(programId);
        if (cancelled) return;
        setProgram(programData);
      } catch (err) {
        if (cancelled) return;
        toast.error(formatApiError(err));
        setProgram(null);
        setClasses([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [programId]);

  useEffect(() => {
    if (!programId) return;
    let cancelled = false;
    apiService
      .listCongregations()
      .then((congregationsData) => {
        if (cancelled) return;
        setCongregations(
          congregationsData.map((c: { id: string; name: string; abbreviation?: string | null }) => ({
            value: c.id,
            label: getCongregationDisplayName(c),
          }))
        );
      })
      .catch((err) => {
        if (!cancelled) toast.error(formatApiError(err));
      });
    return () => {
      cancelled = true;
    };
  }, [programId]);

  useEffect(() => {
    if (!program) return;
    if (!program.congregation_id && view === 'congregation' && !congregationId) {
      setClasses([]);
      setClassesPagination(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const response = await apiService.listTeachingClasses({ ...classListParams, page: 1 });
        if (cancelled) return;
        setClasses(response.data || []);
        setClassesPagination(response.pagination || null);
        setClassesPage(1);
      } catch (err) {
        if (cancelled) return;
        toast.error(formatApiError(err));
        setClasses([]);
        setClassesPagination(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [classListParams, congregationId, program, view]);

  const reloadProgram = useCallback(async () => {
    if (!programId) return;
    try {
      const programData = await apiService.getTeachingProgram(programId);
      setProgram(programData);
    } catch (err) {
      toast.error(formatApiError(err));
    }
  }, [programId]);

  const loadMoreClasses = useCallback(async () => {
    if (!program || !classesPagination?.hasNextPage || loadingMoreClasses) return;
    const nextPage = classesPage + 1;
    try {
      setLoadingMoreClasses(true);
      const response = await apiService.listTeachingClasses({
        ...classListParams,
        page: nextPage,
      });
      setClasses((prev) => [...prev, ...(response.data || [])]);
      setClassesPagination(response.pagination || null);
      setClassesPage(nextPage);
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoadingMoreClasses(false);
    }
  }, [classListParams, classesPage, classesPagination, loadingMoreClasses, program]);

  const filtersActive = hasActiveClassFilters({ ...filters, search: debouncedSearch });
  const programList = useMemo(() => (program ? [program] : []), [program]);
  const programOptions = useMemo(
    () => (program ? [{ value: program.id, label: program.name }] : []),
    [program]
  );

  const openCreateClass = () => {
    setEditingClass(null);
    setClassModalOpen(true);
  };

  const scopeLabel = program
    ? program.congregation_id
      ? program.congregations
        ? getCongregationDisplayName(program.congregations)
        : 'Congregação'
      : 'Todas as congregações'
    : '';

  if (!loading && !program) {
    return (
      <div className="space-y-4">
        <Link
          href={`/teaching${queryString}`}
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-primary min-h-11"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar aos programas
        </Link>
        <TeachingEmptyState text="Programa não encontrado ou sem acesso nesta visão." />
      </div>
    );
  }

  return (
    <>
      {showViewSelector ? <TeachingViewSelector /> : null}
      <div className="space-y-4">
        <Link
          href={`/teaching${queryString}`}
          className="inline-flex items-center gap-2 text-sm text-muted hover:text-primary min-h-11"
        >
          <ArrowLeft className="h-4 w-4" />
          Programas
        </Link>

        <PageHeader
          title={program?.name || 'Programa'}
          subtitle={
            program
              ? `${scopeLabel}${program.description ? ` · ${program.description}` : ''}`
              : 'Carregando…'
          }
          actions={
            <div className="flex flex-wrap gap-2">
              {!readOnly && program ? (
                <>
                  <Button
                    variant="secondary"
                    className="min-h-11"
                    onClick={() => setProgramModalOpen(true)}
                  >
                    <Pencil className="h-4 w-4 mr-2" />
                    Editar programa
                  </Button>
                  <Button onClick={openCreateClass} className="min-h-11">
                    <Plus className="h-4 w-4 mr-2" />
                    Nova turma
                  </Button>
                </>
              ) : readOnly ? (
                <span title={READER_TOOLTIP} className="text-sm text-muted">
                  Somente leitura
                </span>
              ) : null}
            </div>
          }
        />

        {program && !waitingForCongregation ? (
          <TeachingClassFiltersBar
            filters={filters}
            onChange={(changes) => setFilters((prev) => ({ ...prev, ...changes }))}
          />
        ) : null}

        {loading ? (
          <PageLoadingState label="Carregando programa…" />
        ) : waitingForCongregation && !programLockedCongregation ? (
          <TeachingEmptyState text="Selecione uma congregação para ver as turmas desta visão." />
        ) : classes.length === 0 ? (
          <TeachingEmptyState
            text={
              filtersActive
                ? 'Nenhuma turma corresponde aos filtros.'
                : 'Nenhuma turma neste programa ainda. Crie a primeira para gerenciar inscritos e gerar o link público.'
            }
            action={
              !readOnly && !filtersActive ? (
                <Button onClick={openCreateClass} className="min-h-11">
                  <Plus className="h-4 w-4 mr-2" />
                  Criar turma
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((item) => {
              const period = formatClassPeriod(item.start_date, item.end_date);
              const href = `/teaching/${programId}/${item.id}${queryString}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(href)}
                  className="group block w-full rounded-xl border border-primary/10 bg-white p-4 text-left transition-colors hover:bg-accent-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <School className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="break-words font-medium text-foreground">{item.name}</div>
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={item.status} />
                        <CongregationBadge congregation={item.congregations} />
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5 pl-12 text-sm text-muted">
                    {period ? (
                      <div className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span>{period}</span>
                      </div>
                    ) : null}
                    {item.schedule ? (
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="break-words">{item.schedule}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span className="break-words">{item.responsible?.name || 'Sem responsável'}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {classesPagination?.hasNextPage ? (
          <div className="flex justify-center">
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={loadMoreClasses}
              isLoading={loadingMoreClasses}
            >
              Carregar mais turmas
            </Button>
          </div>
        ) : null}

        {program ? (
          <ProgramFormModal
            open={programModalOpen}
            onClose={() => setProgramModalOpen(false)}
            program={program}
            congregations={congregations}
            onSaved={reloadProgram}
            onDeleted={() => router.push(`/teaching${queryString}`)}
          />
        ) : null}

        {program ? (
          <ClassFormModal
            open={classModalOpen}
            onClose={() => setClassModalOpen(false)}
            teachingClass={editingClass}
            programs={programList}
            programOptions={programOptions}
            congregations={congregations}
            defaultCongregationId={program.congregation_id || congregationId}
            lockedProgramId={program.id}
            onSaved={reloadProgram}
          />
        ) : null}
      </div>
    </>
  );
}

export default function TeachingProgramPage() {
  return (
    <Suspense fallback={<PageLoadingState label="Carregando…" />}>
      <TeachingProgramContent />
    </Suspense>
  );
}
