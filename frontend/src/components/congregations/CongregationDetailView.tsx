'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Phone,
  Search,
  Trash2,
  User,
  Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import { EntityDetailLayout, EntitySectionTitle, useEntityTab } from '@/components/entity-detail';
import { RemoveMemberFromCongregationModal } from '@/components/congregations/RemoveMemberFromCongregationModal';
import { MemberAvatar } from '@/components/members/MemberAvatar';
import { MemberCardCompact } from '@/components/reports/MemberCardCompact';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { getStackedListPosition } from '@/lib/stackedListPosition';
import { apiService, formatApiError } from '@/services/api';
import { Congregation } from '@/types/congregation';
import { formatDate, formatPhone } from '@/utils';
import { formatMemberName } from '@/utils/formatMemberName';
import type { Member } from '@/types/reports';

const MEMBERS_PER_PAGE = 10;
const SEARCH_DEBOUNCE_MS = 400;

const CONGREGATION_TABS = ['membros'] as const;
type CongregationTab = (typeof CONGREGATION_TABS)[number];

const TAB_ITEMS = [{ id: 'membros', label: 'Membros', panelId: 'membros-panel' }];

interface CongregationDetailViewProps {
  congregation: Congregation;
  readOnly?: boolean;
  /** Incrementado pelo pai quando memberUpdated dispara (recarrega lista) */
  membersRefreshKey?: number;
  onMembersChanged?: () => void;
}

