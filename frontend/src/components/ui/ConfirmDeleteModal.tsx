'use client';

import React, { type ComponentType } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  message: string;
  itemName?: string;
  isLoading?: boolean;
  error?: string | null;
  variant?: 'danger' | 'warning';
  confirmLabel?: string;
  cancelLabel?: string;
  showIcon?: boolean;
  /** Ícone do cabeçalho do modal (default: AlertTriangle). */
  icon?: ComponentType<{ className?: string }>;
  /** Exibe ícone de lixeira no botão de confirmar. */
  showConfirmTrashIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Componente ConfirmDeleteModal genérico para confirmações de exclusão
 * Padroniza modais de exclusão que tinham estruturas diferentes
 */
export function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirmar Exclusão',
  message,
  itemName,
  isLoading = false,
  error,
  variant = 'danger',
  confirmLabel = 'Excluir',
  cancelLabel = 'Cancelar',
  showIcon = true,
  icon: Icon = AlertTriangle,
  showConfirmTrashIcon = false,
  size = 'sm',
}: ConfirmDeleteModalProps) {
  const handleClose = () => {
    if (!isLoading) {
      onClose();
    }
  };

  const iconColor = variant === 'danger' ? 'text-red-600' : 'text-orange-600';
  const iconBg = variant === 'danger' ? 'bg-red-100' : 'bg-orange-100';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      size={size}
      closeOnOverlayClick={!isLoading}
      closeOnEscape={!isLoading}
    >
      <div className="flex flex-col">
        <div className="p-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl mb-6">
              <p className="text-sm font-medium text-red-600">{error}</p>
            </div>
          )}

          <div className="text-center">
            {showIcon && (
              <div className={clsx('mx-auto flex items-center justify-center h-12 w-12 rounded-full mb-4', iconBg)}>
                <Icon className={clsx('h-6 w-6', iconColor)} />
              </div>
            )}

            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {itemName ? `Excluir ${itemName}` : title}
            </h3>

            <p className="text-sm text-gray-500 mb-6">
              {message}
            </p>
          </div>
        </div>

        <div className="flex-shrink-0 border-t border-primary/10 bg-canvas p-6">
          <div className="flex justify-end space-x-3">
            <Button
              variant="secondary"
              onClick={handleClose}
              disabled={isLoading}
            >
              {cancelLabel}
            </Button>
            <Button
              variant="danger"
              onClick={onConfirm}
              isLoading={isLoading}
            >
              {showConfirmTrashIcon ? <Trash2 size={16} className="mr-2 shrink-0" /> : null}
              {confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
