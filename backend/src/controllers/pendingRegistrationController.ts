import { Response } from 'express';
import { supabaseAdmin as supabase } from '../services/supabase';
import { AuthRequest, Member } from '../types';
import { validateMember } from '../validators/memberValidator';
import { logAudit } from '../utils/auditLogger';
import { normalizeMemberDates } from '../utils/dateNormalizer';
import { checkMemberLimit } from '../utils/planLimits';
import { error as logError } from '../utils/logger';
import { findMemberDuplicateWarnings, validateGroups } from '../utils/memberValidations';
import {
  collapseMemberName,
  omitMemberControlFields,
  resolveConsentForCreate,
} from '../utils/memberIdentity';
import { applySpouseFieldsByMaritalStatus } from '../utils/spouseFieldsByMaritalStatus';
import {
  applyScopedCongregationFilter,
  assertCongregationAccess,
  resolveScopedCongregationFilter,
} from '../utils/congregationScope';
import { validateCongregationBelongsToChurch } from '../utils/congregationValidation';
import { situationWriteFields } from '../utils/memberSituation';
import { mergeApprovalPayload } from '../utils/pendingRegistration';

type PendingRow = {
  id: string;
  church_id: string;
  link_id: string | null;
  link_name: string | null;
  congregation_id: string;
  name: string;
  payload: Record<string, unknown>;
  created_at: string;
};

const PENDING_COLUMNS = 'id, church_id, link_id, link_name, congregation_id, name, payload, created_at';

function internalError(res: Response, context: string, error: unknown) {
  logError(context, error);
  return res.status(500).json({
    error: 'Erro interno do servidor',
    details: error instanceof Error ? error.message : 'Erro desconhecido',
  });
}

/**
 * Lista cadastros pendentes (escopo por congregação do usuário), mais antigos primeiro.
 */
export const listPendingRegistrations = async (req: AuthRequest, res: Response) => {
  try {
    const churchId = req.church!.churchId;

    const scope = resolveScopedCongregationFilter(
      req.church!,
      (req.query.congregation_id as string) || null
    );
    if (!scope.ok) {
      return res.status(scope.status).json({ error: scope.message });
    }

    let query = supabase
      .from('member_registration_requests')
      .select(PENDING_COLUMNS)
      .eq('church_id', churchId)
      .order('created_at', { ascending: true });
    query = applyScopedCongregationFilter(query, 'congregation_id', scope);

    const { data, error } = await query;
    if (error) {
      return res.status(400).json({ error: 'Erro ao listar cadastros pendentes', details: error.message });
    }

    const rows = (data ?? []) as PendingRow[];

    const congregationIds = [...new Set(rows.map((r) => r.congregation_id))];
    const groupIds = [
      ...new Set(
        rows.flatMap((r) => (Array.isArray(r.payload?.groups) ? (r.payload.groups as string[]) : []))
      ),
    ];

    const [congregationsResult, groupsResult] = await Promise.all([
      congregationIds.length
        ? supabase
            .from('congregations')
            .select('id, name, abbreviation')
            .eq('church_id', churchId)
            .in('id', congregationIds)
        : Promise.resolve({ data: [] as Array<{ id: string; name: string; abbreviation: string | null }> }),
      groupIds.length
        ? supabase
            .from('groups')
            .select('id, name, status, congregation_id')
            .in('id', groupIds)
        : Promise.resolve({
            data: [] as Array<{ id: string; name: string; status: boolean; congregation_id: string | null }>,
          }),
    ]);

    const congregationById = new Map((congregationsResult.data ?? []).map((c) => [c.id, c]));
    const groupById = new Map((groupsResult.data ?? []).map((g) => [g.id, g]));

    const items = rows.map((row) => {
      const groupsFromPayload = Array.isArray(row.payload?.groups) ? (row.payload.groups as string[]) : [];
      return {
        id: row.id,
        name: row.name,
        created_at: row.created_at,
        link_name: row.link_name,
        congregation_id: row.congregation_id,
        congregation: congregationById.get(row.congregation_id) ?? null,
        payload: row.payload,
        groups: groupsFromPayload
          .map((id) => groupById.get(id))
          .filter((g): g is NonNullable<typeof g> => Boolean(g)),
      };
    });

    res.json({ data: items, count: items.length });
  } catch (error) {
    return internalError(res, 'Erro ao listar cadastros pendentes:', error);
  }
};

/**
 * Contagem de cadastros pendentes (badge do menu).
 */
