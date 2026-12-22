'use client';

import { useState } from 'react';
import { Modal, MODAL_FOOTER_CLASS } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { UserPlus } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

interface ConfirmReactivateModalProps {
  isOpen: boolean;
  onClose: () => void;
  memberName: string;
  onConfirm: () => Promise<void>;
  isLoading?: boolean;
}

export function ConfirmReactivateModal({ 
  isOpen, 
  onClose, 
  memberName, 
  onConfirm,
  isLoading = false 
}: ConfirmReactivateModalProps) {
  const [isReactivating, setIsReactivating] = useState(false);

  const handleConfirm = async () => {
    try {
      setIsReactivating(true);
      await onConfirm();
      onClose();
    } catch {
      // Erro já tratado pelo toast
    } finally {
      setIsReactivating(false);
    }
  };

  const handleClose = () => {
    if (!isReactivating && !isLoading) {
      onClose();
    }
  };

  const busy = isReactivating || isLoading;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Confirmar Reativação"
      size="sm"
      closeOnOverlayClick={!busy}
      closeOnEscape={!busy}
      footer={
        <div className={MODAL_FOOTER_CLASS}>
          <Button
            variant="secondary"
            onClick={handleClose}
            disabled={busy}
            className="min-h-11 w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={busy}
            className="min-h-11 w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white"
          >
            {busy ? (
              <>
                <Spinner size="sm" className="mr-2" aria-hidden />
                Reativando...
              </>
            ) : (
              <>
                <UserPlus size={16} className="mr-2" />
                Reativar
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="p-6">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
            <UserPlus className="h-6 w-6 text-green-600" />
          </div>
          
          <h3 className="text-lg font-medium text-foreground mb-2">
            Reativar Membro
          </h3>
          
          <p className="text-sm text-muted mb-6">
            Tem certeza que deseja reativar o membro <strong>{memberName}</strong>? 
          </p>
        </div>
      </div>
    </Modal>
  );
}
