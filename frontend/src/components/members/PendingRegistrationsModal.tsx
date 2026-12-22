'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { UserCheck } from 'lucide-react';
import { Modal, MODAL_FOOTER_CLASS } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { MemberForm } from '@/components/members/MemberForm';
import apiService, { formatApiError } from '@/services/api';
import type { PendingRegistration } from '@/types/pendingRegistration';
import {
  PENDING_REGISTRATIONS_UPDATED_EVENT,
  usePendingRegistrations,
} from '@/context/PendingRegistrationsContext';
import { calculateAge } from '@/utils';

const EDIT_FORM_ID = 'pending-registration-edit-form';
const QUOTA_MESSAGE =
  'Limite de membros do plano atingido. Faça upgrade ou inative membros para aprovar.';

interface PendingRegistrationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Chamado após aprovar/rejeitar (ex.: recarregar a lista de membros). */
  onChanged?: () => void;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function formatSubmittedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function contactSummary(payload: Record<string, unknown>): string {
  const parts = [str(payload.phone), str(payload.whatsapp), str(payload.email)].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Sem contato informado';
}

function ageLabel(payload: Record<string, unknown>): string {
  const birth = str(payload.birth);
  if (!birth) return '';
  const age = calculateAge(birth);
  return typeof age === 'number' && !Number.isNaN(age) ? `${age} anos` : '';
}