export const getPendingRegistrationsCount = async (req: AuthRequest, res: Response) => {
  try {
    const churchId = req.church!.churchId;

    const scope = resolveScopedCongregationFilter(req.church!, null);
    if (!scope.ok) {
      return res.status(scope.status).json({ error: scope.message });
    }

    let query = supabase
      .from('member_registration_requests')
      .select('id', { count: 'exact', head: true })
      .eq('church_id', churchId);
    query = applyScopedCongregationFilter(query, 'congregation_id', scope);

    const { count, error } = await query;
    if (error) {
      return res.status(400).json({ error: 'Erro ao contar cadastros pendentes', details: error.message });
    }

    res.json({ count: count ?? 0 });
  } catch (error) {
    return internalError(res, 'Erro ao contar cadastros pendentes:', error);
  }
};

async function loadPendingForUser(
  req: AuthRequest,
  res: Response
): Promise<PendingRow | null> {
  const churchId = req.church!.churchId;
  const { id } = req.params;

  const { data, error } = await supabase
    .from('member_registration_requests')
    .select(PENDING_COLUMNS)
    .eq('id', id)
    .eq('church_id', churchId)
    .maybeSingle();

  if (error) {
    res.status(400).json({ error: 'Erro ao buscar cadastro pendente', details: error.message });
    return null;
  }
  if (!data) {
    res.status(404).json({
      error: 'Cadastro pendente não encontrado',
      details: 'O cadastro já foi aprovado, rejeitado ou não existe.',
    });
    return null;
  }

  const access = assertCongregationAccess(req.church!, (data as PendingRow).congregation_id);
  if (!access.ok) {
    res.status(access.status).json(access.body);
    return null;
  }

  return data as PendingRow;
}

/**
 * Aprova um cadastro pendente: cria o membro (consome cota) e remove a solicitação.
 * Body opcional: { member: { ...campos editados } } ("Editar e aprovar").
 */
