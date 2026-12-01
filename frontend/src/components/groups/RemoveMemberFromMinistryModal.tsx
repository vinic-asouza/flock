'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import apiService, { formatApiError } from '@/services/api';
import { formatMemberName } from '@/utils/formatMemberName';

interface RemoveMemberFromMinistryModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  memberId: string;
  memberName: string;
  onSuccess: (memberId: string) => void;
}

export function RemoveMemberFromMinistryModal({
  isOpen,
  onClose,
  groupId,
  memberId,
  memberName,
  onSuccess,
}: RemoveMemberFromMinistryModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const displayName = formatMemberName(memberName) || memberName || 'este membro';

  const handleConfirm = async () => {
    try {
      setIsLoading(true);
      setError(null);
      await apiService.removeMemberFromGroup(groupId, memberId);
      onSuccess(memberId);
      onClose();
    } catch (err: unknown) {
      setError(formatApiError(err) || 'Erro ao remover membro do ministério');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ConfirmDeleteModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title="Remover do ministério"
      message={`Tem certeza que deseja remover ${displayName} deste ministério? Esta ação não pode ser desfeita.`}
      isLoading={isLoading}
      error={error}
      variant="danger"
      confirmLabel="Remover"
      cancelLabel="Cancelar"
      icon={Trash2}
      showConfirmTrashIcon
      size="md"
    />
  );
}
