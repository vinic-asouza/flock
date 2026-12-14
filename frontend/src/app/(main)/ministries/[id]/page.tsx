'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Download, Pencil, Trash2, UserPlus } from 'lucide-react';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { EntityDetailPageHeader } from '@/components/entity-detail';
import { GroupForm } from '@/components/groups/GroupForm';
import { MinistryDetailView } from '@/components/groups/MinistryDetailView';
import { ExportGroupMembersModal } from '@/components/groups/ExportGroupMembersModal';
import {
  prefetchAddMemberOptions,
  type ChurchMemberOption,
} from '@/components/groups/AddMemberToMinistryModal';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
import apiService, { formatApiError } from '@/services/api';
import { GroupPayload, GroupWithMembers } from '@/types';
import { getCongregationDisplayName } from '@/utils/congregation';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';
const MINISTRIES_LIST_QS_KEY = 'flock_ministries_list_qs';

type GroupFormData = {
  name: string;
  description?: string;
  congregation_id: string;
  responsible_id?: string | null;
  status: boolean;
};

function getMinistriesBackHref(): string {
  if (typeof window === 'undefined') return '/ministries';
  try {
    const qs = sessionStorage.getItem(MINISTRIES_LIST_QS_KEY)?.trim();
    return qs ? `/ministries?${qs}` : '/ministries';
  } catch {
    return '/ministries';
  }
}

function isForbiddenError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const withMeta = err as Error & {
    response?: { status?: number };
    originalError?: { error?: string };
    status?: number;
  };
  if (withMeta.response?.status === 403 || withMeta.status === 403) return true;
  const msg = `${err.message} ${withMeta.originalError?.error || ''}`.toLowerCase();
  return msg.includes('sem acesso') || msg.includes('403');
}

