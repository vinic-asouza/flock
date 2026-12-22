'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  ExternalLink,
  Eye,
  MessageCircle,
  Search,
  Trash2,
  User,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Pagination } from '@/components/common/Pagination';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { Select } from '@/components/ui/Select';
import { useMemberOptions } from '@/hooks/useMemberOptions';
import {
  getStackedListPosition,
  STACKED_LIST_POSITION_CLASSES,
} from '@/lib/stackedListPosition';
import apiService, { formatApiError } from '@/services/api';
import type { ChurchEvent, EventCustomAnswers, EventRegistration } from '@/types';
import { formatPhone, maskPhoneInput } from '@/utils';
import { getNameInitials } from '@/utils/getNameInitials';
import { getCongregationDisplayName } from '@/utils/congregation';
import {
  EventCustomAnswersFields,
  formatCustomAnswerValue,
} from './EventCustomAnswersFields';

const REGISTRATIONS_PER_PAGE = 8;

function formatBirthDate(value?: string | null) {
  if (!value) return '—';
  const [year, month, day] = value.split('T')[0].split('-');
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function maskBirthDate(value?: string | null) {
  if (!value) return '—';
  const year = value.split('T')[0].split('-')[0];
  return year ? `••/••/${year}` : '—';
}

function maskAge(age?: number | null) {
  return age == null ? '—' : '•• anos';
}

function ProfileAvatar({ name, kind }: { name: string; kind: 'member' | 'guest' }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
        kind === 'member' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700'
      }`}
      aria-hidden
    >
      {getNameInitials(name)}
    </span>
  );
}

function RegistrationKindBadge({ kind }: { kind: EventRegistration['kind'] }) {
  if (kind === 'member') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <UserRound className="h-3 w-3" />
        Membro
      </span>
    );
  }
  if (kind === 'guest') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-600/20">
        <User className="h-3 w-3" />
        Convidado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
      Possível membro
    </span>
  );
}

function WhatsAppLink({
  whatsapp,
  masked = false,
}: {
  whatsapp?: string | null;
  masked?: boolean;
}) {
  if (!whatsapp) return null;
  if (masked || whatsapp.includes('*')) {
    return (
      <span className="inline-flex items-center gap-1 text-xs leading-tight text-muted">
        <MessageCircle className="h-3.5 w-3.5 shrink-0" />
        {whatsapp}
      </span>
    );
  }
  const digits = whatsapp.replace(/\D/g, '');
  if (!digits) return null;
  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs leading-tight text-muted transition-colors hover:text-green-600"
    >
      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
      {formatPhone(whatsapp)}
    </a>
  );
}

function ContactLine({
  whatsapp,
  email,
  birth,
  age,
  congregation,
  masked = false,
}: {
  whatsapp?: string | null;
  email?: string | null;
  birth?: string | null;
  age?: number | null;
  congregation?: { id: string; name: string; abbreviation?: string | null } | null;
  masked?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted">
      <WhatsAppLink whatsapp={whatsapp} masked={masked} />
      {email && !masked ? <span className="truncate">{email}</span> : null}
      <span>nasc. {masked ? maskBirthDate(birth) : formatBirthDate(birth)}</span>
      <span>{masked ? maskAge(age) : `${age ?? '—'} anos`}</span>
      {congregation ? <span>{getCongregationDisplayName(congregation)}</span> : null}
    </div>
  );
}

function MatchSignal({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        ok
          ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
          : 'bg-canvas text-muted ring-primary/10'
      }`}
    >
      {ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
      {label}
    </span>
  );
}

