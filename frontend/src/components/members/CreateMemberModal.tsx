'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Modal, MODAL_FOOTER_CLASS } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { MemberForm } from './MemberForm';
import apiService from '@/services/api';

const FORM_ID = 'create-member-form';

interface CreateMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (memberData: { id: string; [key: string]: unknown }) => void;
}

export function CreateMemberModal({ isOpen, onClose, onSuccess }: CreateMemberModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const handleSubmit = async (data: { name: string; groups?: string[]; [key: string]: unknown }) => {
    setIsLoading(true);
    setError(null);
    
    try {
      // ✅ TRANSAÇÃO: Backend agora processa membro + grupos atomicamente
      // Enviar dados completos incluindo grupos
      const response = await apiService.createMember(data);
      toast.success('Membro criado com sucesso');
      window.dispatchEvent(new CustomEvent('memberUpdated'));
      
      // Passar os dados do membro criado (incluindo o ID retornado pela API)
      onSuccess(response);
      setIsDirty(false);
      onClose();
      setIsLoading(false);
    } catch (err: unknown) {
      setIsLoading(false);
      const status = (err as { status?: number }).status;
      if (status === 409) {
        throw err;
      }
      const errorMessage = err instanceof Error ? err.message : 'Erro ao criar membro';
      setError(errorMessage);
      // Re-lançar o erro para que o MemberForm não limpe o formulário
      throw err;
    }
  };

  const requestClose = () => {
    if (isLoading) return;
    if (isDirty && !window.confirm('Descartar o cadastro?')) {
      return;
    }
    setError(null);
    setIsDirty(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      title="Criar Novo Membro"
      size="xl"
      closeOnOverlayClick={!isLoading}
      closeOnEscape={!isLoading}
      footer={
        <div className={MODAL_FOOTER_CLASS}>
          <Button
            type="button"
            variant="secondary"
            onClick={requestClose}
            disabled={isLoading}
            className="min-h-11 w-full sm:w-auto"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            isLoading={isLoading}
            className="min-h-11 w-full sm:w-auto"
          >
            Criar Membro
          </Button>
        </div>
      }
    >
      <MemberForm
        formId={FORM_ID}
        showActions={false}
        mode="create"
        onSubmit={handleSubmit}
        onCancel={requestClose}
        onDirtyChange={setIsDirty}
        isLoading={isLoading}
        error={error}
      />
    </Modal>
  );
}
