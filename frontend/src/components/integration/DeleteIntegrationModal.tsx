'use client';

import { useState } from 'react';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import apiService, { formatApiError } from '@/services/api';
import toast from 'react-hot-toast';

interface DeleteIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  memberId?: string;
  memberName?: string;
  onSuccess: () => void;
  title?: string;
  message?: string;
  buttonLabel?: string;
  errorMessage?: string;
  /** Quando true (padrão da lista), deixa claro que a exclusão é permanente. */
  permanentDelete?: boolean;
  successToast?: string;
}

export function DeleteIntegrationModal({
  isOpen,
  onClose,
  memberId,
  memberName,
  onSuccess,
  title,
  message,
  buttonLabel,
  errorMessage: defaultErrorMessage,
  permanentDelete = true,
  successToast,
}: DeleteIntegrationModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedTitle =
    title ?? (permanentDelete ? 'Excluir integrante' : 'Descartar integrante');
  const resolvedButtonLabel =
    buttonLabel ?? (permanentDelete ? 'Excluir permanentemente' : 'Descartar integrante');
  const resolvedErrorMessage =
    defaultErrorMessage ??
    (permanentDelete ? 'Erro ao excluir integrante' : 'Erro ao descartar integrante');
  const resolvedToast =
    successToast ??
    (permanentDelete ? 'Integrante excluído permanentemente' : 'Integrante descartado');

  const handleDelete = async () => {
    if (!memberId) return;

    try {
      setIsLoading(true);
      setError(null);

      await apiService.deleteIntegrationMember(memberId);
      toast.success(resolvedToast);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const errorMsg = formatApiError(err) || resolvedErrorMessage;
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const defaultMessage =
    message ||
    (permanentDelete
      ? `Tem certeza de que deseja EXCLUIR permanentemente o integrante ${
          memberName ? `"${memberName}"` : ''
        }? O registro será removido sem possibilidade de recuperação (não é apenas descartar).`
      : `Tem certeza de que deseja descartar o integrante ${
          memberName ? `"${memberName}"` : ''
        }? O registro permanece na lista com status Descartado e o status pode ser alterado depois.`);

  return (
    <ConfirmDeleteModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleDelete}
      title={resolvedTitle}
      message={defaultMessage}
      isLoading={isLoading}
      error={error}
      variant="danger"
      confirmLabel={resolvedButtonLabel}
      cancelLabel="Cancelar"
      showIcon={true}
      size="md"
    />
  );
}

