'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Download, Pencil, Trash2 } from 'lucide-react';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { EntityDetailPageHeader } from '@/components/entity-detail';
import { CongregationDetailView } from '@/components/congregations/CongregationDetailView';
import {
  EditCongregationModal,
  type EditCongregationData,
} from '@/components/congregations/EditCongregationModal';
import { DeleteCongregationModal } from '@/components/congregations/DeleteCongregationModal';
import { ExportCongregationMembersModal } from '@/components/congregations/ExportCongregationMembersModal';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
import apiService, { formatApiError } from '@/services/api';
import { Congregation } from '@/types/congregation';
import { getCongregationDisplayName } from '@/utils/congregation';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

function buildCongregationsBackHref(): string {
  if (typeof window === 'undefined') return '/congregations';
  const stored = sessionStorage.getItem('flock_congregation_search')?.trim();
  if (!stored) return '/congregations';
  return `/congregations?search=${encodeURIComponent(stored)}`;
}

function CongregationDetailContent() {
  const { canEdit } = useAuth();
  const readOnly = canEdit === false;
  const router = useRouter();
  const params = useParams();
  const congregationId = String(params.id || '');

  const [loading, setLoading] = useState(true);
  const [congregation, setCongregation] = useState<Congregation | null>(null);
  const [notFound, setNotFound] = useState(false);
  const editPrefetch = usePrefetchOpen<EditCongregationData>();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [membersRefreshKey, setMembersRefreshKey] = useState(0);

  const backHref = useMemo(() => buildCongregationsBackHref(), []);

  const loadCongregation = useCallback(async () => {
    if (!congregationId) return;
    try {
      setLoading(true);
      setNotFound(false);
      const data = await apiService.getCongregation(congregationId);
      setCongregation(data as Congregation);
    } catch (err) {
      toast.error(formatApiError(err));
      setCongregation(null);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [congregationId]);

  useEffect(() => {
    loadCongregation();
  }, [loadCongregation]);

  // Padrão DEV-231 item 9: atualizar contadores/chip sem F5
  useEffect(() => {
    const handleMemberUpdate = () => {
      void loadCongregation();
      setMembersRefreshKey((k) => k + 1);
    };
    window.addEventListener('memberUpdated', handleMemberUpdate);
    return () => window.removeEventListener('memberUpdated', handleMemberUpdate);
  }, [loadCongregation]);

  if (!loading && (notFound || !congregation)) {
    return (
      <div className="space-y-4">
        <EntityDetailPageHeader
          backHref={backHref}
          backLabel="Voltar às congregações"
          title="Congregação"
        />
        <p className="text-sm text-muted">Não foi possível carregar esta congregação.</p>
      </div>
    );
  }

  const canExportMembers = (congregation?.activeMembersCount ?? 0) > 0;
  const deleteDisabled = readOnly || Boolean(congregation?.is_primary);

  return (
    <div className="space-y-4">
      <EntityDetailPageHeader
        backHref={backHref}
        backLabel="Voltar às congregações"
        title={congregation ? getCongregationDisplayName(congregation) : 'Congregação'}
        badge={
          congregation?.is_primary ? (
            <StatusBadge variant="info" label="Principal" size="sm" />
          ) : null
        }
        subtitle={
          loading
            ? 'Carregando…'
            : congregation
              ? [congregation.city, congregation.state].filter(Boolean).join('/') || undefined
              : undefined
        }
        actions={
          congregation ? (
            <>
              <div className="flex flex-col items-stretch gap-1 sm:items-end">
                <Button
                  variant="secondary"
                  className="min-h-11"
                  onClick={() => setExportOpen(true)}
                  disabled={!canExportMembers}
                  title={canExportMembers ? undefined : 'Não há membros ativos para exportar'}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Exportar lista
                </Button>
                {!canExportMembers ? (
                  <p className="text-xs text-muted">Não há membros ativos para exportar.</p>
                ) : null}
              </div>
              <Button
                variant="secondary"
                className="min-h-11"
                disabled={readOnly || editPrefetch.opening}
                aria-busy={editPrefetch.opening}
                title={readOnly ? READER_TOOLTIP : undefined}
                onClick={() => {
                  if (!congregationId) return;
                  void editPrefetch.openWith(
                    () =>
                      apiService.getCongregation(congregationId) as Promise<EditCongregationData>,
                    congregationId,
                  );
                }}
              >
                {editPrefetch.opening ? (
                  <Spinner size="sm" className="mr-2" aria-hidden />
                ) : (
                  <Pencil className="mr-2 h-4 w-4" />
                )}
                Editar
              </Button>
              <Button
                variant="ghost"
                className={
                  deleteDisabled
                    ? 'min-h-11 text-muted hover:text-muted'
                    : 'min-h-11 text-red-600 hover:text-red-700'
                }
                disabled={deleteDisabled}
                title={
                  congregation.is_primary
                    ? 'A congregação principal não pode ser excluída'
                    : readOnly
                      ? READER_TOOLTIP
                      : undefined
                }
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Excluir
              </Button>
            </>
          ) : null
        }
      />

      {loading || !congregation ? (
        <PageLoadingState />
      ) : (
        <CongregationDetailView
          congregation={congregation}
          readOnly={readOnly}
          membersRefreshKey={membersRefreshKey}
          onMembersChanged={() => {
            window.dispatchEvent(new CustomEvent('memberUpdated'));
          }}
        />
      )}

      {congregation ? (
        <>
          <EditCongregationModal
            isOpen={editPrefetch.isOpen}
            onClose={editPrefetch.close}
            congregation={editPrefetch.data}
            onSuccess={async () => {
              editPrefetch.close();
              await loadCongregation();
            }}
          />

          <DeleteCongregationModal
            isOpen={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            congregationId={congregation.id}
            congregationName={congregation.name}
            activeMembersCount={congregation.activeMembersCount ?? 0}
            isPrimary={congregation.is_primary}
            onSuccess={() => {
              setDeleteOpen(false);
              router.push(backHref);
            }}
          />

          <ExportCongregationMembersModal
            isOpen={exportOpen}
            onClose={() => setExportOpen(false)}
            onExport={async (selectedFields) => {
              const { blob, filename } = await apiService.exportCongregationMembersList(
                congregation.id,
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

export default function CongregationDetailPage() {
  return (
    <Suspense fallback={<PageLoadingState />}>
      <CongregationDetailContent />
    </Suspense>
  );
}
