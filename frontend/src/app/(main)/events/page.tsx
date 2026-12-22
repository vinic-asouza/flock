'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarDays, ChevronRight, MapPin, Plus, Search, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EventFormModal } from '@/components/events/EventFormModal';
import {
  CongregationBadge,
  EventEmptyState,
  EventStatusBadge,
  formatEventDateTime,
  formatSpots,
} from '@/components/events/EventUi';
import { EVENT_STATUS_OPTIONS, READER_TOOLTIP } from '@/components/events/constants';
import {
  EventViewSelector,
  useEventViewParams,
} from '@/components/events/useEventViewParams';
import { useAuth } from '@/context/AuthContext';
import { useNavigationFeedback } from '@/context/NavigationFeedbackContext';
import apiService, { formatApiError } from '@/services/api';
import type { ChurchEvent } from '@/types';
import { getCongregationDisplayName } from '@/utils/congregation';

const STATUS_FILTER_OPTIONS = [{ value: '', label: 'Todos os status' }, ...EVENT_STATUS_OPTIONS];

function EventsHubContent() {
  const { canEdit } = useAuth();
  const readOnly = canEdit === false;
  const { navigate } = useNavigationFeedback();
  const { view, congregationId, queryString } = useEventViewParams();

  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<ChurchEvent[]>([]);
  const [congregations, setCongregations] = useState<Array<{ value: string; label: string }>>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const waitingForCongregation = view === 'congregation' && !congregationId;

  useEffect(() => {
    const handle = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const loadData = useCallback(async () => {
    if (waitingForCongregation) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const params: {
      congregation_id?: string;
      status?: string;
      search?: string;
      sort_by: string;
      sort_order: 'asc' | 'desc';
    } = {
      sort_by: 'starts_at',
      sort_order: 'asc',
    };
    if (view === 'congregation' && congregationId) {
      params.congregation_id = congregationId;
    }
    if (statusFilter) params.status = statusFilter;
    if (search) params.search = search;

    try {
      const response = await apiService.listEvents(params);
      setEvents(response.data || []);
    } catch (err) {
      toast.error(formatApiError(err));
      setEvents([]);
    }

    try {
      const congregationsData = await apiService.listCongregations();
      setCongregations(
        congregationsData.map((c: { id: string; name: string; abbreviation?: string | null }) => ({
          value: c.id,
          label: getCongregationDisplayName(c),
        }))
      );
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [congregationId, search, statusFilter, view, waitingForCongregation]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <>
      <EventViewSelector />
      <div className="space-y-4">
        <PageHeader
          title="Eventos"
          subtitle="Gerencie congressos, conferências e encontros especiais."
          actions={
            !readOnly ? (
              <Button onClick={() => setModalOpen(true)} className="min-h-11">
                <Plus className="h-4 w-4 mr-2" />
                Novo evento
              </Button>
            ) : (
              <span title={READER_TOOLTIP} className="text-sm text-muted">
                Somente leitura
              </span>
            )
          }
        />

        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar por nome"
            aria-label="Buscar eventos por nome"
            className="min-h-11 text-base"
            icon={<Search className="h-4 w-4" />}
          />
          <Select
            label=""
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_FILTER_OPTIONS}
            aria-label="Filtrar por status"
          />
        </div>

        {loading ? (
          <PageLoadingState label="Carregando eventos…" />
        ) : waitingForCongregation ? (
          <EventEmptyState text="Selecione uma congregação para ver os eventos desta visão." />
        ) : events.length === 0 ? (
          <EventEmptyState
            text={
              search || statusFilter
                ? 'Nenhum evento encontrado com estes filtros.'
                : 'Nenhum evento nesta visão. Crie um encontro especial para começar.'
            }
            action={
              !readOnly && !search && !statusFilter ? (
                <Button onClick={() => setModalOpen(true)} className="min-h-11">
                  <Plus className="h-4 w-4 mr-2" />
                  Criar evento
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const href = `/events/${event.id}${queryString}`;
              return (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => navigate(href)}
                  className="group block w-full rounded-xl border border-primary/10 bg-white p-4 text-left transition-colors hover:bg-accent-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <CalendarDays className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 space-y-2">
                        <div className="break-words font-medium text-foreground">{event.name}</div>
                        <div className="flex flex-wrap gap-1.5">
                          <EventStatusBadge status={event.status} />
                          <CongregationBadge
                            congregation={event.congregations}
                            allCongregations={!event.congregation_id}
                          />
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted group-hover:text-primary" />
                  </div>
                  <div className="mt-3 space-y-1.5 pl-12 text-sm text-muted">
                    <div>{formatEventDateTime(event.starts_at)}</div>
                    {event.location ? (
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{event.location}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      Vagas: {formatSpots(event)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <EventFormModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          event={null}
          congregations={congregations}
          defaultCongregationId={congregationId}
          onSaved={loadData}
        />
      </div>
    </>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<PageLoadingState label="Carregando…" />}>
      <EventsHubContent />
    </Suspense>
  );
}
