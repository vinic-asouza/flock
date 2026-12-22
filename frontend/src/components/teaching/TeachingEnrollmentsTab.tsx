'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  ExternalLink,
  MessageCircle,
  Search,
  Trash2,
  User,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Pagination } from '@/components/common/Pagination';
import { MemberCardCompact } from '@/components/reports/MemberCardCompact';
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
import type { TeachingClass, TeachingEnrollment } from '@/types';
import { formatPhone, maskPhoneInput } from '@/utils';
import { getNameInitials } from '@/utils/getNameInitials';
import { getCongregationDisplayName } from '@/utils/congregation';

const ENROLLMENTS_PER_PAGE = 8;

function formatBirthDate(value?: string | null) {
  if (!value) return '—';
  const [year, month, day] = value.split('-');
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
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

function EnrollmentKindBadge({ kind }: { kind: TeachingEnrollment['kind'] }) {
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

function EnrollmentWhatsAppLink({
  whatsapp,
  compact = false,
}: {
  whatsapp?: string | null;
  compact?: boolean;
}) {
  if (!whatsapp) return null;
  const digits = whatsapp.replace(/\D/g, '');
  if (!digits) return null;

  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 text-xs leading-tight text-muted transition-colors hover:text-green-600 ${
        compact ? '' : 'min-h-11 sm:min-h-0'
      }`}
      onClick={(event) => event.stopPropagation()}
    >
      <MessageCircle className="h-3.5 w-3.5 shrink-0" />
      {formatPhone(whatsapp)}
    </a>
  );
}

function QueueContactLine({
  whatsapp,
  email,
  birth,
  age,
  congregation,
}: {
  whatsapp?: string | null;
  email?: string | null;
  birth?: string | null;
  age?: number | null;
  congregation?: {
    id: string;
    name: string;
    abbreviation?: string | null;
  } | null;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted">
      <EnrollmentWhatsAppLink whatsapp={whatsapp} compact />
      {email ? <span className="truncate">{email}</span> : null}
      <span>nasc. {formatBirthDate(birth)}</span>
      <span>{age ?? '—'} anos</span>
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
  onDismissQueue,
}: {
  item: TeachingEnrollment;
  readOnly: boolean;
  onLinkMember: (candidateId: string) => Promise<void>;
  onKeepGuest: () => Promise<void>;
  onDismissQueue: () => Promise<void>;
}) {
  const candidates =
    item.queue_candidates ||
    (item as { candidates?: TeachingEnrollment['queue_candidates'] }).candidates ||
    [];
  const [selectedId, setSelectedId] = useState(candidates[0]?.id || '');
  const selected = candidates.find((candidate) => candidate.id === selectedId) || candidates[0];
  const selectedAlreadyEnrolled = Boolean(selected?.already_enrolled);

  return (
    <Card className="space-y-2 border-amber-200 bg-amber-50/50">
      <div className="flex flex-wrap items-center gap-2">
        <EnrollmentKindBadge kind="possible_member" />
        <div className="text-sm font-medium text-foreground">
          {item.display_name || item.full_name}
        </div>
      </div>
      <QueueContactLine
        whatsapp={item.whatsapp}
        email={item.email}
        birth={item.birth_date}
        age={item.age}
      />
      {candidates.length === 0 ? (
        <p className="text-xs text-muted">Nenhum candidato no rol para vincular.</p>
      ) : (
        <div className="space-y-1.5">
          {candidates.map((candidate) => {
            const isSelected = selected?.id === candidate.id;
            return (
              <div
                key={candidate.id}
                role={candidates.length > 1 ? 'button' : undefined}
                tabIndex={candidates.length > 1 ? 0 : undefined}
                onClick={
                  candidates.length > 1 ? () => setSelectedId(candidate.id) : undefined
                }
                onKeyDown={
                  candidates.length > 1
                    ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedId(candidate.id);
                        }
                      }
                    : undefined
                }
                className={`rounded-md px-0 py-0.5 ${
                  candidates.length > 1
                    ? `cursor-pointer ${
                        isSelected
                          ? 'bg-white/70 px-2 py-1 ring-1 ring-inset ring-primary/25'
                          : ''
                      }`
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-sm font-medium text-foreground">{candidate.name}</div>
                  {candidate.already_enrolled ? (
                    <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                      Já na turma
                    </span>
                  ) : null}
                </div>
                <QueueContactLine
                  whatsapp={candidate.whatsapp || candidate.whatsapp_masked}
                  email={candidate.email}
                  birth={candidate.birth}
                  age={candidate.age}
                  congregation={candidate.congregation}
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
          Este membro já está inscrito. Remova a inscrição da fila ou mantenha como
          convidado se for outra pessoa.
        </p>
      ) : null}
      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {selectedAlreadyEnrolled ? (
            <Button className="min-h-11" onClick={onDismissQueue}>
              Remover da fila
            </Button>
          ) : selected ? (
            <Button className="min-h-11" onClick={() => onLinkMember(selected.id)}>
              Vincular membro
            </Button>
          ) : null}
          <Button variant="secondary" className="min-h-11" onClick={onKeepGuest}>
            Manter Convidado
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: typeof Users;
  children: ReactNode;
}) {
  return (
    <h3 className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
      <Icon className="h-4 w-4 text-muted" aria-hidden />
      <span>{children}</span>
    </h3>
  );
}

