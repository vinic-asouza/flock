'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Modal, MODAL_FOOTER_CLASS } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { MemberForm } from './MemberForm';
import apiService, { formatApiError } from '@/services/api';

const FORM_ID = 'edit-member-form';

export interface EditMemberData {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  birth: string;
  gender: string;
  marital_status: string;
  nationality: string;
  document?: string;
  spouse?: string;
  occupation: string;
  address: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  cep?: string;
  baptism_date?: string;
  admission?: string;
  admission_date?: string;
  congregation_id?: string;
  active: boolean;
  congregation?: {
    id: string;
    name: string;
    abbreviation?: string | null;
    address: string;
    city: string;
    state: string;
    leader?: string;
    phone?: string;
  } | null;
  groups?: Array<{
    id: string;
    name: string;
    status: boolean;
    congregation_id?: string | null;
    memberGroupId?: string;
    addedAt?: string;
    congregations?: {
      id: string;
      name: string;
      abbreviation?: string | null;
    } | null;
  }>;
}

interface EditMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Member already loaded by the trigger (LOAD-008). */
  member: EditMemberData | null;
  onSuccess: (memberData: { id: string; [key: string]: unknown }) => void;
}

export function EditMemberModal({ isOpen, onClose, member, onSuccess }: EditMemberModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (data: { name: string; groups?: string[]; [key: string]: unknown }) => {
    if (!member) return;
    try {
      setIsLoading(true);
      setError(null);

      await apiService.updateMember(member.id, data);

      const updatedMember = await apiService.getMember(member.id);
      toast.success('Membro atualizado com sucesso');
      window.dispatchEvent(new CustomEvent('memberUpdated'));

      onSuccess(updatedMember);
      onClose();
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      if (status !== 409) {
        const errorMessage = formatApiError(err) || 'Erro ao atualizar membro';
        setError(errorMessage);
      }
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

  return (
    <Modal
      isOpen={isOpen && Boolean(member)}
      onClose={handleClose}
      title="Editar Membro"
      size="xl"
      closeOnOverlayClick={!isLoading}
      closeOnEscape={!isLoading}
      footer={
        <div className={MODAL_FOOTER_CLASS}>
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
            className="min-h-11 w-full sm:w-auto"
          >
            Salvar Alterações
          </Button>
        </div>
      }
    >
      {member ? (
        <MemberForm
          formId={FORM_ID}
          showActions={false}
          member={member}
          mode="edit"
          onSubmit={handleSubmit}
          onCancel={handleClose}
          isLoading={isLoading}
          error={error}
        />
      ) : null}
    </Modal>
  );
}
