'use client';

import { Clipboard, Info, Trash2, User, UserPlus, XCircle } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { EntityDetailLayout, useEntityTab } from '@/components/entity-detail';
import { ContactRowsList } from '@/components/ui/ContactRow';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { IntegrationMember } from '@/types';
import { formatPhone } from '@/utils';
import {
  admissionLabels,
  buildEcclesiasticalItems,
  genderLabels,
  maritalLabels,
  statusLabels
} from './integrationLabels';

const READER_TOOLTIP = 'Seu usuário tem permissão apenas de leitura nesta igreja.';

const INTEGRATION_TABS = ['ficha', 'acompanhamento'] as const;
type IntegrationTab = (typeof INTEGRATION_TABS)[number];

const TAB_ITEMS = [
  { id: 'ficha', label: 'Ficha', panelId: 'ficha-panel' },
  { id: 'acompanhamento', label: 'Acompanhamento', panelId: 'acompanhamento-panel' }
];

const DETAIL_GRID = 'grid grid-cols-1 gap-6 min-[1920px]:grid-cols-2';

interface IntegrationDetailViewProps {
  member: IntegrationMember;
  readOnly?: boolean;
  canHardDelete?: boolean;
  discarding?: boolean;
  onConvert?: () => void;
  onDiscard?: () => void;
  onHardDelete?: () => void;
  onRemove?: () => void;
}

function SectionTitle({ children }: { children: string }) {
  return (
    <div className="min-w-0 overflow-hidden border-b border-primary/10">
      <h2 className="-mb-px inline-flex min-h-11 items-center border-b-2 border-primary py-2 text-sm font-medium text-primary">
        {children}
      </h2>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{children}</dd>
    </div>
  );
}

