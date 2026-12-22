'use client';

import { useState, useEffect, useRef } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { apiService, formatApiError } from '@/services/api';
import { formatMemberName } from '@/utils/formatMemberName';
import { getCongregationDisplayName } from '@/utils/congregation';
import { resolveAuditPersonLabel } from '@/utils/auditPersonLabel';
import {
  collectAuditPersonIds,
  fetchMemberNamesByIds,
} from '@/utils/auditMemberNameLookup';
import { formatDate, formatDateTime, formatPhone } from '@/utils';
import toast from 'react-hot-toast';
import {
  FileText,
  Filter,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  User,
} from 'lucide-react';
import { PageLoadingState } from '@/components/ui/PageLoadingState';
import { Spinner } from '@/components/ui/Spinner';

interface AuditActor {
  id: string;
  email: string | null;
  displayName: string;
}

interface AuditLog {
  id: string;
  entity: string;
  entity_id: string;
  action: 'create' | 'update' | 'delete' | 'convert' | 'import' | 'export' | 'deactivate';
  changes_before: Record<string, unknown> | null;
  changes_after: Record<string, unknown> | null;
  user_id: string;
  church_id: string;
  created_at: string;
  actor: AuditActor;
}

const ACTION_LABELS: Record<string, string> = {
  create: 'Criou',
  update: 'Atualizou',
  delete: 'Excluiu',
  activate: 'Ativou',
  deactivate: 'Inativou',
  convert: 'Converteu',
  import: 'Importou',
  export: 'Exportou',
};

const ENTITY_LABELS: Record<string, string> = {
  member: 'membro',
  congregation: 'congregação',
  church: 'igreja',
  account: 'conta',
  group: 'ministério',
  calendar_item: 'evento',
  integration_member: 'integração',
  public_registration_link: 'link de cadastro',
  public_integration_link: 'link de integração',
  member_group: 'vínculo com ministério',
  church_user: 'usuário',
};

const FIELD_LABELS: Record<string, string> = {
  name: 'Nome',
  email: 'E-mail',
  phone: 'Telefone',
  birth: 'Data de nascimento',
  gender: 'Gênero',
  marital_status: 'Estado civil',
  occupation: 'Ocupação',
  city: 'Cidade',
  state: 'Estado',
  address: 'Endereço',
  active: 'Ativo (derivado)',
  situation: 'Situação',
  denomination: 'Denominação',
  cnpj: 'CNPJ',
  email_church: 'E-mail da igreja',
  phone_church: 'Telefone da igreja',
  type: 'Tipo',
  description: 'Descrição',
  status: 'Status',
  role: 'Papel',
  title: 'Título',
  start_at: 'Início',
  end_at: 'Fim',
  abbreviation: 'Abreviação',
  leader: 'Líder',
  congregation_id: 'Congregação',
  expected_congregation_id: 'Congregação prevista',
  default_congregation_id: 'Congregação do link',
  notes: 'Observações',
  is_active: 'Ativo',
  expires_at: 'Expira em',
  max_uses: 'Limite de usos',
  responsible_id: 'Responsável',
  mentor_id: 'Mentor',
  member_name: 'Membro',
  group_name: 'Ministério',
};

const normalizeAuditComparable = (value: unknown): unknown => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string' && value.trim() === '') return null;
  return value;
};

const ENTITY_FILTER_OPTIONS = [
  { value: '', label: 'Todos os tipos' },
  { value: 'member', label: 'Membros' },
  { value: 'church', label: 'Igreja' },
  { value: 'account', label: 'Conta' },
  { value: 'congregation', label: 'Congregações' },
  { value: 'group', label: 'Ministérios' },
  { value: 'integration_member', label: 'Integração' },
  { value: 'church_user', label: 'Usuários' },
];

const ACTION_FILTER_OPTIONS = [
  { value: '', label: 'Todas as ações' },
  { value: 'create', label: 'Criação' },
  { value: 'update', label: 'Atualização' },
  { value: 'activate', label: 'Ativação' },
  { value: 'deactivate', label: 'Inativação' },
  { value: 'delete', label: 'Exclusão' },
  { value: 'import', label: 'Importação' },
  { value: 'export', label: 'Exportação' },
];