function MinistryDetailContent() {
  const { canEdit } = useAuth();
  const readOnly = canEdit === false;
  const router = useRouter();
  const params = useParams();
  const groupId = String(params.id || '');

  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState<GroupWithMembers | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const addMemberPrefetch = usePrefetchOpen<ChurchMemberOption[]>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const requestAddMember = useCallback(() => {
    if (readOnly) return;
    void addMemberPrefetch.openWith(() =>
      prefetchAddMemberOptions(group?.congregation_id || undefined),
    );
  }, [readOnly, addMemberPrefetch, group?.congregation_id]);
  const [backHref, setBackHref] = useState('/ministries');

  useEffect(() => {
    setBackHref(getMinistriesBackHref());
  }, []);

  useEffect(() => {
    if (groupId === 'new') {
      if (canEdit === false) {
        setForbidden(true);
        setNotFound(false);
        setLoading(false);
        return;
      }
      router.replace('/ministries?create=1');
    }
  }, [groupId, canEdit, router]);

  const loadGroup = useCallback(async (options?: { silent?: boolean }) => {
    if (!groupId || groupId === 'new') return;
    const silent = options?.silent === true;
    try {
      if (!silent) {
        setLoading(true);
      }
      setNotFound(false);
      setForbidden(false);
      const data = await apiService.getGroup(groupId);
      setGroup(data);
    } catch (err) {
      const message = formatApiError(err);
      if (/não encontrado/i.test(message)) {
        toast.error(message, { id: 'ministry-not-found' });
      } else {
        toast.error(message);
      }
      setGroup(null);
      if (isForbiddenError(err)) {
        setForbidden(true);
        setNotFound(false);
      } else {
        setNotFound(true);
        setForbidden(false);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [groupId]);

  useEffect(() => {
    loadGroup();
  }, [loadGroup]);

  const ensureGroupStillExists = async (): Promise<boolean> => {
    try {
      await apiService.getGroup(groupId);
      return true;
    } catch (err) {
      toast.error(formatApiError(err));
      setGroup(null);
      if (isForbiddenError(err)) {
        setForbidden(true);
        setNotFound(false);
      } else {
        setNotFound(true);
        setForbidden(false);
      }
      setEditOpen(false);
      setDeleteOpen(false);
      addMemberPrefetch.close();
      return false;
    }
  };

  const handleEditOpen = async () => {
    if (readOnly) return;
    const ok = await ensureGroupStillExists();
    if (ok) setEditOpen(true);
  };

  const handleDeleteOpen = async () => {
    if (readOnly) return;
    const ok = await ensureGroupStillExists();
    if (ok) setDeleteOpen(true);
  };

  const handleEditGroup = async (data: GroupFormData) => {
    try {
      setIsSubmitting(true);
      await apiService.updateGroup(groupId, data as Partial<GroupPayload>);
      toast.success('Ministério atualizado com sucesso!');
      setEditOpen(false);
      await loadGroup();
    } catch (err) {
      toast.error(formatApiError(err));
      if (isForbiddenError(err) || /não encontrado/i.test(formatApiError(err))) {
        setEditOpen(false);
        await loadGroup();
      }
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteGroup = async () => {
    try {
      setIsSubmitting(true);
      await apiService.deleteGroup(groupId);
      toast.success('Ministério excluído com sucesso!');
      setDeleteOpen(false);
      router.push(backHref);
    } catch (err) {
      toast.error(formatApiError(err));
      if (isForbiddenError(err) || /não encontrado/i.test(formatApiError(err))) {
        setDeleteOpen(false);
        await loadGroup();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (groupId === 'new' && canEdit !== false) {
    return <PageLoadingState label="Abrindo formulário…" />;
  }

  if (!loading && (notFound || forbidden || !group)) {
    return (
      <div className="space-y-4">
        <EntityDetailPageHeader
          backHref={backHref}
          backLabel="Voltar aos ministérios"
          title="Ministério"
        />
        <p className="text-sm text-muted">
          {forbidden
            ? 'Você não tem acesso a este ministério.'
            : 'Ministério não encontrado.'}
        </p>
      </div>
    );
  }

  const editFormId = 'edit-ministry-form';

  return (
    <div className="space-y-4">
      <EntityDetailPageHeader
        backHref={backHref}
        backLabel="Voltar aos ministérios"
        title={group?.name || 'Ministério'}
        badge={
          group ? (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                group.status ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-muted'
              }`}
            >
              {group.status ? 'Ativo' : 'Inativo'}
            </span>
          ) : null
        }
        subtitle={
          loading
            ? 'Carregando…'
            : group
              ? getCongregationDisplayName(group.congregations) || undefined
              : undefined
        }
        actions={
          group ? (
            <>
              <Button
                className="min-h-11"
                disabled={readOnly || addMemberPrefetch.opening}
                aria-busy={addMemberPrefetch.opening}
                title={readOnly ? READER_TOOLTIP : undefined}
                onClick={requestAddMember}
              >
                {addMemberPrefetch.opening ? (
                  <Spinner size="sm" className="mr-2" aria-hidden />
                ) : (
                  <UserPlus className="mr-2 h-4 w-4" />
                )}
                Adicionar membro
              </Button>
              <Button
                variant="secondary"
                className="min-h-11"
                onClick={() => setExportOpen(true)}
              >
                <Download className="mr-2 h-4 w-4" />
                Exportar PDF
              </Button>
              <Button
                variant="secondary"
                className="min-h-11"
                disabled={readOnly}
                title={readOnly ? READER_TOOLTIP : undefined}
                onClick={handleEditOpen}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Editar
              </Button>
              <Button
                variant="ghost"
                className="min-h-11 text-red-600 hover:text-red-700"
                disabled={readOnly}
                title={readOnly ? READER_TOOLTIP : undefined}
                onClick={handleDeleteOpen}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Excluir
              </Button>
            </>
          ) : null
        }
      />

      {loading || !group ? (
        <PageLoadingState />
      ) : (
        <MinistryDetailView
          group={group}
          readOnly={readOnly}
          onRosterChange={() => loadGroup({ silent: true })}
          addMemberOpen={addMemberPrefetch.isOpen}
          onAddMemberOpenChange={(open) => {
            if (!open) addMemberPrefetch.close();
          }}
          addMemberOpening={addMemberPrefetch.opening}
          onRequestAddMember={requestAddMember}
          addMemberInitialOptions={addMemberPrefetch.data}
        />
      )}

      {group ? (
        <>
          <Modal
            isOpen={editOpen}
            onClose={() => setEditOpen(false)}
            title="Editar Ministério"
            size="lg"
            closeOnOverlayClick={!isSubmitting}
            closeOnEscape={!isSubmitting}
            footer={
              <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditOpen(false)}
                  disabled={isSubmitting}
                  className="min-h-11 w-full sm:w-auto"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  form={editFormId}
                  isLoading={isSubmitting}
                  disabled={isSubmitting}
                  className="min-h-11 w-full sm:w-auto"
                >
                  Salvar Alterações
                </Button>
              </div>
            }
          >
            <GroupForm
              formId={editFormId}
              showActions={false}
              mode="edit"
              group={group}
              onSubmit={handleEditGroup}
              onCancel={() => setEditOpen(false)}
              isLoading={isSubmitting}
            />
          </Modal>

          <Modal
            isOpen={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            title="Excluir Ministério"
            size="md"
            closeOnOverlayClick={!isSubmitting}
            closeOnEscape={!isSubmitting}
            footer={
              <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end sm:gap-3 sm:p-6">
                <Button
                  variant="secondary"
                  onClick={() => setDeleteOpen(false)}
                  disabled={isSubmitting}
                  className="min-h-11 w-full sm:w-auto"
                >
                  Cancelar
                </Button>
                <Button
                  variant="danger"
                  onClick={handleDeleteGroup}
                  isLoading={isSubmitting}
                  className="min-h-11 w-full sm:w-auto"
                >
                  <Trash2 size={16} className="mr-2 shrink-0" />
                  Excluir ministério
                </Button>
              </div>
            }
          >
            <div className="p-4 sm:p-6">
              <p className="break-words text-brand-700">
                Tem certeza que deseja excluir o ministério{' '}
                <strong>{group.name?.trim() || 'sem nome'}</strong>? Os membros deixarão de estar
                vinculados a este ministério. Esta ação não pode ser desfeita.
              </p>
            </div>
          </Modal>

          <ExportGroupMembersModal
            isOpen={exportOpen}
            onClose={() => setExportOpen(false)}
            onExport={async (selectedFields) => {
              const { blob, filename } = await apiService.exportGroupMembersList(
                groupId,
                selectedFields
              );
              const url = window.URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = filename;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              window.URL.revokeObjectURL(url);
              toast.success('PDF exportado com sucesso!');
            }}
          />
        </>
      ) : null}
    </div>
  );
}

export default function MinistryDetailPage() {
  return (
    <Suspense fallback={<PageLoadingState />}>
      <MinistryDetailContent />
    </Suspense>
  );
}
