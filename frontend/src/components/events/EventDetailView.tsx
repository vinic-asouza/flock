'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Copy, Link2, MapPin, Power, Users } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { EntityDetailLayout, EntitySectionTitle } from '@/components/entity-detail';
import apiService, { formatApiError, getApiErrorStatus } from '@/services/api';
import type { ChurchEvent, EventPublicLink } from '@/types';
import { getCongregationDisplayName } from '@/utils/congregation';
import { EventFormModal } from './EventFormModal';
import { EventRegistrationsTab } from './EventRegistrationsTab';
import {
  CongregationBadge,
  EventStatusBadge,
  formatEventDateTime,
  formatSpots,
} from './EventUi';

const EVENT_TABS = [{ id: 'inscritos', label: 'Inscritos', panelId: 'inscritos-panel' }];

function PersonChip({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 py-1 pl-1 pr-3 ring-1 ring-inset ring-primary/10">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
        {initial}
      </span>
      <span className="truncate text-sm text-foreground">{name}</span>
    </span>
  );
}

export function EventDetailView({
  event: initialEvent,
  readOnly,
  congregations,
  onDeleted,
  editOpen,
  onEditOpenChange,
  addMode,
  onAddModeChange,
  onEventUpdated,
}: {
  event: ChurchEvent;
  readOnly: boolean;
  congregations: Array<{ value: string; label: string }>;
  onDeleted: () => void;
  editOpen: boolean;
  onEditOpenChange: (open: boolean) => void;
  addMode?: 'member' | 'guest' | null;
  onAddModeChange?: (mode: 'member' | 'guest' | null) => void;
  onEventUpdated?: (event: ChurchEvent) => void;
}) {
  const [event, setEvent] = useState(initialEvent);
  const [link, setLink] = useState<EventPublicLink | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);

  const publicEnrollmentAllowed =
    event.status === 'open' || event.status === 'in_progress';
  const organizers = (event.organizers || []).filter(Boolean) as Array<{ id: string; name: string }>;
  const spotsLabel = formatSpots(event);
  const isFull =
    event.capacity != null && (event.registration_count || 0) >= event.capacity;

  const applyRegistrationCount = useCallback((registrationCount: number) => {
    setEvent((prev) => {
      const capacity = prev.capacity ?? null;
      const spots_remaining =
        capacity == null ? null : Math.max(0, capacity - registrationCount);
      return {
        ...prev,
        registration_count: registrationCount,
        spots_remaining,
      };
    });
  }, []);

  const refreshEvent = useCallback(async () => {
    const next = await apiService.getEvent(event.id);
    setEvent(next);
    onEventUpdated?.(next);
    return next;
  }, [event.id, onEventUpdated]);

  const handleRegistrationsChanged = useCallback(
    async (registrationCount: number) => {
      // Atualiza o card de Vagas na hora (lista já reflete o total).
      applyRegistrationCount(registrationCount);
      try {
        await refreshEvent();
      } catch (err) {
        toast.error(formatApiError(err));
      }
    },
    [applyRegistrationCount, refreshEvent]
  );

  const loadLink = useCallback(async () => {
    try {
      const data = await apiService.getEventPublicLink(event.id);
      setLink(data);
    } catch (err) {
      if (getApiErrorStatus(err) === 404) setLink(null);
      else toast.error(formatApiError(err));
    }
  }, [event.id]);

  useEffect(() => {
    setEvent(initialEvent);
  }, [initialEvent.id]); // evita sobrescrever contagem fresca com prop stale do parent

  useEffect(() => {
    loadLink();
  }, [loadLink]);

  const createLink = async () => {
    try {
      setLinkBusy(true);
      const data = await apiService.createEventPublicLink(event.id);
      setLink(data);
      toast.success('Link público criado');
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLinkBusy(false);
    }
  };

  const toggleLink = async () => {
    if (!link) return;
    try {
      setLinkBusy(true);
      const data = await apiService.updateEventPublicLink(event.id, {
        is_active: !link.is_active,
      });
      setLink(data);
      toast.success(data.is_active ? 'Link ativado' : 'Link desativado');
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setLinkBusy(false);
    }
  };

  const copyLink = async () => {
    if (!link?.url) return;
    await navigator.clipboard.writeText(link.url);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 1500);
  };

  return (
    <>
      <EntityDetailLayout
        splitFrom="lg"
        aside={
          <section className="space-y-4">
            <EntitySectionTitle>Informações do evento</EntitySectionTitle>
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <EventStatusBadge status={event.status} />
                <CongregationBadge
                  congregation={event.congregations}
                  allCongregations={!event.congregation_id}
                />
              </div>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="mb-0.5 text-sm font-medium text-muted">Quando</dt>
                  <dd className="text-foreground">{formatEventDateTime(event.starts_at)}</dd>
                  {event.ends_at ? (
                    <dd className="text-muted">até {formatEventDateTime(event.ends_at)}</dd>
                  ) : null}
                </div>
                <div>
                  <dt className="mb-0.5 flex items-center gap-1.5 text-sm font-medium text-muted">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-500" />
                    Local
                  </dt>
                  <dd className="text-foreground">{event.location || '—'}</dd>
                  {event.congregations ? (
                    <dd className="text-muted">
                      {getCongregationDisplayName(event.congregations)}
                    </dd>
                  ) : null}
                </div>
                {event.groups?.name ? (
                  <div>
                    <dt className="mb-0.5 text-sm font-medium text-muted">Ministério responsável</dt>
                    <dd className="text-foreground">{event.groups.name}</dd>
                  </div>
                ) : null}
                {event.description ? (
                  <div>
                    <dt className="mb-0.5 text-sm font-medium text-muted">Descrição</dt>
                    <dd className="whitespace-pre-wrap text-foreground">{event.description}</dd>
                  </div>
                ) : null}
              </dl>
            </Card>

            <Card className="space-y-3">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Users className="h-4 w-4 text-brand-500" />
                Equipe
              </h3>
              <div className="flex flex-wrap gap-2">
                {event.responsible?.name ? (
                  <PersonChip name={`${event.responsible.name} (responsável)`} />
                ) : null}
                {organizers.map((o) => (
                  <PersonChip key={o.id} name={o.name} />
                ))}
              </div>
            </Card>

            <Card className="space-y-2">
              <h3 className="text-sm font-medium text-foreground">Vagas</h3>
              <div className="text-sm text-foreground">{spotsLabel}</div>
              {isFull ? (
                <Alert variant="warning" message="Vagas esgotadas." />
              ) : null}
            </Card>

            <Card className="space-y-3">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Link2 className="h-4 w-4 text-brand-500" />
                Link público
              </h3>
              {!publicEnrollmentAllowed ? (
                <p className="text-sm text-muted">
                  Disponível só com status Aberto ou Em andamento.
                </p>
              ) : null}
              {link ? (
                <div className="space-y-2">
                  <code className="block truncate rounded-lg bg-canvas px-3 py-2 text-xs text-foreground">
                    {link.url}
                  </code>
                  {!readOnly ? (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" className="min-h-11" onClick={copyLink}>
                        {linkCopied ? (
                          <Check className="h-4 w-4 mr-2" />
                        ) : (
                          <Copy className="h-4 w-4 mr-2" />
                        )}
                        Copiar
                      </Button>
                      <Button
                        variant="secondary"
                        className="min-h-11"
                        onClick={toggleLink}
                        isLoading={linkBusy}
                      >
                        <Power className="h-4 w-4 mr-2" />
                        {link.is_active ? 'Desativar' : 'Ativar'}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : !readOnly ? (
                <Button className="min-h-11" onClick={createLink} isLoading={linkBusy}>
                  Gerar link público
                </Button>
              ) : (
                <p className="text-sm text-muted">Nenhum link gerado.</p>
              )}
            </Card>
          </section>
        }
      >
        <Tabs
          tabs={EVENT_TABS}
          activeTab="inscritos"
          onTabChange={() => {}}
          ariaLabel="Conteúdo do evento"
        />
        <section
          id="inscritos-panel"
          role="tabpanel"
          aria-labelledby="inscritos-tab"
          tabIndex={0}
          className="space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
        >
          <EventRegistrationsTab
            event={event}
            readOnly={readOnly}
            addMode={addMode}
            onAddModeChange={onAddModeChange}
            onChanged={handleRegistrationsChanged}
          />
        </section>
      </EntityDetailLayout>

      <EventFormModal
        open={editOpen}
        onClose={() => onEditOpenChange(false)}
        event={event}
        congregations={congregations}
        onSaved={async () => {
          await refreshEvent();
          await loadLink();
        }}
        onDeleted={onDeleted}
      />
    </>
  );
}
