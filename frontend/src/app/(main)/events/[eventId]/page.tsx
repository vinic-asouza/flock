'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Pencil } from 'lucide-react';
import { EntityDetailPageHeader } from '@/components/entity-detail';
import { Button } from '@/components/ui/Button';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { EventDetailView } from '@/components/events/EventDetailView';
import { EventEmptyState, EventStatusBadge } from '@/components/events/EventUi';
import { READER_TOOLTIP } from '@/components/events/constants';
import { useEventViewParams } from '@/components/events/useEventViewParams';
import { useAuth } from '@/context/AuthContext';
import apiService, { formatApiError } from '@/services/api';
import type { ChurchEvent } from '@/types';
import { getCongregationDisplayName } from '@/utils/congregation';

function EventDetailContent() {
  const params = useParams();
  const router = useRouter();
  const eventId = params.eventId as string;
  const { canEdit } = useAuth();
  const readOnly = canEdit === false;
  const { queryString } = useEventViewParams();
  const [loading, setLoading] = useState(true);
  const [event, setEvent] = useState<ChurchEvent | null>(null);
  const [congregations, setCongregations] = useState<Array<{ value: string; label: string }>>([]);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eventData, congregationsData] = await Promise.all([
        apiService.getEvent(eventId),
        apiService.listCongregations(),
      ]);
      setEvent(eventData);
      setCongregations(
        congregationsData.map((c: { id: string; name: string; abbreviation?: string | null }) => ({
          value: c.id,
          label: getCongregationDisplayName(c),
        }))
      );
    } catch (err) {
      toast.error(formatApiError(err));
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <PageLoadingState label="Carregando evento…" />;
  }

  if (!event) {
    return <EventEmptyState text="Evento não encontrado." />;
  }

  return (
    <div className="space-y-4">
      <EntityDetailPageHeader
        backHref={`/events${queryString}`}
        title={event.name}
        badge={<EventStatusBadge status={event.status} />}
        actions={
          !readOnly ? (
            <Button variant="secondary" className="min-h-11" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4 mr-2" />
              Editar
            </Button>
          ) : (
            <span title={READER_TOOLTIP} className="text-sm text-muted">
              Somente leitura
            </span>
          )
        }
      />
      <EventDetailView
        event={event}
        readOnly={readOnly}
        congregations={congregations}
        editOpen={editOpen}
        onEditOpenChange={setEditOpen}
        onDeleted={() => router.push(`/events${queryString}`)}
        onEventUpdated={setEvent}
      />
    </div>
  );
}

export default function EventDetailPage() {
  return (
    <Suspense fallback={<PageLoadingState label="Carregando…" />}>
      <EventDetailContent />
    </Suspense>
  );
}
