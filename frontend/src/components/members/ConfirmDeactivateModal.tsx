'use client';

import { useState } from 'react';
import { Modal, MODAL_FOOTER_CLASS } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { UserMinus } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

interface ConfirmDeactivateModalProps {
  isOpen: boolean;
  onClose: () => void;
  memberName: string;
  onConfirm: () => Promise<void>;
  isLoading?: boolean;
}

export function ConfirmDeactivateModal({ 
  isOpen, 
  onClose, 
  memberName, 
  onConfirm,
  isLoading = false 
}: ConfirmDeactivateModalProps) {
  const [isDeactivating, setIsDeactivating] = useState(false);

  const handleConfirm = async () => {
    try {
      setIsDeactivating(true);
      await onConfirm();
      onClose();
    } catch {
      // Erro já tratado pelo toast
    } finally {
      setIsDeactivating(false);
    }
  };

  const handleClose = () => {
    if (!isDeactivating && !isLoading) {
      onClose();
    }
  };

  const busy = isDeactivating || isLoading;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Confirmar Inativação"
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
            className="min-h-11 w-full sm:w-auto bg-orange-600 hover:bg-orange-700 text-white"
          >
            {busy ? (
              <>
                <Spinner size="sm" className="mr-2" aria-hidden />
                Inativando...
              </>
            ) : (
              <>
                <UserMinus size={16} className="mr-2" />
                Inativar
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="p-6">
        <div className="text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-orange-100 mb-4">
            <UserMinus className="h-6 w-6 text-orange-600" />
          </div>
          
          <h3 className="text-lg font-medium text-foreground mb-2">
            Inativar Membro
          </h3>
          
          <p className="text-sm text-muted mb-6">
            Tem certeza que deseja inativar o membro <strong>{memberName}</strong>? 
            <br />
            <span className="text-orange-600 font-medium">
              O membro ficará marcado como inativo, mas poderá ser reativado posteriormente.
            </span>
          </p>
        </div>
      </div>
    </Modal>
  );
}
