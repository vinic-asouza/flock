'use client';

import { useState, useEffect } from 'react';
import { Modal, MODAL_FOOTER_CLASS } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

const LINK_FORM_ID = 'registration-link-form';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { 
  Plus, 
  Copy, 
  Trash2, 
  Edit, 
  Link as LinkIcon, 
  Calendar,
  Users,
  CheckCircle,
  PowerOff,
  Power,
  AlertTriangle
} from 'lucide-react';
import apiService, { formatApiError } from '@/services/api';
import { Congregation } from '@/types/congregation';
import { getCongregationDisplayName, getPrimaryCongregationId } from '@/utils/congregation';
import { dateTimeLocalToISO, formatDateTime, toDateTimeLocalValue } from '@/utils';

interface RegistrationLink {
  id: string;
  token: string;
  url: string;
  expires_at: string;
  max_uses?: number | null;
  current_uses: number;
  is_active: boolean;
  default_congregation_id?: string | null;
  notes?: string | null;
  created_at: string;
  is_expired: boolean;
  remaining_uses?: number | null;
  is_limit_reached: boolean;
}

export type RegistrationLinksInitialData = {
  links: RegistrationLink[];
  congregations: Congregation[];
};

export async function prefetchRegistrationLinksData(): Promise<RegistrationLinksInitialData> {
  const [linksRes, congregations] = await Promise.all([
    apiService.listRegistrationLinks(),
    apiService.listCongregations(),
  ]);
  return {
    links: linksRes.data || [],
    congregations: congregations || [],
  };
}

interface RegistrationLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  canEdit?: boolean;
  /** Prefetched by trigger (LOAD-008). */
  initialData?: RegistrationLinksInitialData | null;
}

