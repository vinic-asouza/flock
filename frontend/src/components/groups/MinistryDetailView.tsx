'use client';

import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { EntityDetailLayout, useEntityTab } from '@/components/entity-detail';
import { AddMemberToMinistryModal } from '@/components/groups/AddMemberToMinistryModal';
import { MemberCardCompact } from '@/components/reports/MemberCardCompact';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { getStackedListPosition } from '@/lib/stackedListPosition';
import { apiService, formatApiError } from '@/services/api';
import { GroupWithMembers } from '@/types';
import { Member } from '@/types/reports';
import { getCongregationDisplayName } from '@/utils/congregation';
import { formatMemberName } from '@/utils/formatMemberName';

const MEMBERS_PER_PAGE = 10;

const MINISTRY_TABS = ['membros'] as const;
type MinistryTab = (typeof MINISTRY_TABS)[number];

const TAB_ITEMS = [{ id: 'membros', label: 'Membros', panelId: 'membros-panel' }];

type RosterMember = Member & { addedAt?: string };

interface MinistryDetailViewProps {
  group: GroupWithMembers;
  readOnly?: boolean;
  onRosterChange?: () => void;
}

function AsideField({
  icon: Icon,
  label,
  children,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 flex items-center gap-2 text-sm font-medium text-muted">
        <Icon size={16} className="shrink-0 text-brand-500" />
        {label}
      </p>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}

export function MinistryDetailView({
  group,
  readOnly = false,
  onRosterChange,
}: MinistryDetailViewProps) {
  const { activeTab, setActiveTab } = useEntityTab(MINISTRY_TABS, 'membros');

  const groupId = group.id;
  const congregationId = group.congregation_id || undefined;

  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(true);
  const [errorRoster, setErrorRoster] = useState<string | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const loadRoster = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!groupId) return;
      try {
        if (!opts?.silent) setLoadingRoster(true);
        setErrorRoster(null);
        const members = (await apiService.getGroupMembers(groupId)) as RosterMember[];
        const sorted = [...members].sort((a, b) => {
          const dateA = a.addedAt ? new Date(a.addedAt).getTime() : 0;
          const dateB = b.addedAt ? new Date(b.addedAt).getTime() : 0;
          return dateB - dateA;
        });
        setRoster(sorted);
      } catch (err) {
        setErrorRoster(formatApiError(err));
        setRoster([]);
      } finally {
        if (!opts?.silent) setLoadingRoster(false);
      }
    },
    [groupId]
  );

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  useEffect(() => {
    setPage(1);
  }, [groupId]);

  const totalMembers = roster.length;
  const totalPages = Math.max(1, Math.ceil(totalMembers / MEMBERS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginatedMembers = roster.slice(
    (currentPage - 1) * MEMBERS_PER_PAGE,
    currentPage * MEMBERS_PER_PAGE
  );

  const handleMemberAdded = (member: { id: string; name: string }) => {
    setRoster((prev) => [
      {
        id: member.id,
        name: member.name,
        active: true,
        birth: '',
        gender: '',
        marital_status: '',
      } as RosterMember,
      ...prev.filter((m) => m.id !== member.id),
    ]);
    void loadRoster({ silent: true });
    onRosterChange?.();
  };

  const handleRemoveMember = async (memberId: string) => {
    const member = roster.find((m) => m.id === memberId);
    const memberName = member?.name || 'este membro';
    const confirmed = window.confirm(
      `Tem certeza que deseja remover ${memberName} do ministério?\n\nEsta ação não poderá ser desfeita.`
    );
    if (!confirmed) return;

    try {
      setRemovingMemberId(memberId);
      await apiService.removeMemberFromGroup(groupId, memberId);
      setRoster((prev) => prev.filter((m) => m.id !== memberId));
      await loadRoster({ silent: true });
      onRosterChange?.();
      toast.success('Membro removido do ministério');
    } catch (err) {
      toast.error(formatApiError(err));
      await loadRoster({ silent: true });
    } finally {
      setRemovingMemberId(null);
    }
  };

  const responsible = group.responsible;

  return (
    <>
      <EntityDetailLayout
        aside={
          <Card className="space-y-4">
            <AsideField icon={MapPin} label="Congregação">
              <p className="break-words">
                {getCongregationDisplayName(group.congregations) || '—'}
              </p>
            </AsideField>

            {responsible ? (
              <AsideField icon={User} label="Responsável">
                <p className="break-words font-medium">{responsible.name || '—'}</p>
                {responsible.email || responsible.phone || responsible.whatsapp ? (
                  <div className="mt-1 flex flex-col gap-0.5 text-muted">
                    {responsible.email ? (
                      <a
                        href={`mailto:${responsible.email}`}
                        className="flex min-h-9 items-center gap-1.5 break-all transition-colors hover:text-primary"
                      >
                        <Mail size={14} className="shrink-0 text-brand-500" />
                        {responsible.email}
                      </a>
                    ) : null}
                    {responsible.phone ? (
                      <a
                        href={`tel:${responsible.phone.replace(/\D/g, '')}`}
                        className="flex min-h-9 items-center gap-1.5 transition-colors hover:text-primary"
                      >
                        <Phone size={14} className="shrink-0 text-brand-500" />
                        {responsible.phone}
                      </a>
                    ) : null}
                    {responsible.whatsapp ? (
                      <a
                        href={`https://wa.me/${responsible.whatsapp.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-9 items-center gap-1.5 transition-colors hover:text-green-600"
                      >
                        <MessageCircle size={14} className="shrink-0 text-brand-500" />
                        {responsible.whatsapp}
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </AsideField>
            ) : null}

            {group.description ? (
              <AsideField icon={FileText} label="Descrição">
                <p className="whitespace-pre-wrap break-words">{group.description}</p>
              </AsideField>
            ) : null}

            <span className="inline-flex rounded-full bg-accent-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-primary/10">
              {totalMembers} {totalMembers === 1 ? 'membro' : 'membros'}
            </span>
          </Card>
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            tabs={TAB_ITEMS}
            activeTab={activeTab}
            onTabChange={(id) => setActiveTab(id as MinistryTab)}
            ariaLabel="Conteúdo do ministério"
          />
          {!readOnly ? (
            <Button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="min-h-11 w-full shrink-0 sm:w-auto"
            >
              <UserPlus size={16} className="mr-2 shrink-0" />
              Adicionar membro
            </Button>
          ) : null}
        </div>

        <section
          id={`${activeTab}-panel`}
          role="tabpanel"
          aria-labelledby={`${activeTab}-tab`}
          tabIndex={0}
          className="space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
        >
          {loadingRoster ? (
            <Card className="flex items-center justify-center py-10 text-muted">
              <Loader2 size={20} className="mr-2 animate-spin" />
              Carregando membros...
            </Card>
          ) : paginatedMembers.length > 0 ? (
            <div className="flex flex-col">
              {paginatedMembers.map((member, index) => (
                <div key={member.id} className="group relative min-w-0">
                  <MemberCardCompact
                    href={`/members/${member.id}`}
                    listPosition={getStackedListPosition(index, paginatedMembers.length)}
                    member={member as Parameters<typeof MemberCardCompact>[0]['member']}
                  />
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleRemoveMember(member.id);
                      }}
                      className="absolute right-2 top-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      title="Remover do ministério"
                      aria-label={`Remover ${formatMemberName(member.name)} do ministério`}
                      disabled={removingMemberId === member.id}
                    >
                      {removingMemberId === member.id ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <X size={18} />
                      )}
                    </button>
                  ) : null}
                </div>
              ))}

              {totalPages > 1 ? (
                <div className="flex flex-col gap-3 border-t border-primary/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm text-muted">
                    Mostrando {(currentPage - 1) * MEMBERS_PER_PAGE + 1} a{' '}
                    {Math.min(currentPage * MEMBERS_PER_PAGE, totalMembers)} de {totalMembers}{' '}
                    membro(s)
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-primary/15 text-sm font-medium transition-colors hover:bg-accent-50 disabled:cursor-not-allowed disabled:border-primary/10 disabled:opacity-50"
                      title="Página anterior"
                    >
                      <ChevronLeft size={16} className="text-muted" />
                    </button>
                    <div className="flex items-center gap-1 px-2">
                      <span className="text-sm font-medium text-brand-700">{currentPage}</span>
                      <span className="text-sm text-brand-500">de</span>
                      <span className="text-sm font-medium text-brand-700">{totalPages}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-primary/15 text-sm font-medium transition-colors hover:bg-accent-50 disabled:cursor-not-allowed disabled:border-primary/10 disabled:opacity-50"
                      title="Próxima página"
                    >
                      <ChevronRight size={16} className="text-muted" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <Card className="py-10 text-center">
              <Users size={48} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm text-muted">
                {errorRoster
                  ? 'Falha ao carregar membros vinculados'
                  : 'Nenhum membro vinculado a este ministério'}
              </p>
              {errorRoster ? (
                <div className="mt-3">
                  <p className="mb-2 break-words text-xs text-red-700">{errorRoster}</p>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => loadRoster()}
                    disabled={loadingRoster}
                    className="min-h-11"
                  >
                    Tentar novamente
                  </Button>
                </div>
              ) : !readOnly ? (
                <Button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="mt-4 min-h-11"
                >
                  <UserPlus size={16} className="mr-2 shrink-0" />
                  Adicionar membro
                </Button>
              ) : null}
            </Card>
          )}
        </section>
      </EntityDetailLayout>

      {!readOnly ? (
        <AddMemberToMinistryModal
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          groupId={groupId}
          congregationId={congregationId}
          excludedMemberIds={roster.map((m) => m.id)}
          onAdded={handleMemberAdded}
        />
      ) : null}
    </>
  );
}
