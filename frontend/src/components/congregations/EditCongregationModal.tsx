'use client';

import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { CongregationForm } from './CongregationForm';
import apiService, { formatApiError } from '@/services/api';

const FORM_ID = 'edit-congregation-form';

export interface EditCongregationData {
  id: string;
  church_id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  leader?: string;
  phone?: string;
  created_at: string;
  updated_at: string;
}

interface EditCongregationModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Congregation already loaded by the trigger (LOAD-008). */
  congregation: EditCongregationData | null;
  onSuccess: (congregationData: { id: string; [key: string]: unknown }) => void;
}

export function EditCongregationModal({
  isOpen,
  onClose,
  congregation,
  onSuccess,
}: EditCongregationModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitBlocked, setSubmitBlocked] = useState(false);

  const handleSubmitBlockedChange = useCallback((blocked: boolean) => {
    setSubmitBlocked(blocked);
  }, []);

  const handleSubmit = async (data: { name: string; [key: string]: unknown }) => {
    if (!congregation) return;
    try {
      setIsLoading(true);
      setError(null);

      const updatedCongregation = await apiService.updateCongregation(congregation.id, data);
      toast.success('Congregação atualizada com sucesso');
      onSuccess(updatedCongregation);
      onClose();
    } catch (err: unknown) {
      setError(formatApiError(err));
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      setError(null);
      onClose();
    }
  };

  const showFormFooter = Boolean(congregation);

  return (
    <Modal
      isOpen={isOpen && Boolean(congregation)}
      onClose={handleClose}
      title="Editar Congregação"
      size="xl"
      closeOnOverlayClick={!isLoading}
      closeOnEscape={!isLoading}
      footer={
        showFormFooter ? (
          <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6">
            <Button
              type="button"
              variant="secondary"
              onClick={handleClose}
              disabled={isLoading}
              className="min-h-11 w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form={FORM_ID}
              isLoading={isLoading}
              disabled={isLoading || submitBlocked}
              className="min-h-11 w-full sm:w-auto"
            >
              Salvar Alterações
            </Button>
          </div>
        ) : undefined
      }
    >
      {error && (
        <div className="mx-4 mt-4 rounded-lg border border-red-200 bg-red-50 p-4 sm:mx-6 sm:mt-6">
          <p className="break-words text-sm font-medium text-red-600">{error}</p>
        </div>
      )}

      {congregation ? (
        <CongregationForm
          formId={FORM_ID}
          showActions={false}
          congregation={congregation}
          mode="edit"
          onSubmit={handleSubmit}
          onCancel={handleClose}
          isLoading={isLoading}
          onSubmitBlockedChange={handleSubmitBlockedChange}
        />
      ) : null}
    </Modal>
  );
}