function QueueReviewCard({
  item,
  readOnly,
  onLinkMember,
  onKeepGuest,
  onDismiss,
}: {
  item: EventRegistration;
  readOnly: boolean;
  onLinkMember: (candidateId: string) => Promise<void>;
  onKeepGuest: () => Promise<void>;
  onDismiss: () => Promise<void>;
}) {
  const candidates = item.queue_candidates || [];
  const [selectedId, setSelectedId] = useState(candidates[0]?.id || '');
  const selected = candidates.find((c) => c.id === selectedId) || candidates[0];
  const selectedAlreadyEnrolled = Boolean(selected?.already_enrolled);

  return (
    <Card className="space-y-2 border-amber-200 bg-amber-50/50">
      <div className="flex flex-wrap items-center gap-2">
        <RegistrationKindBadge kind="possible_member" />
        <div className="text-sm font-medium text-foreground">
          {item.display_name || item.full_name}
        </div>
      </div>
      <ContactLine
        whatsapp={item.whatsapp_masked || item.whatsapp}
        email={item.email}
        birth={item.birth_date}
        age={item.age}
        masked
      />
      {candidates.length === 0 ? (
        <p className="text-xs text-muted">Nenhum candidato no rol para vincular.</p>
      ) : (
        <div className="space-y-1.5">
          {candidates.map((candidate) => {
            const isSelected = selected?.id === candidate.id;
            const selectable = candidates.length > 1;
            return (
              <div
                key={candidate.id}
                role={selectable ? 'button' : undefined}
                tabIndex={selectable ? 0 : undefined}
                onClick={selectable ? () => setSelectedId(candidate.id) : undefined}
                onKeyDown={
                  selectable
                    ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedId(candidate.id);
                        }
                      }
                    : undefined
                }
                className={`rounded-md px-0 py-0.5 ${
                  selectable
                    ? `cursor-pointer ${
                        isSelected ? 'bg-white/70 px-2 py-1 ring-1 ring-inset ring-primary/25' : ''
                      }`
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-sm font-medium text-foreground">{candidate.name}</div>
                  {candidate.already_enrolled ? (
                    <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                      Já no evento
                    </span>
                  ) : null}
                </div>
                <ContactLine
                  whatsapp={candidate.whatsapp_masked || candidate.whatsapp}
                  email={candidate.email}
                  birth={candidate.birth}
                  age={candidate.age}
                  congregation={candidate.congregation}
                  masked
                />
                <div className="mt-1 flex flex-wrap gap-1">
                  <MatchSignal ok={Boolean(candidate.signals?.N)} label="Nome" />
                  <MatchSignal ok={Boolean(candidate.signals?.W)} label="WhatsApp" />
                  <MatchSignal ok={Boolean(candidate.signals?.D)} label="Nascimento" />
                </div>
              </div>
            );
          })}
        </div>
      )}
      {selectedAlreadyEnrolled ? (
        <p className="text-xs text-amber-900">
          Este membro já está inscrito. Remova a inscrição da fila ou mantenha como convidado se
          for outra pessoa.
        </p>
      ) : null}
      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {selectedAlreadyEnrolled ? (
            <Button className="min-h-11" onClick={onDismiss}>
              Remover da fila
            </Button>
          ) : selected ? (
            <Button className="min-h-11" onClick={() => onLinkMember(selected.id)}>
              Vincular membro
            </Button>
          ) : null}
          <Button variant="secondary" className="min-h-11" onClick={onKeepGuest}>
            Manter convidado
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Users; children: ReactNode }) {
  return (
    <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
      <Icon className="h-4 w-4 text-muted" aria-hidden />
      <span>{children}</span>
    </h3>
  );
}

export function EventRegistrationsTab({
  event,
  readOnly,
  addMode: controlledAddMode,
  onAddModeChange,
  onChanged,
}: {
  event: ChurchEvent;
  readOnly: boolean;
  addMode?: 'member' | 'guest' | null;
  onAddModeChange?: (mode: 'member' | 'guest' | null) => void;
  /** Chamado após mutações; recebe o total atual de inscrições (inclui fila). */
  onChanged?: (registrationCount: number) => void | Promise<void>;
}) {
  const customFields = event.custom_fields || [];
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberId, setMemberId] = useState('');
  const [memberLabel, setMemberLabel] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestWhatsapp, setGuestWhatsapp] = useState('');
  const [guestBirth, setGuestBirth] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [customAnswers, setCustomAnswers] = useState<EventCustomAnswers>({});
  const [internalAddMode, setInternalAddMode] = useState<'member' | 'guest' | null>(null);
  const addMode = controlledAddMode !== undefined ? controlledAddMode : internalAddMode;
  const setAddMode = onAddModeChange ?? setInternalAddMode;
  const [detailItem, setDetailItem] = useState<EventRegistration | null>(null);
  const [addError, setAddError] = useState('');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const { options: memberOptionsData, setSearch } = useMemberOptions({
    congregationId: event.congregation_id,
    enabled: !readOnly && addMode === 'member',
  });

  const isFull = event.capacity != null && (event.registration_count ?? 0) >= event.capacity;

  const enrolledMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const row of registrations) {
      if (row.kind === 'member' && row.member_id) ids.add(row.member_id);
    }
    return ids;
  }, [registrations]);

  const takenWhatsapps = useMemo(() => {
    const digits = new Set<string>();
    for (const row of registrations) {
      const value = (row.whatsapp || row.member?.whatsapp || '').replace(/\D/g, '');
      if (value.length >= 10) digits.add(value);
    }
    return digits;
  }, [registrations]);

  const memberAlreadyEnrolled = Boolean(memberId && enrolledMemberIds.has(memberId));
  const guestDigits = guestWhatsapp.replace(/\D/g, '');
  const guestWhatsappTaken = guestDigits.length >= 10 && takenWhatsapps.has(guestDigits);

  const memberSelectOptions = useMemo(() => {
    const base = memberOptionsData.map((member) => ({
      value: member.id,
      label: enrolledMemberIds.has(member.id) ? `${member.name} · Já inscrito` : member.name,
    }));
    if (memberId && !base.some((option) => option.value === memberId)) {
      const label = memberLabel || 'Membro selecionado';
      base.unshift({
        value: memberId,
        label: enrolledMemberIds.has(memberId) ? `${label} · Já inscrito` : label,
      });
    }
    return base;
  }, [memberOptionsData, memberId, memberLabel, enrolledMemberIds]);

  const load = useCallback(async (): Promise<EventRegistration[] | null> => {
    try {
      setLoading(true);
      const firstPage = await apiService.listEventRegistrations(event.id, { page: 1, limit: 100 });
      const listed = [...(firstPage.queue || []), ...(firstPage.data || [])];
      let pagination = firstPage.pagination;
      let currentPage = 1;

      while (pagination?.hasNextPage && currentPage < (pagination.totalPages || currentPage)) {
        currentPage += 1;
        const next = await apiService.listEventRegistrations(event.id, {
          page: currentPage,
          limit: 100,
        });
        listed.push(...(next.data || []));
        pagination = next.pagination;
      }

      setRegistrations(listed);
      return listed;
    } catch (error) {
      toast.error(formatApiError(error));
      return null;
    } finally {
      setLoading(false);
    }
  }, [event.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshAll = async () => {
    const listed = await load();
    if (listed) await onChanged?.(listed.length);
  };

  const queue = registrations.filter((r) => r.kind === 'possible_member');
  const others = registrations.filter((r) => r.kind !== 'possible_member');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return others;
    const digits = q.replace(/\D/g, '');
    return others.filter((item) => {
      const name =
        item.kind === 'member'
          ? item.member?.name || item.display_name || ''
          : item.full_name || item.display_name || '';
      const contact = item.whatsapp || item.member?.whatsapp || '';
      return (
        name.toLowerCase().includes(q) ||
        (digits.length >= 3 && contact.replace(/\D/g, '').includes(digits))
      );
    });
  }, [others, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / REGISTRATIONS_PER_PAGE));
  const paged = useMemo(() => {
    const start = (page - 1) * REGISTRATIONS_PER_PAGE;
    return filtered.slice(start, start + REGISTRATIONS_PER_PAGE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [others.length, query]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const resetAddForm = useCallback(() => {
    setMemberId('');
    setMemberLabel('');
    setAddError('');
    setGuestName('');
    setGuestWhatsapp('');
    setGuestBirth('');
    setGuestEmail('');
    setCustomAnswers({});
    setSearch('');
  }, [setSearch]);

  useEffect(() => {
    if (addMode) {
      resetAddForm();
    }
  }, [addMode, resetAddForm]);

  const closeAddModal = () => {
    setAddMode(null);
    resetAddForm();
  };

  const handleRemove = async (id: string) => {
    if (!window.confirm('Remover esta inscrição?')) return;
    try {
      await apiService.deleteEventRegistration(id);
      toast.success('Inscrição removida');
      if (detailItem?.id === id) setDetailItem(null);
      await refreshAll();
    } catch (error) {
      toast.error(formatApiError(error));
    }
  };

  const guestMissingHints: string[] = [];
  if (guestName.trim().length < 2) guestMissingHints.push('nome');
  if (guestDigits.length < 10) guestMissingHints.push('WhatsApp');
  if (!guestBirth) guestMissingHints.push('nascimento');
  const guestCanSubmit = guestMissingHints.length === 0 && !guestWhatsappTaken && !isFull;

  const detailName = detailItem
    ? detailItem.kind === 'member'
      ? detailItem.member?.name || detailItem.display_name || 'Membro'
      : detailItem.full_name || detailItem.display_name || 'Convidado'
    : '';

  return (
    <div className="space-y-4">
      {!readOnly && isFull ? (
        <Alert
          variant="warning"
          message="O evento está lotado. Aumente a capacidade para adicionar novos inscritos."
        />
      ) : null}

      {loading ? (
        <Card>
          <PageLoadingState label="Carregando inscritos…" className="py-10" />
        </Card>
      ) : (
        <>
          {queue.length > 0 ? (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-foreground">Para revisar</h3>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800 ring-1 ring-inset ring-amber-600/20">
                  {queue.length} possível{queue.length === 1 ? ' membro' : ' membros'}
                </span>
              </div>
              {queue.map((item) => (
                <QueueReviewCard
                  key={item.id}
                  item={item}
                  readOnly={readOnly}
                  onLinkMember={async (candidateId) => {
                    try {
                      await apiService.resolveEventRegistration(item.id, {
                        action: 'link_member',
                        member_id: candidateId,
                      });
                      toast.success('Vinculado ao membro');
                      await refreshAll();
                    } catch (error) {
                      toast.error(formatApiError(error));
                    }
                  }}
                  onDismiss={async () => {
                    if (!window.confirm('Remover esta inscrição?')) return;
                    try {
                      await apiService.deleteEventRegistration(item.id);
                      toast.success('Inscrição removida da fila');
                      await refreshAll();
                    } catch (error) {
                      toast.error(formatApiError(error));
                    }
                  }}
                  onKeepGuest={async () => {
                    try {
                      await apiService.resolveEventRegistration(item.id, {
                        action: 'keep_guest',
                      });
                      toast.success('Mantido como convidado');
                      await refreshAll();
                    } catch (error) {
                      toast.error(formatApiError(error));
                    }
                  }}
                />
              ))}
            </section>
          ) : null}

          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SectionTitle icon={Users}>Inscritos ({others.length})</SectionTitle>
              {others.length > 0 ? (
                <div className="w-full min-w-0 sm:max-w-sm">
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por nome ou WhatsApp"
                    className="h-11 min-h-11 text-sm"
                    aria-label="Buscar inscritos"
                    icon={<Search className="h-4 w-4" />}
                  />
                </div>
              ) : null}
            </div>
            {others.length === 0 ? (
              <Card className="py-10 text-center">
                <Users className="mx-auto mb-2 h-10 w-10 text-gray-300" aria-hidden />
                <p className="text-sm text-muted">Nenhum inscrito ainda.</p>
                {!readOnly ? (
                  <p className="mt-1 text-xs text-muted">
                    Adicione um membro ou convidado, ou compartilhe o link público.
                  </p>
                ) : null}
              </Card>
            ) : filtered.length === 0 ? (
              <Card className="py-8 text-center">
                <p className="text-sm text-muted">Nenhum inscrito corresponde à busca.</p>
              </Card>
            ) : (
              <div className="space-y-4">
                <ul className="flex flex-col">
                  {paged.map((item, index) => {
                    const name =
                      item.kind === 'member'
                        ? item.member?.name || item.display_name || 'Membro'
                        : item.full_name || item.display_name || 'Convidado';
                    const contact = readOnly
                      ? item.whatsapp_masked ||
                        item.member?.whatsapp_masked ||
                        item.whatsapp ||
                        item.member?.whatsapp ||
                        null
                      : item.whatsapp || item.member?.whatsapp || null;
                    const linkedMemberId =
                      item.kind === 'member' ? item.member?.id || item.member_id : null;
                    const position = getStackedListPosition(index, paged.length);

                    return (
                      <li
                        key={item.id}
                        className={`group flex items-center justify-between gap-3 bg-white px-4 py-3 transition-colors hover:bg-accent-50/40 ${STACKED_LIST_POSITION_CLASSES[position]}`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <ProfileAvatar
                            name={name}
                            kind={item.kind === 'member' ? 'member' : 'guest'}
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-medium text-foreground">
                                {name}
                              </span>
                              <RegistrationKindBadge kind={item.kind} />
                            </div>
                            <WhatsAppLink whatsapp={contact} masked={readOnly} />
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-accent-50 hover:text-primary sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                            title="Ver detalhes do inscrito"
                            aria-label={`Ver detalhes de ${name}`}
                            onClick={() => setDetailItem(item)}
                          >
                            <Eye size={18} />
                          </button>
                          {linkedMemberId ? (
                            <a
                              href={`/members/${linkedMemberId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-accent-50 hover:text-primary sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                              title="Ir para página do membro"
                              aria-label={`Ir para página de ${name}`}
                            >
                              <ExternalLink size={18} />
                            </a>
                          ) : null}
                          {!readOnly ? (
                            <button
                              type="button"
                              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                              title="Remover inscrição"
                              aria-label={`Remover inscrição de ${name}`}
                              onClick={() => handleRemove(item.id)}
                            >
                              <Trash2 size={18} />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
              </div>
            )}
          </div>
        </>
      )}

      <Modal
        isOpen={addMode === 'member'}
        onClose={closeAddModal}
        title="Adicionar membro"
        footer={
          <div className="flex justify-end gap-2 p-4 sm:p-6">
            <Button variant="secondary" className="min-h-11" onClick={closeAddModal} disabled={saving}>
              Cancelar
            </Button>
            <Button
              className="min-h-11"
              disabled={!memberId || memberAlreadyEnrolled || isFull || saving}
              isLoading={saving}
              onClick={async () => {
                try {
                  setSaving(true);
                  await apiService.createEventRegistration(event.id, {
                    type: 'member',
                    member_id: memberId,
                    custom_answers: customAnswers,
                  });
                  toast.success('Membro inscrito');
                  closeAddModal();
                  await refreshAll();
                } catch (error) {
                  const message = formatApiError(error);
                  setAddError(message);
                  toast.error(message);
                } finally {
                  setSaving(false);
                }
              }}
            >
              Salvar
            </Button>
          </div>
        }
      >
        <div className="space-y-4 p-4 sm:p-6">
          <Select
            label="Membro"
            value={memberId}
            onChange={(value) => {
              setMemberId(value);
              setAddError('');
              const match = memberOptionsData.find((m) => m.id === value);
              setMemberLabel(match?.name || '');
            }}
            options={memberSelectOptions}
            searchable
            onSearchChange={setSearch}
            placeholder="Digite para buscar…"
          />
          {memberAlreadyEnrolled ? (
            <p className="text-sm text-amber-800">Este membro já está inscrito neste evento.</p>
          ) : addError ? (
            <p className="text-sm text-red-600">{addError}</p>
          ) : null}
          <EventCustomAnswersFields
            fields={customFields}
            answers={customAnswers}
            onChange={setCustomAnswers}
          />
        </div>
      </Modal>

      <Modal
        isOpen={addMode === 'guest'}
        onClose={closeAddModal}
        title="Adicionar convidado"
        footer={
          <div className="flex justify-end gap-2 p-4 sm:p-6">
            <Button variant="secondary" className="min-h-11" onClick={closeAddModal} disabled={saving}>
              Cancelar
            </Button>
            <Button
              className="min-h-11"
              disabled={!guestCanSubmit || saving}
              isLoading={saving}
              onClick={async () => {
                try {
                  setSaving(true);
                  await apiService.createEventRegistration(event.id, {
                    type: 'guest',
                    full_name: guestName,
                    whatsapp: guestDigits,
                    birth_date: guestBirth,
                    email: guestEmail.trim() || undefined,
                    custom_answers: customAnswers,
                  });
                  toast.success('Convidado inscrito');
                  closeAddModal();
                  await refreshAll();
                } catch (error) {
                  toast.error(formatApiError(error));
                } finally {
                  setSaving(false);
                }
              }}
            >
              Salvar
            </Button>
          </div>
        }
      >
        <div className="space-y-4 p-4 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Nome"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="text-base"
            />
            <Input
              label="WhatsApp"
              value={guestWhatsapp}
              onChange={(e) => setGuestWhatsapp(maskPhoneInput(e.target.value))}
              className={`text-base ${
                guestWhatsappTaken
                  ? '!border-red-500 focus:!border-red-500 focus:!ring-red-500/20'
                  : ''
              }`}
              inputMode="tel"
              autoComplete="tel"
              placeholder="(11) 99999-9999"
              aria-invalid={guestWhatsappTaken || undefined}
            />
            <Input
              label="Nascimento *"
              type="date"
              value={guestBirth}
              onChange={(e) => setGuestBirth(e.target.value)}
              className="text-base"
              max={new Date().toISOString().slice(0, 10)}
            />
            <Input
              label="E-mail (opcional)"
              type="email"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              className="text-base"
            />
          </div>
          {guestWhatsappTaken ? (
            <p className="text-sm text-red-600">Já existe um inscrito com este WhatsApp.</p>
          ) : guestMissingHints.length > 0 ? (
            <p className="text-sm text-amber-800">
              Preencha {guestMissingHints.join(', ')} para adicionar o convidado.
            </p>
          ) : null}
          <EventCustomAnswersFields
            fields={customFields}
            answers={customAnswers}
            onChange={setCustomAnswers}
          />
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title="Detalhe do inscrito"
        footer={
          <div className="flex flex-wrap justify-between gap-2 p-4 sm:p-6">
            {!readOnly && detailItem ? (
              <Button
                variant="danger"
                className="min-h-11"
                onClick={() => handleRemove(detailItem.id)}
              >
                Remover inscrição
              </Button>
            ) : (
              <span />
            )}
            <Button
              variant="secondary"
              className="min-h-11 ml-auto"
              onClick={() => setDetailItem(null)}
            >
              Fechar
            </Button>
          </div>
        }
      >
        {detailItem ? (
          <div className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold text-foreground">{detailName}</span>
              <RegistrationKindBadge kind={detailItem.kind} />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-medium text-foreground">Dados</h4>
              <ContactLine
                whatsapp={
                  readOnly
                    ? detailItem.whatsapp_masked ||
                      detailItem.member?.whatsapp_masked ||
                      detailItem.whatsapp ||
                      detailItem.member?.whatsapp
                    : detailItem.whatsapp || detailItem.member?.whatsapp
                }
                email={detailItem.email}
                birth={detailItem.birth_date || detailItem.member?.birth}
                age={detailItem.age ?? detailItem.member?.age}
                congregation={detailItem.member?.congregations || null}
                masked={readOnly}
              />
            </div>
            {customFields.length > 0 ? (
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-foreground">Campos da inscrição</h4>
                <dl className="space-y-2">
                  {customFields.map((field) => (
                    <div
                      key={field.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 border-b border-primary/10 pb-2 text-sm"
                    >
                      <dt className="text-muted">{field.label}</dt>
                      <dd className="font-medium text-foreground">
                        {formatCustomAnswerValue(field, detailItem.custom_answers?.[field.id])}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
