'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Pencil, Trash2, User, UserPlus } from 'lucide-react';
import { EntityDetailPageHeader } from '@/components/entity-detail';
import { Button } from '@/components/ui/Button';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { ClassFormModal } from '@/components/teaching/TeachingModals';
import { TeachingClassDetailView } from '@/components/teaching/TeachingClassDetailView';
import { ClassStatusControl } from '@/components/teaching/ClassStatusControl';
import { TeachingEmptyState } from '@/components/teaching/TeachingUi';
import type { TeachingClassStatus } from '@/types';
import { READER_TOOLTIP } from '@/components/teaching/constants';
import { useTeachingViewParams } from '@/components/teaching/useTeachingViewParams';
import { useAuth } from '@/context/AuthContext';
import apiService, { formatApiError } from '@/services/api';
import type { TeachingClass, TeachingProgram } from '@/types';
import { getCongregationDisplayName } from '@/utils/congregation';

function TeachingClassContent() {
  const { canEdit } = useAuth();
  const readOnly = canEdit === false;
  const router = useRouter();
  const params = useParams();
  const programId = String(params.programId || '');
  const classId = String(params.classId || '');
  const { congregationId, queryString } = useTeachingViewParams();

  const [loading, setLoading] = useState(true);
  const [teachingClass, setTeachingClass] = useState<TeachingClass | null>(null);
  const [program, setProgram] = useState<TeachingProgram | null>(null);
  const [congregations, setCongregations] = useState<Array<{ value: string; label: string }>>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [addMode, setAddMode] = useState<'member' | 'guest' | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const backHref = `/teaching/${programId}${queryString}`;

  const loadClass = useCallback(async () => {
    if (!classId || !programId) return;
    try {
      setLoading(true);
      setNotFound(false);
      const [classData, congregationsData] = await Promise.all([
        apiService.getTeachingClass(classId),
        apiService.listCongregations(),
      ]);

      if (classData.program_id !== programId) {
        setTeachingClass(null);
        setProgram(null);
        setNotFound(true);
        return;
      }

      setTeachingClass(classData);
      setProgram(classData.program || null);
      setCongregations(
        congregationsData.map((c: { id: string; name: string; abbreviation?: string | null }) => ({
          value: c.id,
          label: getCongregationDisplayName(c),
        }))
      );

      if (!classData.program) {
        try {
          const programData = await apiService.getTeachingProgram(programId);
          setProgram(programData);
        } catch {
          /* programa já pode vir na turma */
        }
      }
    } catch (err) {
      toast.error(formatApiError(err));
      setTeachingClass(null);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [classId, programId]);

  useEffect(() => {
    loadClass();
  }, [loadClass]);

  const programList = useMemo(() => (program ? [program] : []), [program]);
  const programOptions = useMemo(
    () => (program ? [{ value: program.id, label: program.name }] : []),
    [program]
  );

  const subtitle = teachingClass
    ? [
        teachingClass.program?.name || program?.name,
        teachingClass.congregations
          ? getCongregationDisplayName(teachingClass.congregations)
          : null,
        teachingClass.schedule || null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  if (!loading && (notFound || !teachingClass)) {
    return (
      <div className="space-y-4">
        <EntityDetailPageHeader
          backHref={backHref}
          backLabel="Voltar às turmas"
          title="Turma"
        />
        <TeachingEmptyState text="Turma não encontrada ou não pertence a este programa." />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <EntityDetailPageHeader
        backHref={backHref}
        backLabel="Turmas do programa"
        title={teachingClass?.name || 'Turma'}
        badge={
          teachingClass ? (
            <ClassStatusControl
              status={teachingClass.status}
              readOnly={readOnly}
              onChange={async (next: TeachingClassStatus) => {
                await apiService.updateTeachingClass(teachingClass.id, { status: next });
                setTeachingClass((current) => (current ? { ...current, status: next } : current));
              }}
            />
          ) : null
        }
        subtitle={loading ? 'Carregando…' : subtitle || ' '}
        actions={
          !readOnly && teachingClass ? (
            <>
              <Button
                className="min-h-11"
                onClick={() => setAddMode('member')}
              >
                <UserPlus className="mr-2 h-4 w-4" />
                Adicionar membro
              </Button>
              <Button
                variant="secondary"
                className="min-h-11"
                onClick={() => setAddMode('guest')}
              >
                <User className="mr-2 h-4 w-4" />
                Adicionar convidado
              </Button>
              <Button
                variant="secondary"
                className="min-h-11"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Editar
              </Button>
              <Button
                variant="ghost"
                className="min-h-11 text-red-600 hover:text-red-700"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Excluir
              </Button>
            </>
          ) : readOnly ? (
            <span title={READER_TOOLTIP} className="text-sm text-muted">
              Somente leitura
            </span>
          ) : null
        }
      />

      {loading || !teachingClass ? (
        <PageLoadingState label="Carregando turma…" />
      ) : (
        <TeachingClassDetailView
          teachingClass={teachingClass}
          readOnly={readOnly}
          addMode={addMode}
          onAddModeChange={setAddMode}
        />
      )}

      {teachingClass && program ? (
        <ClassFormModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          teachingClass={teachingClass}
          programs={programList}
          programOptions={programOptions}
          congregations={congregations}
          defaultCongregationId={
            teachingClass.congregation_id || program.congregation_id || congregationId
          }
          lockedProgramId={program.id}
          onSaved={async () => {
            await loadClass();
          }}
        />
      ) : null}

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Excluir turma"
        itemName={teachingClass?.name}
        message="Esta ação remove a turma e todas as matrículas. Não é possível desfazer."
        isLoading={deleting}
        onConfirm={async () => {
          if (!teachingClass) return;
          try {
            setDeleting(true);
            await apiService.deleteTeachingClass(teachingClass.id);
            toast.success('Turma excluída');
            setDeleteOpen(false);
            router.push(backHref);
          } catch (err) {
            toast.error(formatApiError(err));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}

export default function TeachingClassPage() {
  return (
    <Suspense
      fallback={<PageLoadingState label="Carregando…" />}
    >
      <TeachingClassContent />
    </Suspense>
  );
}
