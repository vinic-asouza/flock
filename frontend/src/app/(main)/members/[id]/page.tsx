'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Download, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { Spinner } from '@/components/ui/Spinner';
import { EntityDetailPageHeader } from '@/components/entity-detail';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  MemberDetailView,
  type MemberDetail,
} from '@/components/members/MemberDetailView';
import { EditMemberModal, type EditMemberData } from '@/components/members/EditMemberModal';
import { DeleteMemberModal } from '@/components/members/DeleteMemberModal';
import { ConfirmSituationChangeModal } from '@/components/members/ConfirmSituationChangeModal';
import { usePrefetchOpen } from '@/hooks/usePrefetchOpen';
import { useAuth } from '@/context/AuthContext';
import {
  memberSituationBadgeVariant,
  memberSituationLabel,
  resolveMemberSituation,
  situationToActive,
  type MemberSituation,
} from '@/lib/memberSituation';
import apiService, { formatApiError } from '@/services/api';
import { formatMemberName } from '@/utils/formatMemberName';
import { MemberAvatar } from '@/components/members/MemberAvatar';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';
const MEMBERS_LIST_QS_KEY = 'flock_members_list_qs';

function getMembersBackHref(): string {
  if (typeof window === 'undefined') return '/members';
  const qs = sessionStorage.getItem(MEMBERS_LIST_QS_KEY)?.trim();
  return qs ? `/members?${qs}` : '/members';
}

function MemberDetailContent() {
  const { canEdit } = useAuth();
  const readOnly = canEdit === false;
  const router = useRouter();
  const params = useParams();
  const memberId = String(params.id || '');
  const hasDataRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [member, setMember] = useState<MemberDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [exporting, setExporting] = useState(false);
  const editPrefetch = usePrefetchOpen<EditMemberData>();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [situationOpen, setSituationOpen] = useState(false);
  const [backHref, setBackHref] = useState('/members');

  useEffect(() => {
    setBackHref(getMembersBackHref());
  }, []);

  const loadMember = useCallback(async () => {
    if (!memberId) return;
    try {
      if (!hasDataRef.current) setLoading(true);
      setNotFound(false);
      const data = await apiService.getMember(memberId);
      hasDataRef.current = true;
      setMember(data as MemberDetail);
    } catch (err) {
      toast.error(formatApiError(err));
      hasDataRef.current = false;
      setMember(null);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  useEffect(() => {
    hasDataRef.current = false;
    setMember(null);
    loadMember();
  }, [loadMember]);

  const handleExport = async () => {
    if (!member) return;
    try {
      setExporting(true);
      const blob = await apiService.exportMemberPDF(member.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeName = member.name
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
      link.download = `ficha-${safeName || 'membro'}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Ficha de cadastro baixada com sucesso!');
    } catch (err) {
      toast.error(formatApiError(err));
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmSituationChange = async (nextSituation: MemberSituation) => {
    if (!member) return;
    try {
      const result = await apiService.setMemberStatus(member.id, { situation: nextSituation });
      setMember((prev) =>
        prev
          ? {
              ...prev,
              active: result.member.active ?? situationToActive(nextSituation),
              situation: result.member.situation ?? nextSituation,
              situation_changed_at: result.member.situation_changed_at,
            }
          : prev
      );
      window.dispatchEvent(new CustomEvent('memberUpdated'));
      toast.success(result.message || 'Situação atualizada');
    } catch (err) {
      toast.error(formatApiError(err));
      throw err;
    }
  };

  if (!loading && (notFound || !member)) {
    return (
      <div className="space-y-4">
        <EntityDetailPageHeader
          backHref={backHref}
          backLabel="Voltar aos membros"
          title="Membro"
        />
        <p className="text-sm text-gray-600">
          Não foi possível carregar este membro.
        </p>
      </div>
    );
  }

  const situation = member
    ? resolveMemberSituation(member.situation, member.active)
    : 'ativo';

  return (
    <div className="space-y-4">
      <EntityDetailPageHeader
        backHref={backHref}
        backLabel="Voltar aos membros"
        title={
          member ? (
            <span className="inline-flex min-w-0 items-center gap-3">
              <MemberAvatar name={member.name} size="md" />
              <span className="min-w-0">{formatMemberName(member.name)}</span>
            </span>
          ) : (
            'Membro'
          )
        }
        badge={
          member ? (
            <StatusBadge
              variant={memberSituationBadgeVariant(situation)}
              label={memberSituationLabel(situation)}
              size="sm"
            />
          ) : null
        }
        actions={
          member ? (
            <>
              <Button
                variant="secondary"
                className="min-h-11"
                onClick={handleExport}
                disabled={exporting}
              >
                {exporting ? (
                  <Spinner size="sm" className="mr-2" aria-hidden />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Exportar PDF
              </Button>
              <Button
                variant="secondary"
                className="min-h-11"
                disabled={readOnly || editPrefetch.opening}
                aria-busy={editPrefetch.opening}
                title={readOnly ? READER_TOOLTIP : undefined}
                onClick={() => {
                  if (!memberId) return;
                  void editPrefetch.openWith(
                    () => apiService.getMember(memberId) as Promise<EditMemberData>,
                    memberId,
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
                variant="secondary"
                className="min-h-11"
                disabled={readOnly}
                title={readOnly ? READER_TOOLTIP : undefined}
                onClick={() => setSituationOpen(true)}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Alterar situação
              </Button>
              <Button
                variant="ghost"
                className="min-h-11 text-red-600 hover:text-red-700"
                disabled={readOnly}
                title={readOnly ? READER_TOOLTIP : undefined}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Excluir
              </Button>
            </>
          ) : null
        }
      />

      {loading || !member ? (
        <PageLoadingState />
      ) : (
        <MemberDetailView member={member} />
      )}

      {member ? (
        <>
          <EditMemberModal
            isOpen={editPrefetch.isOpen}
            onClose={editPrefetch.close}
            member={editPrefetch.data}
            onSuccess={async () => {
              editPrefetch.close();
              await loadMember();
            }}
          />
          <DeleteMemberModal
            isOpen={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            memberId={member.id}
            memberName={member.name}
            onSuccess={() => {
              setDeleteOpen(false);
              router.push(backHref);
            }}
          />
          <ConfirmSituationChangeModal
            isOpen={situationOpen}
            onClose={() => setSituationOpen(false)}
            memberName={member.name}
            currentSituation={situation}
            onConfirm={handleConfirmSituationChange}
          />
        </>
      ) : null}
    </div>
  );
}

export default function MemberDetailPage() {
  return (
    <Suspense fallback={<PageLoadingState />}>
      <MemberDetailContent />
    </Suspense>
  );
}