export const approvePendingRegistration = async (req: AuthRequest, res: Response) => {
  let createdMemberId: string | null = null;
  let claimed: PendingRow | null = null;

  const restoreClaimedRequest = async () => {
    if (!claimed) return;
    const { error } = await supabase.from('member_registration_requests').insert([claimed]);
    if (error) {
      logError('Erro ao restaurar cadastro pendente após falha na aprovação:', error);
    }
    claimed = null;
  };

  try {
    const churchId = req.church!.churchId;

    const pending = await loadPendingForUser(req, res);
    if (!pending) return;

    const limitCheck = await checkMemberLimit(churchId, 1);
    if (!limitCheck.canAdd) {
      return res.status(403).json({
        error: 'Limite de membros atingido',
        details: limitCheck.message || 'Não é possível aprovar: o limite de membros do plano foi atingido.',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
        remaining: limitCheck.remaining,
        planType: limitCheck.planType,
      });
    }

    const override = (req.body as { member?: Record<string, unknown> } | undefined)?.member;
    const merged = mergeApprovalPayload(pending.payload, override);

    const { groups: groupIdsRaw, communication_consent: consentGranted, ...dataWithoutGroups } = merged;
    const groupIds = groupIdsRaw as string[];

    let normalizedData = normalizeMemberDates(dataWithoutGroups);
    normalizedData = applySpouseFieldsByMaritalStatus(normalizedData);
    if (normalizedData.name != null) {
      normalizedData.name = collapseMemberName(normalizedData.name as string);
    }

    const congregationId = normalizedData.congregation_id as string | null | undefined;
    if (!congregationId || typeof congregationId !== 'string' || congregationId.trim() === '') {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: 'A congregação é obrigatória para aprovar o cadastro',
      });
    }

    const congregationCheck = await validateCongregationBelongsToChurch(congregationId, churchId);
    if (!congregationCheck.valid) {
      return res.status(400).json({ error: 'Congregação inválida', details: congregationCheck.message });
    }
    const congregationAccess = assertCongregationAccess(req.church!, congregationId);
    if (!congregationAccess.ok) {
      return res.status(congregationAccess.status).json(congregationAccess.body);
    }

    const { error: validationError } = validateMember(
      { ...normalizedData, groups: groupIds },
      { mode: 'create' }
    );
    if (validationError) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: validationError.details.map((detail) => detail.message),
      });
    }

    const groupsValidation = await validateGroups(groupIds, churchId);
    if (!groupsValidation.isValid) {
      return res.status(400).json({
        error: 'Erro ao validar grupos',
        details: groupsValidation.errorMessage || 'Um ou mais grupos são inválidos',
      });
    }

    const duplicateWarnings = await findMemberDuplicateWarnings(churchId, {
      name: normalizedData.name as string,
      birth: normalizedData.birth,
      email: normalizedData.email as string,
    });

    // Claim atômico: só uma aprovação/rejeição concorrente "ganha" a solicitação.
    const { data: claimedRows, error: claimError } = await supabase
      .from('member_registration_requests')
      .delete()
      .eq('id', pending.id)
      .eq('church_id', churchId)
      .select(PENDING_COLUMNS);

    if (claimError) {
      return res.status(400).json({ error: 'Erro ao aprovar cadastro', details: claimError.message });
    }
    if (!claimedRows || claimedRows.length === 0) {
      return res.status(404).json({
        error: 'Cadastro pendente não encontrado',
        details: 'O cadastro já foi aprovado ou rejeitado por outro usuário.',
      });
    }
    claimed = claimedRows[0] as PendingRow;

    const memberData: Partial<Member> = {
      ...omitMemberControlFields(normalizedData),
      ...resolveConsentForCreate(Boolean(consentGranted), 'public', new Date(pending.created_at)),
      minor_without_own_contact: Boolean(normalizedData.minor_without_own_contact),
      duplicate_review_pending: duplicateWarnings.length > 0,
      church_id: churchId,
      ...situationWriteFields('ativo'),
      children:
        normalizedData.children && Array.isArray(normalizedData.children) ? normalizedData.children : [],
    };

    const { data: member, error: memberError } = await supabase
      .from('members')
      .insert([memberData])
      .select()
      .single();

    if (memberError || !member) {
      await restoreClaimedRequest();
      return res.status(400).json({
        error: 'Erro ao criar membro',
        details: memberError?.message ?? 'Não foi possível criar o membro.',
      });
    }
    createdMemberId = member.id;

    if (groupIds.length > 0) {
      const { error: memberGroupsError } = await supabase
        .from('member_groups')
        .insert(groupIds.map((groupId) => ({ member_id: member.id, group_id: groupId })));

      if (memberGroupsError) {
        logError('Erro ao associar grupos na aprovação, fazendo rollback...', memberGroupsError);
        await supabase.from('members').delete().eq('id', member.id);
        createdMemberId = null;
        await restoreClaimedRequest();
        return res.status(400).json({
          error: 'Erro ao associar membro aos grupos',
          details: memberGroupsError.message,
        });
      }
    }

    claimed = null; // sucesso: solicitação consumida

    await logAudit(req, {
      entity: 'member',
      entityId: member.id,
      action: 'create',
      changesAfter: {
        ...member,
        groups: groupIds,
        event: 'public_registration_approved',
        link_name: pending.link_name,
      },
    });

    res.status(201).json({
      message: 'Cadastro aprovado',
      member: { id: member.id, name: member.name },
    });
  } catch (error) {
    if (createdMemberId) {
      logError('Erro inesperado na aprovação, fazendo rollback do membro criado...', error);
      try {
        await supabase.from('members').delete().eq('id', createdMemberId);
      } catch (rollbackError) {
        logError('Erro ao fazer rollback:', rollbackError);
      }
    }
    await restoreClaimedRequest();
    return internalError(res, 'Erro ao aprovar cadastro pendente:', error);
  }
};

/**
 * Rejeita um cadastro pendente: exclui os dados enviados e registra auditoria.
 */
export const rejectPendingRegistration = async (req: AuthRequest, res: Response) => {
  try {
    const churchId = req.church!.churchId;

    const pending = await loadPendingForUser(req, res);
    if (!pending) return;

    const { data: deletedRows, error } = await supabase
      .from('member_registration_requests')
      .delete()
      .eq('id', pending.id)
      .eq('church_id', churchId)
      .select('id');

    if (error) {
      return res.status(400).json({ error: 'Erro ao rejeitar cadastro', details: error.message });
    }
    if (!deletedRows || deletedRows.length === 0) {
      return res.status(404).json({
        error: 'Cadastro pendente não encontrado',
        details: 'O cadastro já foi aprovado ou rejeitado por outro usuário.',
      });
    }

    await logAudit(req, {
      entity: 'member',
      entityId: pending.id,
      action: 'delete',
      changesBefore: {
        name: pending.name,
        event: 'public_registration_rejected',
        link_name: pending.link_name,
      },
    });

    res.json({ message: 'Cadastro rejeitado' });
  } catch (error) {
    return internalError(res, 'Erro ao rejeitar cadastro pendente:', error);
  }
};
