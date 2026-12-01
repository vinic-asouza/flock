'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { apiService, formatApiError } from '@/services/api';
import { Member } from '@/types/reports';

type ChurchMemberOption = { id: string; name: string };

interface AddMemberToMinistryModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  congregationId?: string;
  /** IDs já no roster — filtrados da lista elegível */
  excludedMemberIds: string[];
  onAdded: (member: ChurchMemberOption) => void;
}

export function AddMemberToMinistryModal({
  isOpen,
  onClose,
  groupId,
  congregationId,
  excludedMemberIds,
  onAdded,
}: AddMemberToMinistryModalProps) {
  const [options, setOptions] = useState<ChurchMemberOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadOptions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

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

      setOptions(allMembers.map((m) => ({ id: m.id, name: m.name })));
    } catch (err) {
      setError(formatApiError(err));
      setOptions([]);
    } finally {
      setLoading(false);
    }
  }, [congregationId]);

  useEffect(() => {
    if (!isOpen) {
      setSelectedMemberId('');
      setError(null);
      return;
    }
    loadOptions();
  }, [isOpen, loadOptions]);

  const available = useMemo(() => {
    const excluded = new Set(excludedMemberIds);
    return options.filter((m) => !excluded.has(m.id));
  }, [excludedMemberIds, options]);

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
      description="Busque um membro ativo da congregação para vincular a este ministério."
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

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted">
            <Loader2 size={18} className="animate-spin" />
            Carregando membros...
          </div>
        ) : (
          <Select
            label="Membro"
            value={selectedMemberId}
            onChange={setSelectedMemberId}
            options={[
              { value: '', label: 'Selecione um membro' },
              ...available.map((m) => ({ value: m.id, label: m.name })),
            ]}
            disabled={submitting}
            searchable
            placeholder="Buscar membro"
          />
        )}

        {!loading && !error && available.length === 0 ? (
          <p className="text-sm text-muted">Nenhum membro disponível para vincular.</p>
        ) : null}
      </div>
    </Modal>
  );
}