export function TeachingEnrollmentsTab({
  teachingClass,
  readOnly,
  addMode: controlledAddMode,
  onAddModeChange,
}: {
  teachingClass: TeachingClass;
  readOnly: boolean;
  addMode?: 'member' | 'guest' | null;
  onAddModeChange?: (mode: 'member' | 'guest' | null) => void;
}) {
  const [enrollments, setEnrollments] = useState<TeachingEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberId, setMemberId] = useState('');
  const [memberLabel, setMemberLabel] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestWhatsapp, setGuestWhatsapp] = useState('');
  const [guestBirth, setGuestBirth] = useState('');
  const [internalAddMode, setInternalAddMode] = useState<'member' | 'guest' | null>(null);
  const addMode = controlledAddMode !== undefined ? controlledAddMode : internalAddMode;
  const setAddMode = onAddModeChange ?? setInternalAddMode;
  const [memberLinkError, setMemberLinkError] = useState('');
  const [saving, setSaving] = useState(false);
  const [enrollmentsPage, setEnrollmentsPage] = useState(1);
  const [enrollmentQuery, setEnrollmentQuery] = useState('');
  const { options: memberOptionsData, setSearch } = useMemberOptions({
    congregationId: teachingClass.congregation_id,
    enabled: !readOnly && addMode === 'member',
  });

  const enrolledMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const row of enrollments) {
      if (row.kind === 'member' && row.member_id && !row.removed_at) ids.add(row.member_id);
    }
    return ids;
  }, [enrollments]);

  const takenWhatsapps = useMemo(() => {
    const digits = new Set<string>();
    for (const row of enrollments) {
      if (row.removed_at) continue;
      const value = (row.whatsapp || row.member?.whatsapp || '').replace(/\D/g, '');
      if (value.length >= 10) digits.add(value);
    }
    return digits;
  }, [enrollments]);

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

  const loadEnrollments = useCallback(async () => {
    try {
      setLoading(true);
      const firstPage = await apiService.listTeachingEnrollments(teachingClass.id, {
        page: 1,
        limit: 100,
      });
      const listed = [...(firstPage.queue || []), ...(firstPage.data || [])];
      let pagination = firstPage.pagination;
      let page = 1;

      while (pagination?.hasNextPage && page < (pagination.totalPages || page)) {
        page += 1;
        const next = await apiService.listTeachingEnrollments(teachingClass.id, {
          page,
          limit: 100,
        });
        listed.push(...(next.data || []));
        pagination = next.pagination;
      }

      setEnrollments(listed);
    } catch (error) {
      toast.error(formatApiError(error));
    } finally {
      setLoading(false);
    }
  }, [teachingClass.id]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  const queue = enrollments.filter((enrollment) => enrollment.kind === 'possible_member');
  const others = enrollments.filter((enrollment) => enrollment.kind !== 'possible_member');

  const filteredEnrollments = useMemo(() => {
    const query = enrollmentQuery.trim().toLowerCase();
    if (!query) return others;
    const digits = query.replace(/\D/g, '');

    return others.filter((item) => {
      const name =
        item.kind === 'member'
          ? item.member?.name || item.display_name || ''
          : item.full_name || item.display_name || '';
      const contact = item.whatsapp || item.member?.whatsapp || '';
      return (
        name.toLowerCase().includes(query) ||
        (digits.length >= 3 && contact.replace(/\D/g, '').includes(digits))
      );
    });
  }, [others, enrollmentQuery]);

  const enrollmentsTotalPages = Math.max(
    1,
    Math.ceil(filteredEnrollments.length / ENROLLMENTS_PER_PAGE)
  );
  const pagedEnrollments = useMemo(() => {
    const start = (enrollmentsPage - 1) * ENROLLMENTS_PER_PAGE;
    return filteredEnrollments.slice(start, start + ENROLLMENTS_PER_PAGE);
  }, [filteredEnrollments, enrollmentsPage]);

  useEffect(() => {
    setEnrollmentsPage(1);
  }, [others.length, enrollmentQuery]);

  useEffect(() => {
    if (enrollmentsPage > enrollmentsTotalPages) {
      setEnrollmentsPage(enrollmentsTotalPages);
    }
  }, [enrollmentsPage, enrollmentsTotalPages]);

  const resetAddForm = useCallback(() => {
    setMemberId('');
    setMemberLabel('');
    setMemberLinkError('');
    setGuestName('');
    setGuestWhatsapp('');
    setGuestBirth('');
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

  const guestMissingHints: string[] = [];
  if (guestName.trim().length < 2) guestMissingHints.push('nome');
  if (guestDigits.length < 10) guestMissingHints.push('WhatsApp');
  if (!guestBirth) guestMissingHints.push('nascimento');
  const guestCanSubmit = guestMissingHints.length === 0 && !guestWhatsappTaken;

  return (
    <div className="space-y-4">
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
                      const result = await apiService.resolveTeachingEnrollment(item.id, {
                        action: 'link_member',
                        member_id: candidateId,
                      });
                      toast.success(
                        result?.already_enrolled
                          ? 'Este membro já estava na turma. A inscrição da fila foi encerrada.'
                          : 'Vinculado ao membro'
                      );
                      await loadEnrollments();
                    } catch (error) {
                      toast.error(formatApiError(error));
                    }
                  }}
                  onDismissQueue={async () => {
                    try {
                      await apiService.deleteTeachingEnrollment(item.id);
                      toast.success('Inscrição removida da fila');
                      await loadEnrollments();
                    } catch (error) {
                      toast.error(formatApiError(error));
                    }
                  }}
                  onKeepGuest={async () => {
                    try {
                      await apiService.resolveTeachingEnrollment(item.id, {
                        action: 'keep_guest',
                      });
                      toast.success('Mantido como convidado');
                      await loadEnrollments();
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
                    value={enrollmentQuery}
                    onChange={(event) => setEnrollmentQuery(event.target.value)}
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
            ) : filteredEnrollments.length === 0 ? (
              <Card className="py-8 text-center">
                <p className="text-sm text-muted">Nenhum inscrito corresponde à busca.</p>
              </Card>
            ) : (
              <div className="space-y-4">
                <ul className="flex flex-col">
                  {pagedEnrollments.map((item, index) => {
                    const name =
                      item.kind === 'member'
                        ? item.member?.name || item.display_name || 'Membro'
                        : item.full_name || item.display_name || 'Convidado';
                    const contact = item.whatsapp || item.member?.whatsapp || null;
                    const linkedMemberId = item.member?.id || item.member_id;
                    const position = getStackedListPosition(index, pagedEnrollments.length);

                    const removeButton = !readOnly ? (
                      <button
                        type="button"
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                        title="Remover inscrição"
                        aria-label={`Remover inscrição de ${name}`}
                        onClick={async () => {
                          try {
                            await apiService.deleteTeachingEnrollment(item.id);
                            toast.success('Inscrição removida');
                            await loadEnrollments();
                          } catch (error) {
                            toast.error(formatApiError(error));
                          }
                        }}
                      >
                        <Trash2 size={18} />
                      </button>
                    ) : null;

                    if (item.kind === 'member' && item.member) {
                      return (
                        <li key={item.id} className="group min-w-0">
                          <MemberCardCompact
                            listPosition={position}
                            leading={<ProfileAvatar name={name} kind="member" />}
                            member={{
                              id: item.member.id,
                              name: item.member.name,
                              birth: item.member.birth || item.birth_date || null,
                              active: true,
                              congregation: item.member.congregations || null,
                              whatsapp: item.member.whatsapp || item.whatsapp || null,
                              email: item.email || null,
                            }}
                            actions={
                              <>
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
                                {removeButton}
                              </>
                            }
                          />
                        </li>
                      );
                    }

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
                              <EnrollmentKindBadge kind={item.kind} />
                            </div>
                            <EnrollmentWhatsAppLink whatsapp={contact} />
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {item.kind === 'member' && linkedMemberId ? (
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
                          {removeButton}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <Pagination
                  page={enrollmentsPage}
                  totalPages={enrollmentsTotalPages}
                  onPageChange={setEnrollmentsPage}
                />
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
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={closeAddModal}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              className="min-h-11"
              disabled={!memberId || memberAlreadyEnrolled || saving}
              isLoading={saving}
              onClick={async () => {
                try {
                  setSaving(true);
                  await apiService.createTeachingEnrollment(teachingClass.id, {
                    type: 'member',
                    member_id: memberId,
                  });
                  toast.success('Membro inscrito');
                  closeAddModal();
                  await loadEnrollments();
                } catch (error) {
                  const message = formatApiError(error);
                  setMemberLinkError(message);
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
              setMemberLinkError('');
              const match = memberOptionsData.find((member) => member.id === value);
              setMemberLabel(match?.name || '');
            }}
            options={memberSelectOptions}
            searchable
            onSearchChange={setSearch}
            placeholder="Digite para buscar…"
          />
          {memberAlreadyEnrolled ? (
            <p className="text-sm text-amber-800">Este membro já está inscrito nesta turma.</p>
          ) : memberLinkError ? (
            <p className="text-sm text-red-600">{memberLinkError}</p>
          ) : null}
        </div>
      </Modal>

      <Modal
        isOpen={addMode === 'guest'}
        onClose={closeAddModal}
        title="Adicionar convidado"
        footer={
          <div className="flex justify-end gap-2 p-4 sm:p-6">
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={closeAddModal}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              className="min-h-11"
              disabled={!guestCanSubmit || saving}
              isLoading={saving}
              onClick={async () => {
                try {
                  setSaving(true);
                  await apiService.createTeachingEnrollment(teachingClass.id, {
                    type: 'guest',
                    full_name: guestName,
                    whatsapp: guestDigits,
                    birth_date: guestBirth,
                  });
                  toast.success('Convidado inscrito');
                  closeAddModal();
                  await loadEnrollments();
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
              onChange={(event) => setGuestName(event.target.value)}
              className="text-base"
            />
            <Input
              label="WhatsApp"
              value={guestWhatsapp}
              onChange={(event) => setGuestWhatsapp(maskPhoneInput(event.target.value))}
              className={`text-base ${
                guestWhatsappTaken
                  ? '!border-red-500 focus:!border-red-500 focus:!ring-red-500/20'
                  : ''
              }`}
              inputMode="tel"
              autoComplete="tel"
              placeholder="(11) 99999-9999"
              aria-invalid={guestWhatsappTaken || undefined}
              aria-describedby={guestWhatsappTaken ? 'guest-whatsapp-taken' : undefined}
            />
            <Input
              label="Nascimento *"
              type="date"
              value={guestBirth}
              onChange={(event) => setGuestBirth(event.target.value)}
              className="text-base"
              max={new Date().toISOString().slice(0, 10)}
            />
          </div>
          {guestWhatsappTaken ? (
            <p id="guest-whatsapp-taken" className="text-sm text-red-600">
              Já existe um inscrito com este WhatsApp.
            </p>
          ) : guestMissingHints.length > 0 ? (
            <p className="text-sm text-amber-800">
              Preencha {guestMissingHints.join(', ')} para adicionar o convidado.
            </p>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