const isMemberListTransfer = (log: AuditLog) =>
  (log.action === 'import' || log.action === 'export') &&
  (log.entity === 'church' ||
    log.entity === 'integration_member' ||
    log.entity === 'group' ||
    log.changes_after?.list_type === 'members' ||
    log.changes_after?.list_type === 'groups' ||
    log.changes_after?.list_type === 'group_members' ||
    log.changes_after?.list_type === 'congregation_members' ||
    log.changes_after?.list_type === 'integration_members' ||
    log.changes_after?.list_type === 'integration_member');

const FIELDS_BY_ENTITY: Record<string, string[]> = {
  member: ['name', 'email', 'phone', 'birth', 'gender', 'marital_status', 'occupation', 'city', 'state', 'address', 'active', 'situation', 'congregation_id'],
  church: ['name', 'denomination', 'address', 'city', 'state', 'cnpj', 'email_church', 'phone_church'],
  account: ['email', 'phone'],
  congregation: ['name', 'abbreviation', 'leader', 'phone', 'address', 'city', 'state'],
  group: ['name', 'description', 'status', 'congregation_id', 'responsible_id'],
  member_group: ['member_name', 'group_name'],
  calendar_item: ['title', 'description', 'type', 'status', 'start_at', 'end_at'],
  integration_member: [
    'status',
    'responsible_id',
    'mentor_id',
    'expected_congregation_id',
    'name',
    'email',
    'phone',
    'city',
    'state',
    'notes',
  ],
  public_integration_link: [
    'notes',
    'is_active',
    'expires_at',
    'max_uses',
    'default_congregation_id',
  ],
  church_user: ['email', 'role', 'status'],
};