export function RegistrationLinksModal({
  isOpen,
  onClose,
  canEdit = true,
  initialData = null,
}: RegistrationLinksModalProps) {
  const readOnly = canEdit === false;
  const [links, setLinks] = useState<RegistrationLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingLink, setEditingLink] = useState<RegistrationLink | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [linkToDelete, setLinkToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Form state
  const [expiresAt, setExpiresAt] = useState('');
  const [maxUses, setMaxUses] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [defaultCongregationId, setDefaultCongregationId] = useState('');
  const [congregationError, setCongregationError] = useState<string | null>(null);
  const [congregations, setCongregations] = useState<Congregation[]>([]);
  const [loadingCongregations, setLoadingCongregations] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setLinks(initialData.links);
      setCongregations(initialData.congregations);
      setLoading(false);
      setLoadingCongregations(false);
      setError(null);
      return;
    }
    loadLinks();
    loadCongregations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialData]);

  useEffect(() => {
    if (showCreateForm && !editingLink && !defaultCongregationId && congregations.length > 0) {
      setDefaultCongregationId(getPrimaryCongregationId(congregations));
    }
  }, [showCreateForm, editingLink, defaultCongregationId, congregations]);

  const loadLinks = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiService.listRegistrationLinks();
      setLinks(response.data || []);
    } catch (err: unknown) {
      const errorMessage = formatApiError(err);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const loadCongregations = async () => {
    try {
      setLoadingCongregations(true);
      const data = await apiService.listCongregations();
      setCongregations(data || []);
    } catch {
      setCongregations([]);
    } finally {
      setLoadingCongregations(false);
    }
  };

  const handleCreate = () => {
    setShowCreateForm(true);
    setEditingLink(null);
    resetForm();
  };

  const handleEdit = (link: RegistrationLink) => {
    setEditingLink(link);
    setShowCreateForm(true);
    setExpiresAt(toDateTimeLocalValue(link.expires_at));
    setMaxUses(link.max_uses?.toString() || '');
    setNotes(link.notes || '');
    setDefaultCongregationId(link.default_congregation_id || getPrimaryCongregationId(congregations));
    setCongregationError(null);
  };

  const resetForm = () => {
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 30); // 30 dias por padrão
    setExpiresAt(toDateTimeLocalValue(defaultDate));
    setMaxUses('');
    setNotes('Link para cadastro de novos membros.');
    setDefaultCongregationId(getPrimaryCongregationId(congregations));
    setCongregationError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!defaultCongregationId) {
      setCongregationError('Congregação é obrigatória');
      return;
    }
    
    try {
      setIsSubmitting(true);
      setError(null);
      setCongregationError(null);

      const data = {
        expires_at: dateTimeLocalToISO(expiresAt),
        max_uses: maxUses ? parseInt(maxUses) : null,
        default_congregation_id: defaultCongregationId,
        notes: notes || null,
      };

      if (editingLink) {
        await apiService.updateRegistrationLink(editingLink.id, data);
      } else {
        await apiService.createRegistrationLink(data);
      }

      await loadLinks();
      setShowCreateForm(false);
      resetForm();
      setEditingLink(null);
    } catch (err: unknown) {
      const errorMessage = formatApiError(err);
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    try {
      await apiService.deactivateRegistrationLink(id);
      await loadLinks();
    } catch (err: unknown) {
      const errorMessage = formatApiError(err);
      setError(errorMessage);
    }
  };

  const handleDeleteClick = (id: string) => {
    setLinkToDelete(id);
  };

  const handleDeleteCancel = () => {
    setLinkToDelete(null);
    setError(null);
  };

  const handleDeleteConfirm = async () => {
    if (!linkToDelete) return;

    try {
      setIsDeleting(true);
      setError(null);
      await apiService.deleteRegistrationLink(linkToDelete);
      await loadLinks();
      setLinkToDelete(null);
    } catch (err: unknown) {
      const errorMessage = formatApiError(err);
      setError(errorMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReactivate = async (id: string) => {
    try {
      await apiService.updateRegistrationLink(id, { is_active: true });
      await loadLinks();
    } catch (err: unknown) {
      const errorMessage = formatApiError(err);
      setError(errorMessage);
    }
  };

  const handleCopyLink = async (url: string, linkId: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(linkId);
      setTimeout(() => {
        setCopiedLinkId(null);
      }, 2000);
    } catch {
      // Erro já tratado pelo toast
    }
  };

  const formatDate = (dateString: string) => formatDateTime(dateString);

  const handleClose = () => {
    setShowCreateForm(false);
    setEditingLink(null);
    resetForm();
    setError(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Gerenciar Links de Registro Público"
      size="xl"
      closeOnOverlayClick={!isSubmitting}
      closeOnEscape={!isSubmitting}
      footer={
        showCreateForm ? (
          <div className={MODAL_FOOTER_CLASS}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowCreateForm(false);
                setEditingLink(null);
                resetForm();
              }}
              disabled={isSubmitting}
              className="min-h-11 w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form={LINK_FORM_ID}
              isLoading={isSubmitting}
              className="min-h-11 w-full sm:w-auto"
            >
              {editingLink ? 'Salvar Alterações' : 'Criar Link'}
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col min-h-0 p-4 sm:p-6">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg mb-6">
            <p className="text-sm font-medium text-red-600">{error}</p>
          </div>
        )}

        {!showCreateForm ? (
          <>
            {links.length > 0 && (
              <div className="flex flex-col gap-3 mb-6 sm:flex-row sm:justify-between sm:items-center">
                <p className="text-sm text-muted flex-1 min-w-0">
                  Crie links e compartilhe com a igreja para que membros possam se cadastrar utilizando o autocadastro.
                </p>
                {!readOnly && (
                <Button onClick={handleCreate} className="inline-flex items-center justify-center gap-2 shrink-0 min-h-11 w-full sm:w-auto">
                  <Plus size={18} />
                  Novo Link
                </Button>
                )}
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Spinner size="lg" />
              </div>
            ) : links.length === 0 ? (
              <div className="text-center py-12">
                <LinkIcon className="mx-auto text-brand-500 mb-4" size={48} />
                <p className="text-muted mb-4">Nenhum link de registro criado ainda.</p>
                {!readOnly && (
                <Button onClick={handleCreate}>Criar Primeiro Link</Button>
                )}
              </div>
            ) : (
              <div className="space-y-4 overflow-y-auto max-h-[min(60vh,50dvh)] sm:max-h-[60vh] pr-1 sm:pr-2">
                {links.map((link) => (
                  <div
                    key={link.id}
                    className={`p-4 border rounded-lg ${
                      !link.is_active || link.is_expired || link.is_limit_reached
                        ? 'bg-canvas border-primary/10'
                        : 'bg-white border-primary/10'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <LinkIcon size={18} className="text-muted shrink-0" />
                          <h3 className="font-medium text-foreground break-words">
                            {link.notes || 'Link de autocadastro'}
                          </h3>
                          {!link.is_active && (
                            <span className="px-2 py-1 text-xs bg-gray-200 text-brand-700 rounded">
                              Desativado
                            </span>
                          )}
                          {link.is_expired && (
                            <span className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded">
                              Expirado
                            </span>
                          )}
                          {link.is_limit_reached && (
                            <span className="px-2 py-1 text-xs bg-orange-100 text-orange-700 rounded">
                              Limite Atingido
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col gap-1 text-sm text-muted mb-2 sm:flex-row sm:items-center sm:gap-4 sm:flex-wrap">
                          <div className="flex items-center gap-1">
                            <Calendar size={14} />
                            <span>Link criado em {formatDate(link.created_at)}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar size={14} />
                            <span>Expira em: {formatDate(link.expires_at)}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Users size={14} />
                            <span>
                              {link.current_uses} {link.max_uses ? `de ${link.max_uses}` : ''} usos
                            </span>
                          </div>
                          {link.default_congregation_id && (
                            <div className="flex items-center gap-1">
                              <span>
                                Congregação:{' '}
                                {getCongregationDisplayName(
                                  congregations.find((c) => c.id === link.default_congregation_id)
                                ) || 'Definida'}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col gap-2 mt-3 sm:flex-row sm:items-center">
                          <input
                            type="text"
                            value={link.url}
                            readOnly
                            className="w-full min-w-0 flex-1 px-3 py-2 text-sm border border-primary/15 rounded-lg bg-canvas"
                          />
                          {link.is_active && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleCopyLink(link.url, link.id)}
                              className="inline-flex items-center justify-center gap-1 min-h-11 w-full sm:w-auto"
                            >
                              {copiedLinkId === link.id ? (
                                <>
                                  <CheckCircle size={14} />
                                  Link Copiado!
                                </>
                              ) : (
                                <>
                                  <Copy size={14} />
                                  Copiar
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                      {!readOnly && (
                      <div className="flex flex-wrap items-center gap-2 sm:ml-4 sm:shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleEdit(link)}
                          disabled={loading}
                          className="inline-flex items-center justify-center gap-1 min-h-11 flex-1 sm:flex-initial"
                        >
                          <Edit size={16} />
                          Editar
                        </Button>
                        {link.is_active ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleDeactivate(link.id)}
                            disabled={loading}
                            className="inline-flex items-center justify-center gap-1 min-h-11 flex-1 sm:flex-initial"
                            title="Desativar link"
                          >
                            <PowerOff size={16} />
                            Desativar
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleReactivate(link.id)}
                              disabled={loading}
                              className="inline-flex items-center justify-center gap-1 min-h-11 flex-1 sm:flex-initial"
                              title="Reativar link"
                            >
                              <Power size={16} />
                              Reativar
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleDeleteClick(link.id)}
                              disabled={loading}
                              className="inline-flex items-center justify-center gap-1 min-h-11 flex-1 sm:flex-initial"
                              title="Excluir permanentemente"
                            >
                              <Trash2 size={16} />
                              Excluir
                            </Button>
                          </>
                        )}
                      </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <form id={LINK_FORM_ID} onSubmit={handleSubmit} className="space-y-6">
            <h3 className="text-lg font-medium text-foreground">
              {editingLink ? 'Editar Link' : 'Criar Novo Link'}
            </h3>

            <Input
              label="Data de Expiração *"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              required
              helperText="O formato exibido neste campo segue o idioma e fuso do navegador; a data é salva em ISO no servidor."
            />

            <Select
              label="Congregação *"
              value={defaultCongregationId}
              onChange={(value) => {
                setDefaultCongregationId(value);
                if (value) setCongregationError(null);
              }}
              options={congregations.map((c) => ({
                value: c.id,
                label: getCongregationDisplayName(c),
              }))}
              placeholder={loadingCongregations ? 'Carregando...' : 'Selecione a congregação'}
              error={congregationError || undefined}
              disabled={isSubmitting || loadingCongregations}
            />

            <Input
              label="Número Máximo de Usos (deixe vazio para ilimitado)"
              type="number"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              min="1"
              placeholder="Ex: 100"
            />

            <div>
              <label className="block text-sm font-medium text-brand-700 mb-1">
                Notas (opcional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 border border-primary/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500/25"
                rows={3}
              />
            </div>
          </form>
        )}
      </div>

      {/* Modal de confirmação de exclusão */}
      <Modal
        isOpen={linkToDelete !== null}
        onClose={handleDeleteCancel}
        title="Confirmar Exclusão"
        size="sm"
        closeOnOverlayClick={!isDeleting}
        closeOnEscape={!isDeleting}
        footer={
          <div className={MODAL_FOOTER_CLASS}>
            <Button
              variant="secondary"
              onClick={handleDeleteCancel}
              disabled={isDeleting}
              className="min-h-11 w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteConfirm}
              isLoading={isDeleting}
              className="min-h-11 w-full sm:w-auto"
            >
              Excluir
            </Button>
          </div>
        }
      >
        <div className="p-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg mb-6">
              <p className="text-sm font-medium text-red-600">{error}</p>
            </div>
          )}

          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            
            <h3 className="text-lg font-medium text-foreground mb-2">
              Excluir Link Permanentemente
            </h3>
            
            <p className="text-sm text-muted mb-6">
              Tem certeza que deseja excluir permanentemente este link? 
              Esta ação não pode ser desfeita.
            </p>
          </div>
        </div>
      </Modal>
    </Modal>
  );
}