export function CongregationDetailView({
  congregation,
  readOnly = false,
  membersRefreshKey = 0,
  onMembersChanged,
}: CongregationDetailViewProps) {
  const { activeTab, setActiveTab } = useEntityTab(CONGREGATION_TABS, 'membros');

  const congregationId = congregation.id;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [pagination, setPagination] = useState<{
    total: number;
    totalPages?: number;
  } | null>(null);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [errorMembers, setErrorMembers] = useState<string | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<{ id: string; name: string } | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounced(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [congregationId, searchDebounced]);

  const loadMembers = useCallback(async () => {
    if (!congregationId) return;
    const requestId = ++requestIdRef.current;
    try {
      setLoadingMembers(true);
      setErrorMembers(null);
      const response = await apiService.listMembers({
        page,
        limit: MEMBERS_PER_PAGE,
        congregation_id: congregationId,
        active: true,
        ...(searchDebounced ? { search: searchDebounced } : {})
      });
      if (requestId !== requestIdRef.current) return;
      setMembers(response.data || []);
      setPagination(
        response.pagination
          ? {
              total: response.pagination.total,
              totalPages: response.pagination.totalPages
            }
          : null
      );
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setErrorMembers(formatApiError(err));
      setMembers([]);
      setPagination(null);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoadingMembers(false);
      }
    }
  }, [congregationId, page, searchDebounced]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers, membersRefreshKey]);

  const activeMembersCount = congregation.activeMembersCount ?? pagination?.total ?? 0;
  const totalMembers = pagination?.total ?? activeMembersCount;
  const totalPages =
    pagination?.totalPages ?? (totalMembers > 0 ? Math.ceil(totalMembers / MEMBERS_PER_PAGE) : 1);
  const hasPrevPage = page > 1;
  const hasNextPage = page < totalPages;

  const fullAddress = [congregation.address, congregation.city, congregation.state]
    .filter(Boolean)
    .join(', ');

  return (
    <>
    <EntityDetailLayout
      aside={
        <section className="space-y-4">
          <EntitySectionTitle>Informações da congregação</EntitySectionTitle>
          <Card className="space-y-3">
            {congregation.abbreviation?.trim() ? (
              <div className="min-w-0">
                <p className="mb-0.5 text-sm font-medium text-muted">Nome completo</p>
                <p className="break-words text-sm text-foreground">{congregation.name}</p>
              </div>
            ) : null}

            <div className="min-w-0">
              <p className="mb-0.5 flex items-center gap-1.5 text-sm font-medium text-muted">
                <MapPin size={14} className="shrink-0 text-brand-500" />
                Endereço
              </p>
              <p className="break-words text-sm text-foreground">{fullAddress || '—'}</p>
            </div>

            <div className="min-w-0">
              <p className="mb-0.5 flex items-center gap-1.5 text-sm font-medium text-muted">
                <Phone size={14} className="shrink-0 text-brand-500" />
                Contato
              </p>
              <p className="text-sm text-foreground">
                {congregation.phone ? (
                  <a
                    href={`tel:${congregation.phone.replace(/\D/g, '')}`}
                    className="text-primary transition-colors hover:underline"
                  >
                    {formatPhone(congregation.phone)}
                  </a>
                ) : (
                  '—'
                )}
              </p>
            </div>

            <div className="min-w-0">
              <p className="mb-0.5 flex items-center gap-1.5 text-sm font-medium text-muted">
                <User size={14} className="shrink-0 text-brand-500" />
                Líder
              </p>
              <p className="break-words text-sm text-foreground">{congregation.leader || '—'}</p>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted">Criado em</dt>
                <dd className="leading-snug text-foreground">
                  {formatDate(congregation.created_at) || '—'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted">Atualizado em</dt>
                <dd className="leading-snug text-foreground">
                  {formatDate(congregation.updated_at) || '—'}
                </dd>
              </div>
            </dl>

            <span className="inline-flex rounded-full bg-accent-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-primary/10">
              {activeMembersCount} {activeMembersCount === 1 ? 'membro' : 'membros'}
            </span>
          </Card>
        </section>
      }
    >
      <Tabs
        tabs={TAB_ITEMS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as CongregationTab)}
        ariaLabel="Conteúdo da congregação"
      />
      <section
        id={`${activeTab}-panel`}
        role="tabpanel"
        aria-labelledby={`${activeTab}-tab`}
        tabIndex={0}
        className="space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="shrink-0 text-sm font-medium text-foreground">
            {searchDebounced
              ? `Resultados (${pagination?.total ?? 0})`
              : `Membros (${activeMembersCount})`}
          </h3>
          <div className="w-full min-w-0 sm:max-w-sm">
            <Input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar membros por nome..."
              aria-label="Buscar membros da congregação"
              icon={<Search size={18} />}
              className="h-11 min-h-11 text-sm"
            />
          </div>
        </div>

        {loadingMembers ? (
          <Card className="flex items-center justify-center py-10 text-muted">
            <Spinner size={20} className="mr-2" />
            Carregando membros...
          </Card>
        ) : errorMembers ? (
          <Card className="py-8 text-center">
            <p className="mb-3 break-words text-sm font-medium text-red-700">{errorMembers}</p>
            <Button onClick={loadMembers} variant="secondary" className="min-h-11">
              Tentar novamente
            </Button>
          </Card>
        ) : members.length > 0 ? (
          <div className="flex flex-col">
            {members.map((member, index) => (
              <div key={member.id} className="group relative min-w-0">
                <MemberCardCompact
                  href={`/members/${member.id}`}
                  listPosition={getStackedListPosition(index, members.length)}
                  leading={<MemberAvatar name={member.name} size="sm" />}
                  member={member as Parameters<typeof MemberCardCompact>[0]['member']}
                />
                {!readOnly ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setMemberToDelete({ id: member.id, name: member.name });
                    }}
                    className="absolute right-2 top-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100"
                    title="Excluir membro"
                    aria-label={`Excluir ${formatMemberName(member.name)}`}
                  >
                    <Trash2 size={18} />
                  </button>
                ) : null}
              </div>
            ))}

            {totalPages > 1 ? (
              <div className="flex flex-col gap-3 border-t border-primary/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-muted">
                  Mostrando {(page - 1) * MEMBERS_PER_PAGE + 1} a{' '}
                  {Math.min(page * MEMBERS_PER_PAGE, totalMembers)} de {totalMembers} membro(s)
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    disabled={!hasPrevPage}
                    className="min-h-11 min-w-11 px-0"
                    title="Página anterior"
                  >
                    <ChevronLeft size={16} />
                  </Button>
                  <div className="flex items-center gap-1 px-2">
                    <span className="text-sm font-medium text-brand-700">{page}</span>
                    <span className="text-sm text-brand-500">de</span>
                    <span className="text-sm font-medium text-brand-700">{totalPages}</span>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={!hasNextPage}
                    className="min-h-11 min-w-11 px-0"
                    title="Próxima página"
                  >
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <Card className="py-10 text-center">
            <Users size={48} className="mx-auto mb-2 text-brand-500" />
            <p className="text-sm text-muted">
              {searchDebounced
                ? `Nenhum membro encontrado para “${searchDebounced}”.`
                : 'Nenhum membro vinculado a esta congregação'}
            </p>
            {searchDebounced ? (
              <Button
                variant="secondary"
                className="mt-4 min-h-11"
                onClick={() => {
                  setSearch('');
                  setSearchDebounced('');
                  setPage(1);
                }}
              >
                Limpar busca
              </Button>
            ) : null}
          </Card>
        )}
      </section>
    </EntityDetailLayout>

      {memberToDelete ? (
        <RemoveMemberFromCongregationModal
          isOpen
          onClose={() => setMemberToDelete(null)}
          memberId={memberToDelete.id}
          memberName={memberToDelete.name}
          onSuccess={(memberId) => {
            setMembers((prev) => prev.filter((m) => m.id !== memberId));
            setPagination((prev) =>
              prev
                ? {
                    ...prev,
                    total: Math.max(0, (prev.total ?? 1) - 1),
                  }
                : prev
            );
            setMemberToDelete(null);
            toast.success('Membro removido da congregação');
            onMembersChanged?.();
            window.dispatchEvent(new CustomEvent('memberUpdated'));
            void loadMembers();
          }}
        />
      ) : null}
    </>
  );
}