export function PendingRegistrationsModal({
  isOpen,
  onClose,
  onChanged,
}: PendingRegistrationsModalProps) {
  const { refresh } = usePendingRegistrations();
  const [items, setItems] = useState<PendingRegistration[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<PendingRegistration | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<PendingRegistration | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const result = await apiService.listPendingRegistrations();
      setItems(result.data);
    } catch (err) {
      setLoadError(formatApiError(err) || 'Erro ao carregar cadastros pendentes.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActionError(null);
      void load();
    }
  }, [isOpen, load]);

  const afterDecision = useCallback(
    (id: string) => {
      setItems((prev) => prev.filter((item) => item.id !== id));
      window.dispatchEvent(new CustomEvent(PENDING_REGISTRATIONS_UPDATED_EVENT));
      void refresh();
      onChanged?.();
    },
    [refresh, onChanged]
  );

  const describeApproveError = (err: unknown): string => {
    const status = (err as { status?: number }).status;
    if (status === 403) {
      const message = formatApiError(err);
      return /limite/i.test(message) ? QUOTA_MESSAGE : message;
    }
    return formatApiError(err) || 'Erro ao aprovar cadastro.';
  };

  const handleApprove = async (item: PendingRegistration) => {
    setBusyId(item.id);
    setActionError(null);
    try {
      await apiService.approvePendingRegistration(item.id);
      toast.success(`Cadastro de ${item.name} aprovado`);
      window.dispatchEvent(new CustomEvent('memberUpdated'));
      afterDecision(item.id);
    } catch (err) {
      const status = (err as { status?: number }).status;
      setActionError(describeApproveError(err));
      if (status === 404) void load();
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveEdited = async (data: Record<string, unknown>) => {
    if (!editing) return;
    setEditError(null);
    try {
      await apiService.approvePendingRegistration(editing.id, data);
      toast.success(`Cadastro de ${editing.name} aprovado`);
      window.dispatchEvent(new CustomEvent('memberUpdated'));
      const id = editing.id;
      setEditing(null);
      afterDecision(id);
    } catch (err) {
      setEditError(describeApproveError(err));
      throw err;
    }
  };

  const handleReject = async () => {
    if (!rejecting) return;
    setBusyId(rejecting.id);
    setRejectError(null);
    try {
      await apiService.rejectPendingRegistration(rejecting.id);
      toast.success(`Cadastro de ${rejecting.name} rejeitado`);
      const id = rejecting.id;
      setRejecting(null);
      afterDecision(id);
    } catch (err) {
      setRejectError(formatApiError(err) || 'Erro ao rejeitar cadastro.');
    } finally {
      setBusyId(null);
    }
  };

  const editingMember = editing
    ? ({
        ...editing.payload,
        id: editing.id,
        active: true,
        congregation_id: editing.congregation_id,
        congregation: editing.congregation ?? undefined,
        groups: editing.groups,
      } as unknown as Parameters<typeof MemberForm>[0]['member'])
    : null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Cadastros pendentes"
        description="Cadastros enviados pelos links de autocadastro aguardando aprovação. Só viram membros (e contam na cota do plano) depois de aprovados."
        size="xl"
        footer={
          <div className={MODAL_FOOTER_CLASS}>
            <Button type="button" variant="secondary" onClick={onClose} className="min-h-11 w-full sm:w-auto">
              Fechar
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          {actionError ? <Alert variant="error" message={actionError} onClose={() => setActionError(null)} /> : null}

          {isLoading ? (
            <div className="flex items-center justify-center gap-3 py-10 text-muted" role="status">
              <Spinner size="sm" />
              <span>Carregando cadastros pendentes...</span>
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-start gap-3">
              <Alert variant="error" message={loadError} />
              <Button variant="secondary" onClick={() => void load()} className="min-h-11">
                Tentar novamente
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <UserCheck size={32} className="text-muted" aria-hidden="true" />
              <p className="font-medium text-foreground">Nenhum cadastro pendente</p>
              <p className="text-sm text-muted">
                Novos envios pelos links de autocadastro aparecerão aqui.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {items.map((item) => {
                const busy = busyId === item.id;
                const meta = [ageLabel(item.payload), item.congregation?.name].filter(Boolean).join(' · ');
                const submitted = formatSubmittedAt(item.created_at);
                return (
                  <li
                    key={item.id}
                    className="rounded-lg border border-primary/10 bg-white p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 flex flex-col gap-1">
                      <p className="font-medium text-foreground break-words">
                        {item.name}
                        {meta ? <span className="font-normal text-muted"> · {meta}</span> : null}
                      </p>
                      <p className="text-sm text-muted break-words">{contactSummary(item.payload)}</p>
                      <p className="text-xs text-muted">
                        {submitted ? `Enviado em ${submitted}` : 'Enviado'}
                        {item.link_name ? ` · via ${item.link_name}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:shrink-0">
                      <Button
                        type="button"
                        onClick={() => void handleApprove(item)}
                        isLoading={busy}
                        disabled={busyId !== null && !busy}
                        aria-label={`Aprovar cadastro de ${item.name}`}
                        className="min-h-11 w-full sm:w-auto"
                      >
                        Aprovar
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEditError(null);
                          setEditing(item);
                        }}
                        disabled={busyId !== null}
                        aria-label={`Editar e aprovar cadastro de ${item.name}`}
                        className="min-h-11 w-full sm:w-auto"
                      >
                        Editar e aprovar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setRejectError(null);
                          setRejecting(item);
                        }}
                        disabled={busyId !== null}
                        aria-label={`Rejeitar cadastro de ${item.name}`}
                        className="min-h-11 w-full sm:w-auto text-danger hover:bg-danger/10"
                      >
                        Rejeitar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(editing) && isOpen}
        onClose={() => setEditing(null)}
        title="Editar e aprovar cadastro"
        size="xl"
        footer={
          <div className={MODAL_FOOTER_CLASS}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditing(null)}
              className="min-h-11 w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button type="submit" form={EDIT_FORM_ID} className="min-h-11 w-full sm:w-auto">
              Salvar e aprovar
            </Button>
          </div>
        }
      >
        {editingMember ? (
          <MemberForm
            formId={EDIT_FORM_ID}
            showActions={false}
            member={editingMember}
            mode="edit"
            onSubmit={handleApproveEdited as unknown as Parameters<typeof MemberForm>[0]['onSubmit']}
            onCancel={() => setEditing(null)}
            error={editError}
          />
        ) : null}
      </Modal>

      <ConfirmDeleteModal
        isOpen={Boolean(rejecting) && isOpen}
        onClose={() => setRejecting(null)}
        onConfirm={handleReject}
        title="Rejeitar cadastro"
        message={`Rejeitar cadastro de ${rejecting?.name ?? ''}? Os dados enviados serão excluídos e a ação ficará registrada na auditoria.`}
        itemName="Cadastro"
        isLoading={busyId !== null && busyId === rejecting?.id}
        error={rejectError}
        variant="danger"
        confirmLabel="Rejeitar cadastro"
        cancelLabel="Cancelar"
      />
    </>
  );
}
