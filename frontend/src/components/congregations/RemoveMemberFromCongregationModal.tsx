'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import apiService, { formatApiError } from '@/services/api';
import { formatMemberName } from '@/utils/formatMemberName';

interface RemoveMemberFromCongregationModalProps {
  isOpen: boolean;
  onClose: () => void;
  memberId: string;
  memberName: string;
  onSuccess: (memberId: string) => void;
}

/**
 * Exclui o membro (cadastro) a partir do detalhe da congregação.
 * Congregação é o vínculo principal do membro — não há “desvínculo” sem exclusão/transferência.
 */
export function RemoveMemberFromCongregationModal({
  isOpen,
  onClose,
  memberId,
  memberName,
  onSuccess,
}: RemoveMemberFromCongregationModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const displayName = formatMemberName(memberName) || memberName || 'este membro';

  const handleConfirm = async () => {
    try {
      setIsLoading(true);
      setError(null);
      await apiService.deleteMember(memberId);
      onSuccess(memberId);
      onClose();
    } catch (err: unknown) {
      setError(formatApiError(err) || 'Erro ao excluir membro');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ConfirmDeleteModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title="Excluir membro"
      itemName={displayName}
      message={`Tem certeza que deseja excluir o membro ${displayName}? Esta ação remove o cadastro da igreja e não pode ser desfeita.`}
      isLoading={isLoading}
      error={error}
      variant="danger"
      confirmLabel="Excluir"
      cancelLabel="Cancelar"
      icon={Trash2}
      showConfirmTrashIcon
      size="md"
    />
  );
}
