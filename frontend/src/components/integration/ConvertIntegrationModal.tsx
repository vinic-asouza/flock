'use client';

import { useMemo, useState } from 'react';
import { Modal, MODAL_FOOTER_CLASS } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { MemberForm } from '@/components/members/MemberForm';
import apiService, { formatApiError } from '@/services/api';
import { IntegrationMember } from '@/types';

const FORM_ID = 'convert-integration-member-form';

interface ConvertIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  integrationMember?: IntegrationMember | null;
  onSuccess: (result: { member: unknown; integrationMember: IntegrationMember }) => void;
}

const mapGender = (value?: string | null) => {
  if (!value) return 'Não informado';
  if (value === 'masculino') return 'Masculino';
  if (value === 'feminino') return 'Feminino';
  return 'Não informado';
};

const mapMaritalStatus = (value?: string | null) => {
  if (!value) return '';
  switch (value) {
    case 'solteiro':
      return 'Solteiro';
    case 'casado':
      return 'Casado';
    case 'divorciado':
      return 'Divorciado';
    case 'viuvo':
      return 'Viúvo';
    case 'outro':
      return 'Outro';
    default:
      return '';
  }
};

const mapAdmission = (value?: string | null) => {
  if (!value) return '';
  switch (value) {
    case 'batismo':
      return 'Batismo';
    case 'transferencia':
      return 'Transferência';
    case 'profissao de fe':
      return 'Profissão de Fé';
    case 'outro':
      return 'Outro';
    default:
      return '';
  }
};

export function ConvertIntegrationModal({
  isOpen,
  onClose,
  integrationMember,
  onSuccess
}: ConvertIntegrationModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialMemberData = useMemo(() => {
    if (!integrationMember) return null;

    return {
      id: integrationMember.id,
      name: integrationMember.name,
      email: '',
      phone: integrationMember.phone ?? '',
      whatsapp: integrationMember.whatsapp ?? '',
      birth: integrationMember.birth ?? '',
      gender: mapGender(integrationMember.gender),
      marital_status: mapMaritalStatus(integrationMember.marital_status),
      nationality: '',
      spouse: '',
      occupation: '', // Campo obrigatório no tipo local do MemberForm
      address: '', // Campo obrigatório no tipo local do MemberForm
      complement: '',
      neighborhood: '', // Campo obrigatório no tipo local do MemberForm
      city: '', // Campo obrigatório no tipo local do MemberForm
      state: '', // Campo obrigatório no tipo local do MemberForm
      cep: '',
      baptism_date: '',
      admission: mapAdmission(integrationMember.expected_admission_type),
      admission_date: '',
      congregation_id: integrationMember.expected_congregation_id ?? '',
      active: true,
      congregation: integrationMember.expected_congregation
        ? {
          id: integrationMember.expected_congregation.id,
          name: integrationMember.expected_congregation.name,
          abbreviation: integrationMember.expected_congregation.abbreviation,
          address: '',
          city: integrationMember.expected_congregation.city,
          state: integrationMember.expected_congregation.state,
          leader: undefined,
          phone: undefined
        }
        : null
    } as unknown as Parameters<typeof MemberForm>[0]['member'];
  }, [integrationMember]);

  const handleSubmit = async (formData: { name: string; [key: string]: unknown }) => {
    if (!integrationMember) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await apiService.convertIntegrationMember(integrationMember.id, formData);
      onSuccess(result);
      onClose();
      setIsLoading(false);
    } catch (err: unknown) {
      setIsLoading(false);
      const status = (err as { status?: number }).status;
      // 409 de duplicidade: MemberForm trata o banner de confirmação
      if (status === 409) {
        throw err;
      }
      setError(formatApiError(err));
      // Relançar para o MemberForm não limpar o formulário em mode="create"
      throw err;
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
      isOpen={isOpen}
      onClose={handleClose}
      title="Integrar para membresia"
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
            Criar Membro
          </Button>
        </div>
      }
    >
      <div className="flex flex-col min-h-0">
        {integrationMember && (
          <div className="bg-accent-50 border-b border-accent-500/20 text-accent-600 px-4 sm:px-6 py-3 text-sm">
            <p className="font-medium">
              Os campos abaixo foram preenchidos com as informações fornecidas durante a integração. Complete os dados obrigatórios para concluir o cadastro.
            </p>
          </div>
        )}

        <MemberForm
          key={integrationMember?.id || 'new'}
          formId={FORM_ID}
          showActions={false}
          mode="create"
          member={initialMemberData}
          onSubmit={handleSubmit}
          onCancel={handleClose}
          isLoading={isLoading}
          error={error}
        />
      </div>
    </Modal>
  );
}
