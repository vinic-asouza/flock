'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import toast from 'react-hot-toast';
import { MemberAvatar } from '@/components/members/MemberAvatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { apiService, formatApiError } from '@/services/api';
import { Member } from '@/types/reports';

const SEARCH_DEBOUNCE_MS = 250;

export type ChurchMemberOption = {
  id: string;
  name: string;
  situation?: string | null;
  congregationName?: string | null;
};

export async function prefetchAddMemberOptions(
  congregationId?: string,
): Promise<ChurchMemberOption[]> {
  let allMembers: Member[] = [];
  let currentPage = 1;
  const limit = 100;
  let hasMore = true;

  while (hasMore) {
    const response = await apiService.listMembers({
      page: currentPage,
      limit,
      congregation_id: congregationId,
      active: true,
    });
    const members = response.data || [];
    allMembers = [...allMembers, ...members];
    hasMore = members.length === limit && Boolean(response.pagination?.hasNextPage);
    currentPage++;
  }

  return allMembers.map((m) => ({
    id: m.id,
    name: m.name,
    situation: m.situation ?? null,
    congregationName: m.congregation?.name || null,
  }));
}

interface AddMemberToMinistryModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  congregationId?: string;
  /** IDs já no roster — filtrados da lista elegível */
  excludedMemberIds: string[];
  /** Prefetched by trigger (LOAD-008). */
  initialOptions?: ChurchMemberOption[] | null;
  onAdded: (member: ChurchMemberOption) => void;
}

export function AddMemberToMinistryModal({
  isOpen,
  onClose,
  groupId,
  congregationId,
  excludedMemberIds,
  initialOptions = null,
  onAdded,
}: AddMemberToMinistryModalProps) {
  const [options, setOptions] = useState<ChurchMemberOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadOptions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const next = await prefetchAddMemberOptions(congregationId);
      setOptions(next);
    } catch (err) {
      setError(formatApiError(err));
      setOptions([]);
    } finally {
      setLoading(false);
    }
  }, [congregationId]);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setSearchDebounced('');
      setSelectedMemberId('');
      setError(null);
      return;
    }
    if (initialOptions) {
      setOptions(initialOptions);
      setLoading(false);
      setError(null);
      return;
    }
    void loadOptions();
  }, [isOpen, initialOptions, loadOptions]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounced(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const available = useMemo(() => {
    const excluded = new Set(excludedMemberIds);
    return options.filter((m) => !excluded.has(m.id));
  }, [excludedMemberIds, options]);

  const filtered = useMemo(() => {
    if (!searchDebounced) return available;
    const query = searchDebounced.toLocaleLowerCase('pt-BR');
    return available.filter((m) => m.name.toLocaleLowerCase('pt-BR').includes(query));
  }, [available, searchDebounced]);

  const handleSubmit = async () => {
    if (!selectedMemberId) return;
    const selected = options.find((m) => m.id === selectedMemberId);
    try {
      setSubmitting(true);
      await apiService.addMemberToGroup(groupId, selectedMemberId);
      if (selected) onAdded(selected);
      toast.success('Membro adicionado ao ministério');
      onClose();
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Adicionar membro"
      description="Busque pelo nome e selecione um membro ativo da congregação para vincular."
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={submitting}
            className="min-h-11 w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!selectedMemberId || submitting || loading}
            isLoading={submitting}
            className="min-h-11 w-full sm:w-auto"
          >
            <UserPlus size={16} className="mr-2 shrink-0" />
            Vincular
          </Button>
        </div>
      }
    >
      <div className="space-y-4 p-4 sm:p-6">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="mb-3 break-words text-xs text-red-700">{error}</p>
            <Button
              type="button"
              variant="secondary"
              onClick={loadOptions}
              disabled={loading || submitting}
              className="min-h-11"
            >
              Tentar novamente
            </Button>
          </div>
        ) : null}

        <Input
          type="search"
          label="Buscar membro"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelectedMemberId('');
          }}
          placeholder="Digite o nome..."
          aria-label="Buscar membro para vincular"
          icon={<Search size={18} />}
          className="min-h-11"
          disabled={loading || submitting || Boolean(error)}
          autoFocus
        />

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted">
            <Spinner size={18} />
            Carregando membros...
          </div>
        ) : !error ? (
          <div
            className="max-h-64 overflow-y-auto rounded-lg border border-primary/10"
            role="listbox"
            aria-label="Resultados da busca"
          >
            {filtered.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">
                {searchDebounced
                  ? `Nenhum membro encontrado para “${searchDebounced}”.`
                  : available.length === 0
                    ? 'Nenhum membro disponível para vincular.'
                    : 'Nenhum membro disponível.'}
              </p>
            ) : (
              <ul className="divide-y divide-primary/10">
                {filtered.map((member) => {
                  const selected = member.id === selectedMemberId;
                  const meta = [member.situation, member.congregationName]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <li key={member.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={submitting}
                        onClick={() => setSelectedMemberId(member.id)}
                        className={`flex w-full min-h-11 items-center gap-3 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500 ${
                          selected
                            ? 'bg-accent-50 text-foreground'
                            : 'bg-white text-foreground hover:bg-accent-50/40'
                        }`}
                      >
                        <MemberAvatar name={member.name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{member.name}</span>
                          {meta ? (
                            <span className="block truncate text-xs text-muted">{meta}</span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