const DEFAULT_DIFF_FIELDS = [
  'name', 'email', 'phone', 'birth', 'gender', 'marital_status', 'occupation',
  'city', 'state', 'address', 'active', 'type', 'description', 'status', 'title',
];

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [filters, setFilters] = useState({
    action: '',
    entity: '',
  });
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());
  /** id → nome amigável (DEV-235 item 7: histórico de congregação do membro) */
  const [congregationNamesById, setCongregationNamesById] = useState<Record<string, string>>({});
  /** id → nome (responsável/mentor no histórico de integração/ministério) */
  const [memberNamesById, setMemberNamesById] = useState<Record<string, string>>({});
  const memberNamesByIdRef = useRef(memberNamesById);
  memberNamesByIdRef.current = memberNamesById;

  useEffect(() => {
    let cancelled = false;
    const loadCongregationNames = async () => {
      try {
        const congregations = await apiService.listCongregations();
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const congregation of congregations) {
          const label = getCongregationDisplayName(congregation);
          if (congregation.id && label) {
            map[congregation.id] = label;
          }
        }
        setCongregationNamesById(map);
      } catch {
        // Histórico continua funcional; nomes ficam como UUID se a lista falhar
      }
    };
    void loadCongregationNames();
    return () => {
      cancelled = true;
    };
  }, []);

  const resolvePersonNamesForLogs = async (nextLogs: AuditLog[]) => {
    const ids = collectAuditPersonIds(nextLogs);
    const missing = ids.filter((id) => !memberNamesByIdRef.current[id]);
    if (missing.length === 0) return;

    // Só os IDs do histórico — getMember por id (listMembers limita a 100)
    const resolved = await fetchMemberNamesByIds(missing, async (id) => {
      try {
        return await apiService.getMember(id);
      } catch {
        return null;
      }
    });
    if (Object.keys(resolved).length === 0) return;

    setMemberNamesById((prev) => ({ ...prev, ...resolved }));
  };

  const fetchLogs = async (page = 1) => {
    try {
      setLoading(true);
      setError(null);
      setExpandedLogs(new Set());

      const isStatusChangeFilter =
        filters.action === 'activate' || filters.action === 'deactivate';

      const response = await apiService.getAuditLogs({
        page,
        limit: pagination.limit,
        entity: filters.entity || undefined,
        action: isStatusChangeFilter ? undefined : filters.action || undefined,
        member_status_change: isStatusChangeFilter
          ? (filters.action as 'activate' | 'deactivate')
          : undefined,
      });

      const nextLogs = response.data as unknown as AuditLog[];
      setLogs(nextLogs);
      setPagination({
        page: response.pagination.page,
        limit: response.pagination.limit,
        total: response.pagination.total,
        totalPages: response.pagination.totalPages,
      });
      void resolvePersonNamesForLogs(nextLogs);
    } catch (err: unknown) {
      const errorMessage = formatApiError(err);
      toast.error(errorMessage);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage === pagination.page || loading) return;
    if (pagination.totalPages > 0 && newPage > pagination.totalPages) return;
    fetchLogs(newPage);
  };

  const toggleExpanded = (logId: string) => {
    setExpandedLogs((prev) => {
      const next = new Set(prev);
      if (next.has(logId)) next.delete(logId);
      else next.add(logId);
      return next;
    });
  };

  const isActivationChange = (log: AuditLog) => {
    if (log.action !== 'update') return false;
    const before = log.changes_before;
    const after = log.changes_after;
    if (!before || !after) return false;

    if (log.entity === 'group') {
      if (before.status === after.status) return false;
      const fieldsToCheck = FIELDS_BY_ENTITY.group.filter((f) => f !== 'status');
      return !fieldsToCheck.some(
        (field) =>
          normalizeAuditComparable(before[field]) !== normalizeAuditComparable(after[field])
      );
    }

    if (before.active === after.active) return false;
    const fieldsToCheck = FIELDS_BY_ENTITY.member.filter((f) => f !== 'active');
    return !fieldsToCheck.some((field) => before[field] !== after[field]);
  };

  const getRealAction = (log: AuditLog) => {
    if (isActivationChange(log) && log.changes_after) {
      if (log.entity === 'group') {
        return log.changes_after.status ? 'activate' : 'deactivate';
      }
      return log.changes_after.active ? 'activate' : 'deactivate';
    }
    return log.action;
  };

  const getTargetName = (log: AuditLog): string => {
    if (log.entity === 'church') {
      const name = log.changes_after?.name ?? log.changes_before?.name;
      return name ? String(name) : 'Igreja';
    }
    if (log.entity === 'account') {
      const email = log.changes_after?.email ?? log.changes_before?.email;
      return email ? String(email) : 'Conta';
    }
    if (log.entity === 'church_user') {
      const email = log.changes_after?.email ?? log.changes_before?.email;
      return email ? String(email) : 'Usuário';
    }
    if (log.entity === 'calendar_item') {
      const title = log.changes_after?.title ?? log.changes_before?.title;
      return title ? String(title) : 'Evento';
    }
    if (log.entity === 'public_registration_link' || log.entity === 'public_integration_link') {
      const notes = log.changes_after?.notes ?? log.changes_before?.notes;
      if (notes && String(notes).trim()) return String(notes);
      return 'Link de cadastro';
    }
    if (log.entity === 'member_group') {
      const memberName =
        log.changes_after?.member_name ?? log.changes_before?.member_name ?? null;
      const groupName =
        log.changes_after?.group_name ?? log.changes_before?.group_name ?? null;
      if (memberName && groupName) {
        return `${String(memberName)} → ${String(groupName)}`;
      }
      if (memberName) return String(memberName);
      if (groupName) return String(groupName);
      return 'Vínculo';
    }
    if (log.entity === 'congregation' || log.entity === 'group') {
      const name = log.changes_after?.name ?? log.changes_before?.name;
      return name ? String(name) : 'Registro';
    }

    const name =
      log.changes_after?.name ??
      log.changes_before?.name ??
      null;

    if (name) return formatMemberName(String(name));
    return 'Registro';
  };

  const getChangedFields = (log: AuditLog) => {
    const before = log.changes_before;
    const after = log.changes_after;
    if (!before || !after) return [];

    const fields = FIELDS_BY_ENTITY[log.entity] ?? DEFAULT_DIFF_FIELDS;
    const changes: Array<{ field: string; before: unknown; after: unknown }> = [];

    fields.forEach((field) => {
      const beforeValue = normalizeAuditComparable(before[field]);
      const afterValue = normalizeAuditComparable(after[field]);
      if (beforeValue !== afterValue) {
        changes.push({ field, before: before[field], after: after[field] });
      }
    });

    return changes;
  };

  const formatFieldName = (field: string) => FIELD_LABELS[field] || field;

  const formatFieldValue = (value: unknown, field: string, entity?: string) => {
    if (value === null || value === undefined || value === '') return 'Não informado';
    if (field === 'active' || field === 'is_active') return value ? 'Ativo' : 'Inativo';
    if (field === 'status') {
      if (entity === 'integration_member' && typeof value === 'string') {
        const integrationStatusLabels: Record<string, string> = {
          em_progresso: 'Em progresso',
          integrado: 'Integrado',
          descartado: 'Descartado',
        };
        return integrationStatusLabels[value] || value;
      }
      if (typeof value === 'boolean') return value ? 'Ativo' : 'Inativo';
      if (typeof value === 'string') {
        const statusLabels: Record<string, string> = {
          ativo: 'Ativo',
          inativo: 'Inativo',
          active: 'Ativo',
          disabled: 'Desativado',
          invited: 'Convidado',
        };
        return statusLabels[value] || value;
      }
      return String(value);
    }
    if (field === 'role' && typeof value === 'string') {
      const roleLabels: Record<string, string> = {
        owner: 'Conta Principal',
        admin: 'Administrador',
        editor: 'Editor',
        reader: 'Leitor',
      };
      return roleLabels[value] || value;
    }
    if ((field === 'phone' || field === 'phone_church') && typeof value === 'string') {
      return formatPhone(value) || value;
    }
    if (
      (field === 'congregation_id' ||
        field === 'expected_congregation_id' ||
        field === 'default_congregation_id') &&
      typeof value === 'string'
    ) {
      return congregationNamesById[value] || value;
    }
    if ((field === 'responsible_id' || field === 'mentor_id') && typeof value === 'string') {
      return resolveAuditPersonLabel(value, memberNamesById);
    }
    if (field === 'situation') {
      const labels: Record<string, string> = {
        ativo: 'Ativo',
        inativo: 'Inativo',
        transferido: 'Transferido',
        desligado: 'Desligado',
        falecido: 'Falecido',
      };
      return typeof value === 'string' ? labels[value] || value : String(value ?? '—');
    }
    if (
      (field === 'birth' || field === 'admission_date' || field === 'wedding_date' || field === 'baptism_date') &&
      (typeof value === 'string' || value instanceof Date)
    ) {
      return formatDate(value) || 'Não informado';
    }
    if (
      (field === 'start_at' || field === 'end_at' || field === 'expires_at') &&
      (typeof value === 'string' || typeof value === 'number' || value instanceof Date)
    ) {
      return formatDateTime(typeof value === 'number' ? new Date(value) : value);
    }
    return String(value);
  };

  const getActorLabel = (log: AuditLog) => {
    const publicEvent =
      log.changes_after?.event ?? log.changes_before?.event;
    if (
      publicEvent === 'public_registration' ||
      publicEvent === 'public_integration'
    ) {
      const linkName = log.changes_after?.link_name ?? log.changes_before?.link_name;
      if (typeof linkName === 'string' && linkName.trim()) {
        return `Cadastro público (link: ${linkName.trim()})`;
      }
      return 'Cadastro público';
    }
    return log.actor?.displayName || log.actor?.email || 'Usuário indisponível';
  };

  const getSummaryLine = (log: AuditLog) => {
    if (isMemberListTransfer(log)) {
      if (log.action === 'export') {
        if (log.changes_after?.list_type === 'groups') {
          return 'Exportou uma lista de ministérios';
        }
        if (log.changes_after?.list_type === 'group_members') {
          const groupName = log.changes_after?.group_name;
          return groupName
            ? `Exportou a lista de membros do ministério “${String(groupName)}”`
            : 'Exportou a lista de membros de um ministério';
        }
        if (log.changes_after?.list_type === 'congregation_members') {
          const congregationName = log.changes_after?.congregation_name;
          return congregationName
            ? `Exportou a lista de membros da congregação “${String(congregationName)}”`
            : 'Exportou a lista de membros de uma congregação';
        }
        if (log.changes_after?.list_type === 'integration_members') {
          return 'Exportou uma lista de integrantes';
        }
        if (log.changes_after?.list_type === 'integration_member') {
          const name = log.changes_after?.name;
          return name
            ? `Exportou a ficha do integrante “${String(name)}”`
            : 'Exportou a ficha de um integrante';
        }
        return 'Exportou uma lista de membros';
      }
      return 'Importou uma lista de membros';
    }

    const action = getRealAction(log);
    const actionLabel = ACTION_LABELS[action] || 'Alterou';
    const entityLabel = ENTITY_LABELS[log.entity] || 'registro';
    const target = getTargetName(log);
    if (log.changes_after?.event === 'church_registered') {
      return `Cadastrou a igreja “${target}”`;
    }
    if (log.changes_after?.event === 'free_plan_activated') {
      return `Ativou o plano gratuito da igreja “${target}”`;
    }
    if (log.changes_after?.event === 'cancellation_scheduled') {
      return `Agendou o cancelamento da igreja “${target}”`;
    }
    if (log.changes_after?.event === 'subscription_renewed') {
      return `Renovou a assinatura da igreja “${target}”`;
    }
    if (log.changes_after?.event === 'plan_changed') {
      const from = log.changes_after.old_plan;
      const to = log.changes_after.new_plan;
      const shift = from && to ? ` de ${from} para ${to}` : '';
      return `Alterou o plano${shift} da igreja “${target}”`;
    }
    if (log.changes_after?.event === 'payment_recovered') {
      return `Confirmou o pagamento da igreja “${target}”`;
    }
    if (log.changes_after?.event === 'public_registration_approved') {
      return `Aprovou o cadastro de “${target}” enviado pelo link público`;
    }
    if (log.changes_before?.event === 'public_registration_rejected') {
      return `Rejeitou o cadastro de “${target}” enviado pelo link público`;
    }
    if (log.changes_after?.event === 'public_registration') {
      const linkName = log.changes_after.link_name;
      const via =
        typeof linkName === 'string' && linkName.trim()
          ? ` pelo link “${linkName.trim()}”`
          : ' pelo link público';
      return `Cadastrou o membro “${target}”${via}`;
    }
    if (log.changes_after?.event === 'public_integration') {
      const linkName = log.changes_after.link_name;
      const via =
        typeof linkName === 'string' && linkName.trim()
          ? ` pelo link “${linkName.trim()}”`
          : ' pelo link público';
      return `Cadastrou a integração “${target}”${via}`;
    }
    return `${actionLabel} ${entityLabel} “${target}”`;
  };

  const getChangedFieldsPreview = (log: AuditLog) => {
    if (isMemberListTransfer(log)) return null;

    const realAction = getRealAction(log);
    if (realAction === 'activate' || realAction === 'deactivate') {
      return realAction === 'activate' ? 'Status: Ativo' : 'Status: Inativo';
    }
    if (log.changes_after?.event === 'church_registered') return 'Cadastro da igreja';
    if (log.changes_after?.event === 'free_plan_activated') return 'Plano gratuito';
    if (log.changes_after?.event === 'cancellation_scheduled') return 'Cancelamento agendado';
    if (log.changes_after?.event === 'subscription_renewed') return 'Cancelamento desfeito';
    if (log.changes_after?.event === 'plan_changed') {
      return `Plano ${log.changes_after.old_plan ?? '—'} → ${log.changes_after.new_plan ?? '—'}`;
    }
    if (log.changes_after?.event === 'payment_recovered') return 'Pagamento confirmado';
    if (log.changes_after?.event === 'public_registration_approved') return 'Cadastro aprovado';
    if (log.changes_before?.event === 'public_registration_rejected') return 'Cadastro rejeitado';
    if (log.changes_after?.event === 'public_registration') return 'Link público';
    if (log.changes_after?.event === 'public_integration') return 'Link público de integração';
    if (log.action !== 'update') return null;
    const fields = getChangedFields(log);
    if (fields.length === 0) return null;
    return fields.map((f) => formatFieldName(f.field)).join(', ');
  };

  const renderExpandedDetails = (log: AuditLog) => {
    if (isMemberListTransfer(log)) {
      const rows =
        log.changes_after?.importedRows ??
        log.changes_after?.exportedRows ??
        null;
      const listType = log.changes_after?.list_type;
      const exportLabel =
        listType === 'groups'
          ? 'Exportação de lista de ministérios'
          : listType === 'group_members'
            ? 'Exportação de membros do ministério'
            : listType === 'congregation_members'
              ? 'Exportação de membros da congregação'
              : listType === 'integration_members'
                ? 'Exportação de lista de integrantes'
                : listType === 'integration_member'
                  ? 'Exportação de ficha de integrante'
                  : 'Exportação de lista de membros';
      return (
        <p className="text-sm text-brand-700">
          {log.action === 'export' ? exportLabel : 'Importação de lista de membros'}
          {typeof rows === 'number' ? ` (${rows} registros).` : '.'}
        </p>
      );
    }

    const realAction = getRealAction(log);

    if (log.changes_after?.event === 'church_registered') {
      return <p className="text-sm text-gray-700">Cadastro da igreja.</p>;
    }

    if (log.changes_after?.event === 'free_plan_activated') {
      return <p className="text-sm text-gray-700">Plano gratuito ativado.</p>;
    }

    if (log.changes_after?.event === 'cancellation_scheduled') {
      const endDate = log.changes_after.subscription_end_date;
      return (
        <p className="text-sm text-brand-700">
          Cancelamento agendado
          {typeof endDate === 'string' && endDate
            ? ` até ${formatDate(endDate)}.`
            : '.'}
        </p>
      );
    }

    if (log.changes_after?.event === 'subscription_renewed') {
      return <p className="text-sm text-brand-700">Assinatura renovada. O cancelamento agendado foi desfeito.</p>;
    }

    if (log.changes_after?.event === 'plan_changed') {
      return (
        <p className="text-sm text-brand-700">
          Plano {String(log.changes_after.old_plan ?? '—')} → {String(log.changes_after.new_plan ?? '—')}.
        </p>
      );
    }

    if (log.changes_after?.event === 'payment_recovered') {
      return (
        <p className="text-sm text-brand-700">
          Pagamento confirmado. A assinatura voltou de pagamento atrasado para ativa.
        </p>
      );
    }

    if (log.changes_after?.event === 'public_registration_approved') {
      return <p className="text-sm text-brand-700">Cadastro enviado pelo link público e aprovado pela equipe.</p>;
    }

    if (log.changes_before?.event === 'public_registration_rejected') {
      return <p className="text-sm text-brand-700">Cadastro enviado pelo link público foi rejeitado e os dados excluídos.</p>;
    }

    if (log.changes_after?.event === 'public_registration') {
      return <p className="text-sm text-brand-700">Membro cadastrado pelo link público.</p>;
    }

    if (log.changes_after?.event === 'public_integration') {
      return <p className="text-sm text-brand-700">Integrante cadastrado pelo link público.</p>;
    }

    if (realAction === 'create') {
      const after = log.changes_after;
      const fields = FIELDS_BY_ENTITY[log.entity] ?? DEFAULT_DIFF_FIELDS;
      const entries = after
        ? fields
            .filter((field) => after[field] !== undefined && after[field] !== null && after[field] !== '')
            .map((field) => ({ field, value: after[field] }))
        : [];

      if (entries.length === 0) {
        return <p className="text-sm text-muted">Registro criado.</p>;
      }

      return (
        <ul className="space-y-1 text-sm text-brand-700">
          {entries.map(({ field, value }) => (
            <li key={field}>
              <span className="font-medium text-foreground">{formatFieldName(field)}:</span>{' '}
              {formatFieldValue(value, field, log.entity)}
            </li>
          ))}
        </ul>
      );
    }

    if (realAction === 'delete') {
      const before = log.changes_before;
      if (log.entity === 'member_group') {
        const memberName = before?.member_name ? String(before.member_name) : null;
        const groupName = before?.group_name ? String(before.group_name) : null;
        return (
          <p className="text-sm text-brand-700">
            Vínculo removido
            {memberName || groupName ? (
              <>
                :{' '}
                <span className="font-medium">
                  {[memberName, groupName].filter(Boolean).join(' → ')}
                </span>
              </>
            ) : (
              '.'
            )}
          </p>
        );
      }
      const name = before?.name ?? before?.title ?? before?.email;
      return (
        <p className="text-sm text-brand-700">
          Registro removido
          {name ? (
            <>
              : <span className="font-medium">{String(name)}</span>
            </>
          ) : (
            '.'
          )}
        </p>
      );
    }

    if (realAction === 'activate' || realAction === 'deactivate') {
      return (
        <p className="text-sm text-brand-700">
          Status:{' '}
          <span className="font-medium">
            {realAction === 'activate' ? 'Ativo' : 'Inativo'}
          </span>
        </p>
      );
    }

    const changedFields = getChangedFields(log);
    if (changedFields.length === 0) {
      return <p className="text-sm text-muted">Nenhuma alteração nos campos principais.</p>;
    }

    return (
      <ul className="space-y-2">
        {changedFields.map((change) => (
          <li key={change.field} className="text-sm text-brand-700">
            <span className="font-medium text-foreground">{formatFieldName(change.field)}:</span>{' '}
            <span className="text-muted line-through">
              {formatFieldValue(change.before, change.field, log.entity)}
            </span>
            <span className="mx-1.5 text-brand-500">→</span>
            <span className="font-medium text-foreground">
              {formatFieldValue(change.after, change.field, log.entity)}
            </span>
          </li>
        ))}
      </ul>
    );
  };

  const rangeStart =
    pagination.total === 0 ? 0 : ((pagination.page - 1) * pagination.limit) + 1;
  const rangeEnd = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <Card>
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">Histórico de atividades</h2>
        <p className="mt-1 text-sm text-muted">
          Acompanhe o que foi alterado e quem realizou cada ação.
        </p>
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Filter className="hidden h-4 w-4 shrink-0 text-brand-500 sm:block" />
        <Select
          value={filters.entity}
          onChange={(value) => handleFilterChange('entity', value)}
          options={ENTITY_FILTER_OPTIONS}
          className="w-full sm:w-40"
          disabled={loading}
        />
        <Select
          value={filters.action}
          onChange={(value) => handleFilterChange('action', value)}
          options={ACTION_FILTER_OPTIONS}
          className="w-full sm:w-40"
          disabled={loading}
        />
      </div>

      {loading ? (
        <PageLoadingState
          label="Carregando atividades…"
          className="min-h-[220px] border-t border-gray-100 py-10"
        />
      ) : error ? (
        <div className="flex flex-col items-center gap-3 border-t border-gray-100 py-8 text-center">
          <AlertCircle className="h-10 w-10 text-red-500" />
          <div className="text-sm font-medium text-red-600">Erro ao carregar atividades</div>
          <p className="max-w-md text-sm text-muted">{error}</p>
          <Button
            onClick={() => fetchLogs(pagination.page || 1)}
            variant="secondary"
            disabled={loading}
            className="min-h-11"
          >
            Tentar novamente
          </Button>
        </div>
      ) : logs.length === 0 ? (
        <div className="border-t border-gray-100 py-10 text-center">
          <FileText className="mx-auto mb-3 h-10 w-10 text-gray-300" />
          <p className="text-sm text-muted">Nenhuma atividade encontrada</p>
        </div>
      ) : (
        <ul className="divide-y divide-primary/10 border-t border-gray-100">
          {logs.map((log) => {
            const isExpanded = expandedLogs.has(log.id);
            const preview = getChangedFieldsPreview(log);
            const canExpand =
              log.action === 'update' ||
              log.action === 'create' ||
              log.action === 'delete' ||
              isMemberListTransfer(log) ||
              isActivationChange(log);

            return (
              <li key={log.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium text-foreground">
                      {getSummaryLine(log)}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <User className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{getActorLabel(log)}</span>
                      </span>
                      <span>{formatDateTime(log.created_at)}</span>
                      {preview && !isExpanded && (
                        <span className="text-brand-500">Alterou: {preview}</span>
                      )}
                    </div>
                  </div>
                  {canExpand && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(log.id)}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 px-2 text-xs font-medium text-primary hover:opacity-80"
                    >
                      {isExpanded ? (
                        <>
                          Recolher
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Detalhes
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="mt-2 rounded-lg bg-canvas px-3 py-2">
                    {renderExpandedDetails(log)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {pagination.totalPages > 1 && (
        <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">
            {loading
              ? 'Carregando...'
              : `${rangeStart}–${rangeEnd} de ${pagination.total}`}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page <= 1 || loading}
              className="min-h-11 flex-1 sm:flex-none"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <span className="inline-flex shrink-0 items-center gap-1 px-1 text-xs text-muted">
              {loading && <Spinner size="sm" aria-hidden />}
              {pagination.page}/{pagination.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages || loading}
              className="min-h-11 flex-1 sm:flex-none"
            >
              Próximo
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