function formatDateSafe(date?: string | null): string {
  if (!date) return '—';
  if (date.includes('/')) return date;

  const raw = date.includes('T') ? date.split('T')[0] : date;
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
  }

  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function formatDateTimeSafe(date?: string | null): string {
  if (!date) return '—';
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return formatDateSafe(date);
  return parsed.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function calculateAgeSafe(birth?: string | null): number | null {
  if (!birth) return null;

  const raw = birth.includes('T') ? birth.split('T')[0] : birth;
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = match
    ? new Date(parseInt(match[1], 10), parseInt(match[2], 10) - 1, parseInt(match[3], 10))
    : new Date(birth);

  if (isNaN(date.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const diffMonth = today.getMonth() - date.getMonth();
  if (diffMonth < 0 || (diffMonth === 0 && today.getDate() < date.getDate())) {
    age--;
  }
  return age;
}

export function IntegrationDetailView({
  member,
  readOnly = false,
  canHardDelete = false,
  discarding = false,
  onConvert,
  onDiscard,
  onHardDelete,
  onRemove
}: IntegrationDetailViewProps) {
  const { activeTab, setActiveTab } = useEntityTab(INTEGRATION_TABS, 'ficha');
  const age = calculateAgeSafe(member.birth);
  const ecclesiasticalItems = buildEcclesiasticalItems(member);
  const inProgress = member.status === 'em_progresso';
  const integrated = member.status === 'integrado';
  const discarded = member.status === 'descartado';
  const hasContact = Boolean(member.phone || member.whatsapp);
  const admissionLabel = member.expected_admission_type
    ? admissionLabels[member.expected_admission_type] || member.expected_admission_type
    : null;
  const showHardDelete = canHardDelete && !integrated && Boolean(onHardDelete);
  // Remover da lista chama DELETE (admin/owner); editor não vê ação que falharia com 403
  const showRemoveFromList = integrated && canHardDelete && Boolean(onRemove);
  const showActions = inProgress || showRemoveFromList || showHardDelete;

  return (
    <EntityDetailLayout
      aside={
        <>
          <section className="space-y-4">
            <SectionTitle>Contatos</SectionTitle>
            <Card>
              {hasContact ? (
                <ContactRowsList labeled phone={member.phone} whatsapp={member.whatsapp} />
              ) : (
                <p className="text-sm text-muted">Nenhum contato informado.</p>
              )}
            </Card>
          </section>

          <div className="space-y-4">
            <dl>
              <Field label="Atualizado em">{formatDateTimeSafe(member.updated_at)}</Field>
            </dl>

            {showActions ? (
              <div className="flex flex-col gap-2 border-t border-primary/10 pt-4">
                {inProgress ? (
                  <>
                    <Button
                      variant="primary"
                      onClick={onConvert}
                      disabled={readOnly}
                      title={readOnly ? READER_TOOLTIP : undefined}
                      className="min-h-11 w-full"
                    >
                      <UserPlus size={16} className="mr-2 shrink-0" />
                      Integrar
                    </Button>
                    <Button
                      variant="danger"
                      onClick={onDiscard}
                      disabled={readOnly || discarding}
                      title={readOnly ? READER_TOOLTIP : undefined}
                      className="min-h-11 w-full"
                    >
                      {discarding ? (
                        <>
                          <Spinner size="sm" className="mr-2 shrink-0" />
                          Descartando...
                        </>
                      ) : (
                        <>
                          <XCircle size={16} className="mr-2 shrink-0" />
                          Descartar
                        </>
                      )}
                    </Button>
                  </>
                ) : null}
                {showRemoveFromList ? (
                  <Button
                    variant="danger"
                    onClick={onRemove}
                    disabled={readOnly}
                    title={readOnly ? READER_TOOLTIP : undefined}
                    className="min-h-11 w-full"
                  >
                    <Trash2 size={16} className="mr-2 shrink-0" />
                    Remover da lista
                  </Button>
                ) : null}
                {showHardDelete ? (
                  <Button
                    variant="danger"
                    onClick={onHardDelete}
                    disabled={readOnly}
                    title={readOnly ? READER_TOOLTIP : undefined}
                    className="min-h-11 w-full"
                  >
                    <Trash2 size={16} className="mr-2 shrink-0" />
                    Excluir
                  </Button>
                ) : null}
                {discarded && !showHardDelete ? (
                  <p className="text-xs text-muted">
                    Status Descartado. Altere o status em Editar para reativar o integrante.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </>
      }
    >
      <Tabs
        tabs={TAB_ITEMS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as IntegrationTab)}
        ariaLabel="Conteúdo do integrante"
      />
      <section
        id={`${activeTab}-panel`}
        role="tabpanel"
        aria-labelledby={`${activeTab}-tab`}
        tabIndex={0}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
      >
        {activeTab === 'ficha' ? (
          <div className={DETAIL_GRID}>
            <Card className="space-y-4">
              <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
                <User className="h-4 w-4 text-brand-500" />
                Informações pessoais
              </h3>
              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Data de nascimento">{formatDateSafe(member.birth)}</Field>
                <Field label="Idade">{age !== null ? `${age} anos` : '—'}</Field>
                <Field label="Gênero">
                  {member.gender ? genderLabels[member.gender] || member.gender : '—'}
                </Field>
                <Field label="Estado civil">
                  {member.marital_status
                    ? maritalLabels[member.marital_status] || member.marital_status
                    : '—'}
                </Field>
                <Field label="Tipo de recebimento previsto">{admissionLabel || '—'}</Field>
              </dl>
            </Card>

            {ecclesiasticalItems.length > 0 ? (
              <Card className="space-y-4">
                <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Clipboard className="h-4 w-4 text-brand-500" />
                  Informações eclesiásticas
                </h3>
                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {ecclesiasticalItems.map((item) => (
                    <Field key={item.label} label={item.label}>
                      {item.value}
                    </Field>
                  ))}
                </dl>
              </Card>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'acompanhamento' ? (
          <Card className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Info className="h-4 w-4 text-brand-500" />
              Acompanhamento
            </h3>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Responsável/Discipulador">{member.mentor?.name || '—'}</Field>
              <Field label="Contato do responsável">
                {formatPhone(member.mentor?.phone || member.mentor?.whatsapp) || '—'}
              </Field>
              <Field label="Status">{statusLabels[member.status] ?? member.status}</Field>
            </dl>
            <div>
              <dt className="text-sm font-medium text-muted">Observações</dt>
              <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm text-foreground">
                {member.notes || 'Nenhuma anotação registrada'}
              </dd>
            </div>
          </Card>
        ) : null}
      </section>
    </EntityDetailLayout>
  );
}
