import { Response } from 'express';
import { supabaseAdmin as supabase } from '../services/supabase';
import { AuthRequest, Member } from '../types';
import { validateMember } from '../validators/memberValidator';
import { isValidIsoCalendarDate, reportFiltersSchema } from '../validators/reportValidator';
import { logAudit } from '../utils/auditLogger';
import { normalizeDateForDatabase, normalizeMemberDates } from '../utils/dateNormalizer';
import { checkMemberLimit } from '../utils/planLimits';
import { error as logError } from '../utils/logger';
import { findMemberDuplicateWarnings, validateGroups } from '../utils/memberValidations';
import {
  collapseMemberName,
  omitMemberControlFields,
  resolveConsentForCreate,
  resolveConsentForUpdate,
} from '../utils/memberIdentity';
import { applySpouseFieldsByMaritalStatus } from '../utils/spouseFieldsByMaritalStatus';
import { calculateAge } from '../utils/ageCalculator';
import {
  applyScopedCongregationFilter,
  assertCongregationAccess,
  resolveScopedCongregationFilter,
} from '../utils/congregationScope';
import { validateCongregationBelongsToChurch } from '../utils/congregationValidation';
import {
  isMemberSituation,
  MEMBER_SITUATION_LABELS,
  resolveSituationFromStatusBody,
  situationWriteFields,
} from '../utils/memberSituation';
import { isRangeNotSatisfiable } from '../utils/postgrestRange';

/** Ano e mês civis de uma data só com dia, sem deslocar o fuso. */
function civilYearMonth(value: string | Date): { year: string; month: string } | null {
  const iso = normalizeDateForDatabase(value);
  if (!iso) return null;
  const [year, month] = iso.split('-');
  if (!year || !month) return null;
  return { year, month };
}

/**
 * Lista todos os membros da igreja com paginação e filtros avançados
 */
export const listMembers = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    // Parâmetros de paginação
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;

    // Parâmetros de busca geral
    const search = req.query.search as string || '';
    
    // Filtros básicos
    const active = req.query.active !== undefined ? req.query.active === 'true' : undefined;
    const situationRaw = (req.query.situation as string) || '';
    const situation = isMemberSituation(situationRaw) ? situationRaw : '';
    const congregation_id = req.query.congregation_id as string || '';

    // Filtros por campos específicos
    const gender = req.query.gender as string || '';
    const marital_status = req.query.marital_status as string || '';
    const nationality = req.query.nationality as string || '';
    const occupation = req.query.occupation as string || '';
    const city = req.query.city as string || '';
    const state = req.query.state as string || '';

    // Filtros por datas
    const birth_date_from = req.query.birth_date_from as string || '';
    const birth_date_to = req.query.birth_date_to as string || '';
    const baptism_date_from = req.query.baptism_date_from as string || '';
    const baptism_date_to = req.query.baptism_date_to as string || '';
    const admission_date_from = req.query.admission_date_from as string || '';
    const admission_date_to = req.query.admission_date_to as string || '';

    // Filtros por faixa etária (calculada a partir da data de nascimento)
    const age_from = req.query.age_from ? parseInt(req.query.age_from as string) : undefined;
    const age_to = req.query.age_to ? parseInt(req.query.age_to as string) : undefined;

    // Filtro demográfico Filhos (JSONB children.length > 0)
    const hasChildrenRaw = req.query.has_children as string | undefined;
    let hasChildrenFilter: boolean | undefined;
    if (hasChildrenRaw === 'true') {
      hasChildrenFilter = true;
    } else if (hasChildrenRaw === 'false') {
      hasChildrenFilter = false;
    } else if (hasChildrenRaw !== undefined && hasChildrenRaw !== '') {
      return res.status(400).json({
        error: 'Filtro inválido',
        details: 'has_children deve ser true ou false',
      });
    }

    // ACHADO 07: whitelist de campos para sort_by — evita acesso indireto a colunas sensíveis
    const ALLOWED_SORT_FIELDS = ['name', 'birth', 'created_at', 'updated_at', 'admission_date', 'city', 'state'];
    const sort_by_raw = req.query.sort_by as string || 'name';
    const sort_by = ALLOWED_SORT_FIELDS.includes(sort_by_raw) ? sort_by_raw : 'name';
    const sort_order = req.query.sort_order as 'asc' | 'desc' || 'asc';

    // Validações
    if (page < 1) {
      return res.status(400).json({
        error: 'Página inválida',
        details: 'A página deve ser maior que 0'
      });
    }

    if (limit < 1 || limit > 100) {
      return res.status(400).json({
        error: 'Limite inválido',
        details: 'O limite deve estar entre 1 e 100'
      });
    }

    const listMemberDateFields: Array<{ param: string; value: string; label: string }> = [
      { param: 'birth_date_from', value: birth_date_from, label: 'Data de nascimento (de)' },
      { param: 'birth_date_to', value: birth_date_to, label: 'Data de nascimento (até)' },
      { param: 'baptism_date_from', value: baptism_date_from, label: 'Data de batismo (de)' },
      { param: 'baptism_date_to', value: baptism_date_to, label: 'Data de batismo (até)' },
      { param: 'admission_date_from', value: admission_date_from, label: 'Data de recebimento (de)' },
      { param: 'admission_date_to', value: admission_date_to, label: 'Data de recebimento (até)' },
    ];
    for (const { param, value, label } of listMemberDateFields) {
      if (value && !isValidIsoCalendarDate(value)) {
        return res.status(400).json({
          error: 'Data inválida',
          details: `${label} (${param}) deve ser uma data válida no formato YYYY-MM-DD`,
        });
      }
    }

    const parseListMemberDate = (dateStr: string): Date | null => {
      if (!dateStr || !isValidIsoCalendarDate(dateStr)) return null;
      const [y, m, d] = dateStr.split('-').map(Number);
      return new Date(y, m - 1, d);
    };

    const birthFrom = parseListMemberDate(birth_date_from);
    const birthTo = parseListMemberDate(birth_date_to);
    const baptismFrom = parseListMemberDate(baptism_date_from);
    const baptismTo = parseListMemberDate(baptism_date_to);
    const admissionFrom = parseListMemberDate(admission_date_from);
    const admissionTo = parseListMemberDate(admission_date_to);

    // Faixa etária inválida: ignora filtros para não quebrar a listagem (QA DEV-236)
    let effectiveAgeFrom = age_from;
    let effectiveAgeTo = age_to;
    if (effectiveAgeFrom !== undefined && (effectiveAgeFrom < 0 || effectiveAgeFrom > 150)) {
      effectiveAgeFrom = undefined;
    }
    if (effectiveAgeTo !== undefined && (effectiveAgeTo < 0 || effectiveAgeTo > 150)) {
      effectiveAgeTo = undefined;
    }
    if (
      effectiveAgeFrom !== undefined &&
      effectiveAgeTo !== undefined &&
      effectiveAgeFrom > effectiveAgeTo
    ) {
      effectiveAgeFrom = undefined;
      effectiveAgeTo = undefined;
    }

    const churchId = req.church!.churchId;

    // Calcula o offset
    const offset = (page - 1) * limit;

    // Constrói a query base
    // children já está na tabela members como JSONB
    let query = supabase
      .from('members')
      .select(`
        *,
        congregations (
          id,
          name,
          abbreviation,
          address,
          city,
          state,
          leader,
          phone
        )
      `, { count: 'exact' })
      .eq('church_id', churchId);

    // Aplica filtros de busca geral
    if (search) {
      query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%,whatsapp.ilike.%${search}%,document.ilike.%${search}%`);
    }

    // Aplica filtros básicos (situation tem prioridade sobre active legado)
    if (situation) {
      query = query.eq('situation', situation);
    } else if (active !== undefined) {
      query = query.eq('active', active);
    }

    const scoped = resolveScopedCongregationFilter(req.church!, congregation_id, {
      includeNullAsChurchWide: false,
    });
    if (!scoped.ok) {
      return res.status(scoped.status).json({
        error: 'Filtro inválido',
        details: scoped.message,
      });
    }
    query = applyScopedCongregationFilter(query, 'congregation_id', scoped);

    // Aplica filtros por campos específicos
    if (gender) {
      query = query.eq('gender', gender);
    }

    if (marital_status) {
      query = query.eq('marital_status', marital_status);
    }

    if (nationality) {
      query = query.ilike('nationality', `%${nationality}%`);
    }

    if (occupation) {
      const occupationTrimmed = occupation.trim();
      // Rótulo do balde de relatórios: membros sem ocupação (null/vazio)
      const occupationFolded = occupationTrimmed
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (/^nao\s*informado$/i.test(occupationFolded)) {
        query = query.or('occupation.is.null,occupation.eq.""');
      } else {
        query = query.ilike('occupation', `%${occupationTrimmed}%`);
      }
    }

    if (city) {
      query = query.ilike('city', `%${city}%`);
    }

    if (state) {
      query = query.eq('state', state);
    }

    // Intervalos de data invertidos (from > to): ignora o par (evita resultado vazio silencioso)
    const birthRangeValid = !(birthFrom && birthTo && birthFrom > birthTo);
    const baptismRangeValid = !(baptismFrom && baptismTo && baptismFrom > baptismTo);
    const admissionRangeValid = !(admissionFrom && admissionTo && admissionFrom > admissionTo);

    // Aplica filtros por datas
    if (birthFrom && birthRangeValid) {
      query = query.gte('birth', birthFrom.toISOString());
    }

    if (birthTo && birthRangeValid) {
      query = query.lte('birth', birthTo.toISOString());
    }

    if (baptismFrom && baptismRangeValid) {
      query = query.gte('baptism_date', baptismFrom.toISOString());
    }

    if (baptismTo && baptismRangeValid) {
      query = query.lte('baptism_date', baptismTo.toISOString());
    }

    if (admissionFrom && admissionRangeValid) {
      query = query.gte('admission_date', admissionFrom.toISOString());
    }

    if (admissionTo && admissionRangeValid) {
      query = query.lte('admission_date', admissionTo.toISOString());
    }

    // Aplica ordenação (+ id como desempate estável para paginação)
    query = query.order(sort_by, { ascending: sort_order === 'asc' });
    query = query.order('id', { ascending: true });

    // ACHADO 01: filtros derivados (idade a partir de birth; filhos a partir de JSONB children)
    // não são pagináveis de forma confiável no PostgREST — buscar universo filtrado e paginar em memória.
    type MemberListRow = {
      id: string;
      birth?: string | null;
      children?: unknown;
      congregations?: unknown;
      [key: string]: unknown;
    };

    const hasAgeFilter = effectiveAgeFrom !== undefined || effectiveAgeTo !== undefined;
    const needsMemoryFilter = hasAgeFilter || hasChildrenFilter !== undefined;

    // Função auxiliar de cálculo de idade (timezone-safe: parse manual de YYYY-MM-DD)
    const calcAge = (birth: string): number | null => {
      if (!birth) return null;
      const parts = birth.split('T')[0].split('-').map(Number);
      if (parts.length < 3) return null;
      const [bYear, bMonth, bDay] = parts;
      const today = new Date();
      let age = today.getFullYear() - bYear;
      if (today.getMonth() + 1 < bMonth || (today.getMonth() + 1 === bMonth && today.getDate() < bDay)) {
        age--;
      }
      return age >= 0 ? age : null;
    };

    const memberHasChildren = (member: { children?: unknown }): boolean =>
      Array.isArray(member.children) && member.children.length > 0;

    let filteredMembers: MemberListRow[];
    let actualCount: number;

    if (needsMemoryFilter) {
      // Buscar TODOS os membros que passam nos filtros normais (sem paginação)
      const { data: allMembers, error: allMembersError } = await query;

      if (allMembersError) {
        logError('Erro ao buscar membros (memory filter):', allMembersError);
        return res.status(500).json({
          error: 'Erro ao buscar membros',
          details: allMembersError.message
        });
      }

      let memoryFiltered = (allMembers || []) as MemberListRow[];

      if (hasAgeFilter) {
        memoryFiltered = memoryFiltered.filter(member => {
          if (!member.birth) return false;
          const age = calcAge(member.birth);
          if (age === null) return false;
          if (effectiveAgeFrom !== undefined && age < effectiveAgeFrom) return false;
          if (effectiveAgeTo !== undefined && age > effectiveAgeTo) return false;
          return true;
        });
      }

      if (hasChildrenFilter !== undefined) {
        memoryFiltered = memoryFiltered.filter(
          (member) => memberHasChildren(member) === hasChildrenFilter
        );
      }

      // Query já vem ordenada por sort_by + id; filter() preserva a ordem — sem re-sort
      // (localeCompare code-unit reordenaria nomes acentuados).

      actualCount = memoryFiltered.length;
      filteredMembers = memoryFiltered.slice(offset, offset + limit);

    } else {
      // Caminho normal: paginação no banco
      const { data: members, error: membersError, count } = await query
        .range(offset, offset + limit - 1);

      if (membersError) {
        if (isRangeNotSatisfiable(membersError)) {
          filteredMembers = [];
          actualCount = typeof count === 'number' ? count : 0;
        } else {
          logError('Erro ao buscar membros:', membersError);
          return res.status(500).json({
            error: 'Erro ao buscar membros',
            details: membersError.message
          });
        }
      } else {
        filteredMembers = members || [];
        actualCount = count || 0;
      }
    }

    // Buscar grupos para todos os membros
    const memberIds = filteredMembers.map(m => m.id);
    let memberGroupsMap: Record<string, any[]> = {};
    
    if (memberIds.length > 0) {
      const { data: memberGroups, error: memberGroupsError } = await supabase
        .from('member_groups')
        .select(`
          member_id,
          groups (
            id,
            name,
            status,
            congregation_id,
            congregations (
              id,
              name,
              abbreviation
            )
          )
        `)
        .in('member_id', memberIds);

      if (memberGroupsError) {
        logError('Erro ao buscar grupos dos membros:', memberGroupsError);
        return res.status(500).json({
          error: 'Erro ao buscar ministérios dos membros',
          details: memberGroupsError.message,
        });
      }

      if (memberGroups) {
        memberGroups.forEach((mg: any) => {
          if (mg.groups) {
            if (!memberGroupsMap[mg.member_id]) {
              memberGroupsMap[mg.member_id] = [];
            }
            memberGroupsMap[mg.member_id].push(mg.groups);
          }
        });
      }
    }

    // Formatar a resposta para manter compatibilidade
    const formattedMembers = filteredMembers.map(member => ({
      ...member,
      congregation: member.congregations,
      groups: memberGroupsMap[member.id] || [],
      congregations: undefined // Remove o campo congregations da resposta
    }));

    // Paginação calculada sobre o actualCount já determinado acima
    const totalPages = Math.ceil(actualCount / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    res.json({
      data: formattedMembers,
      pagination: {
        page,
        limit,
        total: actualCount,
        totalPages,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? page + 1 : null,
        prevPage: hasPrevPage ? page - 1 : null
      },
      filters: {
        search: search || null,
        active: active !== undefined ? active : null,
        congregation_id: congregation_id || null,
        gender: gender || null,
        marital_status: marital_status || null,
        nationality: nationality || null,
        occupation: occupation || null,
        city: city || null,
        state: state || null,
        birth_date_from: birth_date_from || null,
        birth_date_to: birth_date_to || null,
        baptism_date_from: baptism_date_from || null,
        baptism_date_to: baptism_date_to || null,
        admission_date_from: admission_date_from || null,
        admission_date_to: admission_date_to || null,
        age_from: age_from || null,
        age_to: age_to || null,
        has_children: hasChildrenFilter !== undefined ? hasChildrenFilter : null,
      },
      sorting: {
        sort_by,
        sort_order
      }
    });

  } catch (error) {
    logError('Erro ao listar membros:', error);
    
    // Mensagens de erro mais específicas
    let errorMessage = 'Erro ao buscar membros';
    if (error instanceof Error) {
      if (error.message.includes('timeout') || error.message.includes('ECONNRESET')) {
        errorMessage = 'Erro de conexão com o banco de dados. Tente novamente.';
      } else if (error.message.includes('validation')) {
        errorMessage = 'Erro de validação nos parâmetros de busca.';
      } else {
        errorMessage = `Erro ao processar requisição: ${error.message}`;
      }
    }
    
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: errorMessage
    });
  }
};

/**
 * Busca um membro específico por ID
 * 
 * Retorna dados completos do membro incluindo:
 * - Informações pessoais
 * - Congregação
 * - Grupos associados
 * - Filhos (children)
 * 
 * @param req - Request com member ID nos params
 * @param res - Response com dados completos do membro
 * @returns JSON com objeto Member completo
 */
export const getMember = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { id } = req.params;

    const churchId = req.church!.churchId;

    // Busca o membro específico com informações da congregação
    const { data: memberWithDetails, error: memberError } = await supabase
      .from('members')
      .select(`
        *,
        congregations (
          id,
          name,
          abbreviation,
          address,
          city,
          state,
          leader,
          phone
        )
      `)
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (memberError) {
      logError('Erro ao buscar membro:', memberError);
      return res.status(404).json({
        error: 'Membro não encontrado',
        details: 'Não foi possível encontrar o membro solicitado'
      });
    }

    const access = assertCongregationAccess(req.church!, memberWithDetails.congregation_id);
    if (!access.ok) {
      return res.status(access.status).json(access.body);
    }

    // Buscar grupos do membro
    const { data: memberGroups, error: memberGroupsError } = await supabase
      .from('member_groups')
      .select(`
        id,
        created_at,
        groups (
          id,
          name,
          status,
          congregation_id,
          congregations (
            id,
            name,
            abbreviation
          )
        )
      `)
      .eq('member_id', id);

    if (memberGroupsError) {
      logError('Erro ao buscar grupos do membro:', memberGroupsError);
      return res.status(500).json({
        error: 'Erro ao buscar ministérios do membro',
        details: memberGroupsError.message,
      });
    }

    // Normalizar datas para evitar problemas de timezone (birth, baptism_date, admission_date, children.birth, etc.)
    const normalizedMember = normalizeMemberDates(memberWithDetails as unknown as Record<string, unknown>);

    // Formatar a resposta para manter compatibilidade
    // children já vem no memberWithDetails como JSONB e foi normalizado acima
    const formattedMember = {
      ...normalizedMember,
      congregation: (normalizedMember as any).congregations,
      children: (normalizedMember as any).children || [],
      groups: (memberGroups || []).map((mg: any) => ({
        ...mg.groups,
        memberGroupId: mg.id,
        addedAt: mg.created_at
      })).filter((g: any) => g?.id),
      congregations: undefined // Remove o campo congregations da resposta
    };

    res.json(formattedMember);

  } catch (error) {
    logError('Erro ao buscar membro:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Cria um novo membro com suporte a transação para grupos
 * 
 * Processo:
 * 1. Valida dados do membro
 * 2. Verifica limite do plano
 * 3. Verifica duplicidade de nome
 * 4. Valida email único (se fornecido)
 * 5. Valida grupos (se fornecidos)
 * 6. Cria membro
 * 7. Associa grupos (transação: se falhar, faz rollback)
 * 8. Registra auditoria
 * 
 * @param req - Request com dados do membro no body (incluindo groups opcional)
 * @param res - Response com membro criado
 * @returns JSON com objeto Member criado (status 201) ou erro
 */
export const createMember = async (req: AuthRequest, res: Response) => {
  let createdMemberId: string | null = null; // Para rollback se necessário
  
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const churchId = req.church!.churchId;

    // Verificar limite de membros do plano
    const limitCheck = await checkMemberLimit(churchId, 1);
    if (!limitCheck.canAdd) {
      return res.status(403).json({
        error: 'Limite de membros atingido',
        details: limitCheck.message || 'Não é possível adicionar mais membros',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
        remaining: limitCheck.remaining,
        planType: limitCheck.planType,
      });
    }

    // Separar grupos do payload (se fornecidos)
    const { groups, ...dataWithoutGroups } = req.body as any;
    const groupIds = Array.isArray(groups) ? groups : [];

    // Normalizar datas antes de criar o membro (evita problemas de timezone)
    let normalizedData = normalizeMemberDates(dataWithoutGroups);
    normalizedData = applySpouseFieldsByMaritalStatus(normalizedData);
    if (normalizedData.name != null) {
      normalizedData.name = collapseMemberName(normalizedData.name as string);
    }

    const congregationId = normalizedData.congregation_id as string | null | undefined;
    if (!congregationId || typeof congregationId !== 'string' || congregationId.trim() === '') {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: 'A congregação é obrigatória para cadastrar um membro'
      });
    }

    const congregationCheck = await validateCongregationBelongsToChurch(congregationId, churchId);
    if (!congregationCheck.valid) {
      return res.status(400).json({
        error: 'Congregação inválida',
        details: congregationCheck.message
      });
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
        details: validationError.details.map((detail) => detail.message)
      });
    }

    const acknowledgeDuplicates = Boolean((req.body as { acknowledgeDuplicates?: boolean }).acknowledgeDuplicates);
    const duplicateWarnings = await findMemberDuplicateWarnings(churchId, {
      name: normalizedData.name as string,
      birth: normalizedData.birth,
      email: normalizedData.email as string,
    });
    if (duplicateWarnings.length > 0 && !acknowledgeDuplicates) {
      return res.status(409).json({
        error: 'Possível duplicidade',
        code: 'DUPLICATE_CONFIRMATION_REQUIRED',
        warnings: duplicateWarnings,
      });
    }

    // Validar que os grupos existem e pertencem à igreja (se fornecidos)
    const groupsValidation = await validateGroups(groupIds, churchId);
    if (!groupsValidation.isValid) {
      return res.status(400).json({
        error: 'Erro ao validar grupos',
        details: groupsValidation.errorMessage || 'Um ou mais grupos são inválidos'
      });
    }

    const communicationConsent = Boolean((req.body as { communication_consent?: boolean }).communication_consent);
    const memberData: Partial<Member> = {
      ...omitMemberControlFields(normalizedData),
      ...resolveConsentForCreate(communicationConsent, 'internal'),
      minor_without_own_contact: Boolean(normalizedData.minor_without_own_contact),
      duplicate_review_pending: false,
      church_id: churchId,
      ...situationWriteFields('ativo'),
      // Garantir que children seja um array JSON válido
      children: normalizedData.children && Array.isArray(normalizedData.children) 
        ? normalizedData.children 
        : []
    };

    // ====================
    // INÍCIO DA TRANSAÇÃO LÓGICA
    // ====================

    // PASSO 1: Cria o novo membro
    const { data: member, error: memberError } = await supabase
      .from('members')
      .insert([memberData])
      .select()
      .single();

    if (memberError) {
      return res.status(400).json({
        error: 'Erro ao criar membro',
        details: memberError.message
      });
    }

    createdMemberId = member.id; // Armazenar para rollback se necessário

    // PASSO 2: Associar membro aos grupos (se fornecidos)
    if (groupIds.length > 0) {
      const memberGroupsData = groupIds.map(groupId => ({
        member_id: member.id,
        group_id: groupId
      }));

      const { error: memberGroupsError } = await supabase
        .from('member_groups')
        .insert(memberGroupsData);

      if (memberGroupsError) {
        // ❌ ROLLBACK: Deletar o membro criado
        logError('Erro ao associar grupos, fazendo rollback...', memberGroupsError);
        
        await supabase
          .from('members')
          .delete()
          .eq('id', member.id);

        return res.status(400).json({
          error: 'Erro ao associar membro aos grupos',
          details: memberGroupsError.message,
          rollback: 'Membro não foi criado devido a erro na associação de grupos'
        });
      }
    }

    // ====================
    // FIM DA TRANSAÇÃO LÓGICA - SUCESSO!
    // ====================

    await logAudit(req, {
      entity: 'member',
      entityId: member.id,
      action: 'create',
      changesAfter: { ...member, groups: groupIds }
    });

    // ACHADO 09: retornar membro completo com grupos e congregação no response do create,
    // pois o frontend faz cast direto para Member e espera esses campos no update otimístico.
    const { data: fullMember } = await supabase
      .from('members')
      .select(`
        *,
        congregations (id, name, abbreviation, address, city, state, leader, phone),
        member_groups (
          groups (id, name, status, congregation_id, congregations (id, name, abbreviation))
        )
      `)
      .eq('id', member.id)
      .single();

    if (fullMember) {
      const memberWithGroups = {
        ...fullMember,
        congregation: fullMember.congregations,
        groups: (fullMember.member_groups || [])
          .map((mg: any) => mg.groups)
          .filter(Boolean),
        congregations: undefined,
        member_groups: undefined,
      };
      return res.status(201).json(memberWithGroups);
    }

    // Fallback: retornar membro simples se o join falhar por algum motivo
    res.status(201).json(member);

  } catch (error) {
    // ❌ ROLLBACK: Se houver erro inesperado e o membro foi criado, deletar
    if (createdMemberId) {
      logError('Erro inesperado, fazendo rollback do membro criado...', error);
      
      try {
        await supabase
          .from('members')
          .delete()
          .eq('id', createdMemberId);
      } catch (rollbackError) {
        logError('Erro ao fazer rollback:', rollbackError);
      }
    }

    logError('Erro ao criar membro:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Atualiza um membro existente com suporte a transação para grupos
 * 
 * Processo:
 * 1. Valida que membro existe e pertence à igreja
 * 2. Valida email único (se fornecido e diferente do atual)
 * 3. Valida grupos (se fornecidos)
 * 4. Atualiza membro
 * 5. Se inativado, remove de eventos futuros de calendário
 * 6. Gerencia grupos (adiciona novos, remove antigos) - transação: se falhar, faz rollback
 * 7. Registra auditoria
 * 
 * @param req - Request com member ID nos params e dados atualizados no body (incluindo groups opcional)
 * @param res - Response com membro atualizado
 * @returns JSON com objeto Member atualizado ou erro
 */
export const updateMember = async (req: AuthRequest, res: Response) => {
  let memberUpdated = false;
  let previousMemberData: any = null;
  let previousGroups: string[] = [];
  let groupsAdded: string[] = [];
  let groupsRemoved: string[] = [];
  
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { id } = req.params;

    const churchId = req.church!.churchId;

    // Verifica se o membro pertence a esta igreja e busca dados atuais
    const { data: existingMember, error: checkError } = await supabase
      .from('members')
      .select('*')
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (checkError || !existingMember) {
      return res.status(404).json({
        error: 'Membro não encontrado',
        details: 'Não foi possível encontrar o membro solicitado'
      });
    }

    previousMemberData = { ...existingMember }; // Backup para rollback

    const existingAccess = assertCongregationAccess(req.church!, existingMember.congregation_id);
    if (!existingAccess.ok) {
      return res.status(existingAccess.status).json(existingAccess.body);
    }

    // Buscar grupos atuais do membro (para rollback se necessário)
    const { data: currentMemberGroups, error: currentGroupsError } = await supabase
      .from('member_groups')
      .select('group_id')
      .eq('member_id', id);

    if (currentGroupsError) {
      logError('Erro ao buscar grupos atuais:', currentGroupsError);
    }

    previousGroups = currentMemberGroups ? currentMemberGroups.map(mg => mg.group_id) : [];

    // Separar grupos do payload (se fornecidos)
    const { groups, ...dataWithoutGroups } = req.body as any;
    const newGroupIds = Array.isArray(groups) ? groups : [];

    // Normalizar datas antes de atualizar o membro (evita problemas de timezone)
    let normalizedData = normalizeMemberDates(dataWithoutGroups);
    normalizedData = applySpouseFieldsByMaritalStatus(normalizedData);
    if (normalizedData.name != null) {
      normalizedData.name = collapseMemberName(normalizedData.name as string);
    }

    // Só valida se o campo foi explicitamente enviado no payload
    if ('congregation_id' in dataWithoutGroups) {
      const congregationId = normalizedData.congregation_id as string | null | undefined;
      if (!congregationId || typeof congregationId !== 'string' || congregationId.trim() === '') {
        return res.status(400).json({
          error: 'Dados inválidos',
          details: 'A congregação é obrigatória para o membro'
        });
      }

      const congregationCheck = await validateCongregationBelongsToChurch(congregationId, churchId);
      if (!congregationCheck.valid) {
        return res.status(400).json({
          error: 'Congregação inválida',
          details: congregationCheck.message
        });
      }

      const newCongregationAccess = assertCongregationAccess(req.church!, congregationId);
      if (!newCongregationAccess.ok) {
        return res.status(newCongregationAccess.status).json(newCongregationAccess.body);
      }
    }

    const { error: validationError } = validateMember(
      { ...normalizedData, groups: newGroupIds },
      { mode: 'update' }
    );
    if (validationError) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: validationError.details.map((detail) => detail.message)
      });
    }

    const acknowledgeDuplicates = Boolean((req.body as { acknowledgeDuplicates?: boolean }).acknowledgeDuplicates);
    const duplicateWarnings = await findMemberDuplicateWarnings(churchId, {
      name: (normalizedData.name as string) ?? existingMember.name,
      birth: normalizedData.birth ?? existingMember.birth,
      email: (normalizedData.email as string) ?? existingMember.email,
    }, id);
    if (duplicateWarnings.length > 0 && !acknowledgeDuplicates) {
      return res.status(409).json({
        error: 'Possível duplicidade',
        code: 'DUPLICATE_CONFIRMATION_REQUIRED',
        warnings: duplicateWarnings,
      });
    }

    // Validar que os novos grupos existem e pertencem à igreja (se fornecidos)
    const groupsValidation = await validateGroups(newGroupIds, churchId);
    if (!groupsValidation.isValid) {
      return res.status(400).json({
        error: 'Erro ao validar grupos',
        details: groupsValidation.errorMessage || 'Um ou mais grupos são inválidos'
      });
    }

    // ====================
    // INÍCIO DA TRANSAÇÃO LÓGICA
    // ====================

    // PASSO 1: Atualiza o membro
    const consentInput = (req.body as { communication_consent?: boolean }).communication_consent;
    const updateData = {
      ...omitMemberControlFields(normalizedData),
      ...resolveConsentForUpdate(
        typeof consentInput === 'boolean' ? consentInput : undefined,
        existingMember
      ),
      minor_without_own_contact: 'minor_without_own_contact' in normalizedData
        ? Boolean(normalizedData.minor_without_own_contact)
        : existingMember.minor_without_own_contact,
      duplicate_review_pending: false,
      // Garantir que children seja um array JSON válido
      children: normalizedData.children !== undefined 
        ? (Array.isArray(normalizedData.children) ? normalizedData.children : [])
        : undefined
    };

    const { data: member, error: memberError } = await supabase
      .from('members')
      .update(updateData)
      .eq('id', id)
      .eq('church_id', churchId)
      .select()
      .single();

    if (memberError) {
      return res.status(400).json({
        error: 'Erro ao atualizar membro',
        details: memberError.message
      });
    }

    memberUpdated = true; // Marcador para rollback

    // PASSO 1.5: Se o membro foi inativado, remover de eventos futuros de calendário
    if (existingMember.active === true && member.active === false) {
      // Buscar participações futuras do membro em eventos
      const now = new Date().toISOString();
      
      const { data: futureParticipations, error: participationsError } = await supabase
        .from('calendar_participants')
        .select(`
          id,
          calendar_item_id,
          calendar_items!inner (
            start_date
          )
        `)
        .eq('member_id', id)
        .gte('calendar_items.start_date', now);

      if (participationsError) {
        logError('Erro ao buscar participações futuras:', participationsError);
        // Não falhar a operação, apenas logar o erro
      } else if (futureParticipations && futureParticipations.length > 0) {
        const participationIds = futureParticipations.map(p => p.id);
        
        const { error: removeParticipationsError } = await supabase
          .from('calendar_participants')
          .delete()
          .in('id', participationIds);

        if (removeParticipationsError) {
          logError('Erro ao remover participações futuras:', removeParticipationsError);
          // Não falhar a operação, apenas logar o erro
        }
      }
    }

    // PASSO 2: Gerenciar grupos (adicionar novos e remover antigos)
    // Calcular diferenças
    groupsAdded = newGroupIds.filter(gid => !previousGroups.includes(gid));
    groupsRemoved = previousGroups.filter(gid => !newGroupIds.includes(gid));

    // Remover grupos antigos
    if (groupsRemoved.length > 0) {
      const { error: removeError } = await supabase
        .from('member_groups')
        .delete()
        .eq('member_id', id)
        .in('group_id', groupsRemoved);

      if (removeError) {
        // ❌ ROLLBACK: Reverter atualização do membro
        logError('Erro ao remover grupos, fazendo rollback...', removeError);
        
        await supabase
          .from('members')
          .update(previousMemberData)
          .eq('id', id);

        return res.status(400).json({
          error: 'Erro ao remover membro dos grupos',
          details: removeError.message,
          rollback: 'Alterações do membro foram revertidas'
        });
      }
    }

    // Adicionar novos grupos
    if (groupsAdded.length > 0) {
      const memberGroupsData = groupsAdded.map(groupId => ({
        member_id: id,
        group_id: groupId
      }));

      const { error: addError } = await supabase
        .from('member_groups')
        .insert(memberGroupsData);

      if (addError) {
        // ❌ ROLLBACK: Reverter tudo (membro + grupos removidos)
        logError('Erro ao adicionar grupos, fazendo rollback completo...', addError);
        
        // Reverter membro
        await supabase
          .from('members')
          .update(previousMemberData)
          .eq('id', id);

        // Re-adicionar grupos que foram removidos
        if (groupsRemoved.length > 0) {
          const reAddGroupsData = groupsRemoved.map(groupId => ({
            member_id: id,
            group_id: groupId
          }));
          
          await supabase
            .from('member_groups')
            .insert(reAddGroupsData);
        }

        return res.status(400).json({
          error: 'Erro ao adicionar membro aos grupos',
          details: addError.message,
          rollback: 'Todas as alterações foram revertidas'
        });
      }
    }

    // ====================
    // FIM DA TRANSAÇÃO LÓGICA - SUCESSO!
    // ====================

    // Log da operação de atualização
    await logAudit(req, {
      entity: 'member',
      entityId: member.id,
      action: 'update',
      changesBefore: existingMember,
      changesAfter: { ...member, groups: newGroupIds }
    });

    res.json(member);

  } catch (error) {
    // ❌ ROLLBACK: Se houver erro inesperado, reverter tudo
    if (memberUpdated && previousMemberData) {
      logError('Erro inesperado, fazendo rollback completo...', error);
      
      try {
        // Reverter membro
        await supabase
          .from('members')
          .update(previousMemberData)
          .eq('id', req.params.id);

        // Reverter grupos adicionados
        if (groupsAdded.length > 0) {
          await supabase
            .from('member_groups')
            .delete()
            .eq('member_id', req.params.id)
            .in('group_id', groupsAdded);
        }

        // Re-adicionar grupos removidos
        if (groupsRemoved.length > 0) {
          const reAddGroupsData = groupsRemoved.map(groupId => ({
            member_id: req.params.id,
            group_id: groupId
          }));
          
          await supabase
            .from('member_groups')
            .insert(reAddGroupsData);
        }
      } catch (rollbackError) {
        logError('Erro ao fazer rollback:', rollbackError);
      }
    }

    logError('Erro ao atualizar membro:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Remove um membro permanentemente
 */
export const deleteMember = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { id } = req.params;

    const churchId = req.church!.churchId;

    // Verifica se o membro pertence a esta igreja e busca dados atuais
    const { data: existingMember, error: checkError } = await supabase
      .from('members')
      .select('*')
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (checkError || !existingMember) {
      return res.status(404).json({
        error: 'Membro não encontrado',
        details: 'Não foi possível encontrar o membro solicitado'
      });
    }

    const access = assertCongregationAccess(req.church!, existingMember.congregation_id);
    if (!access.ok) {
      return res.status(access.status).json(access.body);
    }

    // Remove o membro permanentemente
    const { error: memberError } = await supabase
      .from('members')
      .delete()
      .eq('id', id)
      .eq('church_id', churchId);

    if (memberError) {
      return res.status(400).json({
        error: 'Erro ao remover membro',
        details: memberError.message
      });
    }

    // Log da operação de exclusão
    await logAudit(req, {
      entity: 'member',
      entityId: existingMember.id,
      action: 'delete',
      changesBefore: existingMember
    });

    res.json({
      message: 'Membro removido com sucesso'
    });

  } catch (error) {
    logError('Erro ao remover membro:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Cria múltiplos membros de uma vez
 */
export const createBatchMembers = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const churchId = req.church!.churchId;

    const members = req.body;

    if (!Array.isArray(members)) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: 'O corpo da requisição deve ser um array de membros'
      });
    }

    // Verificar limite de membros do plano (criação em massa - tudo ou nada)
    const limitCheck = await checkMemberLimit(churchId, members.length);
    if (!limitCheck.canAdd) {
      return res.status(403).json({
        error: 'Limite de membros atingido',
        details: limitCheck.message || 'Não é possível adicionar esta quantidade de membros',
        currentCount: limitCheck.currentCount,
        limit: limitCheck.limit,
        remaining: limitCheck.remaining,
        requested: members.length,
        planType: limitCheck.planType,
      });
    }

    // Processa cada membro para adicionar o church_id, normalizar datas e garantir que active seja true
    for (const member of members) {
      const congregationId = member.congregation_id as string | null | undefined;
      if (!congregationId || String(congregationId).trim() === '') {
        return res.status(400).json({
          error: 'Dados inválidos',
          details: 'A congregação é obrigatória para cada membro do lote',
        });
      }
      const access = assertCongregationAccess(req.church!, congregationId);
      if (!access.ok) {
        return res.status(access.status).json(access.body);
      }
    }

    const membersWithChurchId = members.map(member => {
      const normalized = normalizeMemberDates(member);
      return {
        ...normalized,
        church_id: churchId,
        ...situationWriteFields('ativo'),
      };
    });

    // Insere os membros em lote
    const { data, error: insertError } = await supabase
      .from('members')
      .insert(membersWithChurchId)
      .select();

    if (insertError) {
      logError('Erro ao inserir membros:', insertError);
      return res.status(500).json({
        error: 'Erro ao criar membros',
        details: insertError.message
      });
    }

    res.status(201).json({
      message: 'Membros criados com sucesso',
      count: members.length,
      data
    });

  } catch (error) {
    logError('Erro ao criar membros em lote:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Gera relatórios agregados dos membros
 * 
 * @param req - Request com query parameters para filtros
 * @param res - Response com dados agregados de relatórios
 * 
 * @remarks
 * - Valida todos os filtros usando Joi
 * - Processa dados em lotes para melhor performance
 * - Valida que congregation_id pertence à igreja do usuário
 * - Registra operação no audit log
 */
export const getMemberReports = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    // Validar filtros usando Joi
    const { error: validationError, value: validatedFilters } = reportFiltersSchema.validate(req.query, {
      allowUnknown: false,
      stripUnknown: true
    });

    if (validationError) {
      return res.status(400).json({
        error: 'Filtros inválidos',
        details: validationError.details[0]?.message || 'Erro na validação dos filtros'
      });
    }

    // Parâmetros de filtro (já validados)
    const congregation_id = (validatedFilters.congregation_id as string) || '';

    const churchId = req.church!.churchId;

    const scoped = resolveScopedCongregationFilter(req.church!, congregation_id, {
      includeNullAsChurchWide: false,
    });
    if (!scoped.ok) {
      return res.status(scoped.status).json({
        error: 'Filtros inválidos',
        details: scoped.message,
      });
    }

    // Constrói a query base
    let query = supabase
      .from('members')
      .select(`
        *,
        congregations (
          id,
          name,
          abbreviation,
          address,
          city,
          state,
          leader,
          phone,
          is_primary
        )
      `)
      .eq('church_id', churchId)
      .order('id', { ascending: true });

    query = applyScopedCongregationFilter(query, 'congregation_id', scoped);

    // Buscar contagem total primeiro (mais eficiente)
    let countQuery = supabase
      .from('members')
      .select('*', { count: 'exact', head: true })
      .eq('church_id', churchId);

    countQuery = applyScopedCongregationFilter(countQuery, 'congregation_id', scoped);

    const { count: totalCount, error: countError } = await countQuery;
    
    if (countError) {
      logError('Erro ao contar membros:', countError);
      return res.status(500).json({
        error: 'Erro ao contar membros',
        details: countError.message
      });
    }

    const totalMembers = totalCount || 0;

    // Processar membros em lotes para evitar problemas de memória
    // Para igrejas grandes (>5000 membros), processar em chunks de 1000
    // Para igrejas menores, buscar todos de uma vez (mais eficiente)
    const CHUNK_SIZE = 1000;
    const allMembers: any[] = [];

    if (totalMembers > 5000) {
      // Processar em lotes para igrejas grandes
      let offset = 0;
      let hasMore = true;

      while (hasMore) {
        // Recriar query base para cada chunk (Supabase queries são imutáveis)
        let chunkQuery = supabase
          .from('members')
          .select(`
            *,
            congregations (
              id,
              name,
              abbreviation,
              address,
              city,
              state,
              leader,
              phone,
              is_primary
            )
          `)
          .eq('church_id', churchId)
          .order('id', { ascending: true })
          .range(offset, offset + CHUNK_SIZE - 1);

        // Reaplicar filtro de congregação
        chunkQuery = applyScopedCongregationFilter(chunkQuery, 'congregation_id', scoped);

        const { data: chunk, error: chunkError } = await chunkQuery;

        if (chunkError) {
          logError('Erro ao buscar chunk de membros:', chunkError);
          return res.status(500).json({
            error: 'Erro ao buscar membros',
            details: chunkError.message
          });
        }

        if (chunk && chunk.length > 0) {
          allMembers.push(...chunk);
          offset += CHUNK_SIZE;
          hasMore = chunk.length === CHUNK_SIZE;
        } else {
          hasMore = false;
        }
      }
    } else {
      // Para igrejas menores, buscar todos de uma vez (mais eficiente)
      const { data: membersData, error: membersError } = await query;

      if (membersError) {
        logError('Erro ao buscar membros:', membersError);
        return res.status(500).json({
          error: 'Erro ao buscar membros',
          details: membersError.message
        });
      }

      if (membersData) {
        allMembers.push(...membersData);
      }
    }

    // Calcula estatísticas gerais
    const activeMembers = allMembers.filter(m => m.active).length;
    const inactiveMembers = totalMembers - activeMembers;

    // Filtrar apenas membros ativos para dados demográficos
    const activeMembersOnly = allMembers.filter(m => m.active);

    // Estatísticas por gênero (apenas membros ativos)
    // Ordenado alfabeticamente por chave para consistência
    const genderStats = activeMembersOnly.reduce((acc, member) => {
      const gender = member.gender || 'Não informado';
      acc[gender] = (acc[gender] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const genderStatsSorted = Object.fromEntries(
      Object.entries(genderStats).sort(([a], [b]) => a.localeCompare(b))
    );

    // Estatísticas por estado civil (apenas membros ativos)
    // Ordenado alfabeticamente por chave para consistência
    const maritalStats = activeMembersOnly.reduce((acc, member) => {
      const status = member.marital_status || 'Não informado';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const maritalStatsSorted = Object.fromEntries(
      Object.entries(maritalStats).sort(([a], [b]) => a.localeCompare(b))
    );

    // Estatísticas por congregação (apenas membros ativos) —
    // seed com todas as congregações do escopo para incluir as com 0 membros.
    const congregationStats: Record<
      string,
      { count: number; id: string | null; is_primary: boolean }
    > = {};

    {
      let congregationsQuery = supabase
        .from('congregations')
        .select('id, name, is_primary')
        .eq('church_id', churchId)
        .order('name', { ascending: true });
      congregationsQuery = applyScopedCongregationFilter(congregationsQuery, 'id', scoped);
      const { data: allCongregations } = await congregationsQuery;
      for (const congregation of allCongregations || []) {
        const label = congregation.name || 'Sem nome';
        congregationStats[label] = {
          count: 0,
          id: congregation.id,
          is_primary: Boolean(congregation.is_primary),
        };
      }
    }

    activeMembersOnly.forEach((member) => {
      const congregationName = member.congregations?.name || 'Sem congregação';
      const congregationId = member.congregations?.id || null;
      const isPrimary = Boolean(member.congregations?.is_primary);

      if (!congregationStats[congregationName]) {
        congregationStats[congregationName] = {
          count: 0,
          id: congregationId,
          is_primary: isPrimary,
        };
      }
      congregationStats[congregationName].count++;
      if (isPrimary) {
        congregationStats[congregationName].is_primary = true;
      }
    });

    // Estatísticas Com filhos / Sem filhos (apenas membros ativos)
    const hasChildrenStats = activeMembersOnly.reduce(
      (acc, member) => {
        const hasChildren = Array.isArray(member.children) && member.children.length > 0;
        if (hasChildren) {
          acc['Com filhos'] += 1;
        } else {
          acc['Sem filhos'] += 1;
        }
        return acc;
      },
      { 'Com filhos': 0, 'Sem filhos': 0 } as Record<string, number>
    );


    // Estatísticas por cidade (apenas membros ativos)
    // Ordenado alfabeticamente por chave para consistência
    const cityStats = activeMembersOnly.reduce((acc, member) => {
      const city = member.city || 'Não informado';
      acc[city] = (acc[city] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const cityStatsSorted = Object.fromEntries(
      Object.entries(cityStats).sort(([a], [b]) => a.localeCompare(b))
    );

    // Estatísticas por estado (apenas membros ativos)
    // Ordenado alfabeticamente por chave para consistência
    const stateStats = activeMembersOnly.reduce((acc, member) => {
      const state = member.state || 'Não informado';
      acc[state] = (acc[state] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const stateStatsSorted = Object.fromEntries(
      Object.entries(stateStats).sort(([a], [b]) => a.localeCompare(b))
    );

    // Análise de faixa etária (apenas membros ativos)
    const ageRanges = {
      '0-12': 0,
      '13-17': 0,
      '18-25': 0,
      '26-35': 0,
      '36-50': 0,
      '51-65': 0,
      '65+': 0
    };

    // Usar função utilitária para cálculo correto de idade (considera timezone)
    const { calculateAge } = require('../utils/ageCalculator');
    
    activeMembersOnly.forEach(member => {
      const actualAge = calculateAge(member.birth);
      
      if (actualAge !== null) {
        if (actualAge <= 12) ageRanges['0-12']++;
        else if (actualAge <= 17) ageRanges['13-17']++;
        else if (actualAge <= 25) ageRanges['18-25']++;
        else if (actualAge <= 35) ageRanges['26-35']++;
        else if (actualAge <= 50) ageRanges['36-50']++;
        else if (actualAge <= 65) ageRanges['51-65']++;
        else ageRanges['65+']++;
      }
    });

    // Análise de batismos por período (membros com admission = "Batismo" ou "Batismo Infantil")
    const baptismByYear = allMembers.reduce((acc, member) => {
      if ((member.admission === 'Batismo' || member.admission === 'Batismo Infantil') && member.admission_date) {
        const parts = civilYearMonth(member.admission_date);
        if (!parts) return acc;
        acc[parts.year] = (acc[parts.year] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);

    // Análise de admissões por período (membros com admission diferente de "Batismo" e "Batismo Infantil")
    const admissionByYear = allMembers.reduce((acc, member) => {
      if (member.admission && member.admission !== 'Batismo' && member.admission !== 'Batismo Infantil' && member.admission_date) {
        const parts = civilYearMonth(member.admission_date);
        if (!parts) return acc;
        acc[parts.year] = (acc[parts.year] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);

    // Análise de batismos por mês (membros com admission = "Batismo" ou "Batismo Infantil")
    const baptismByMonth = allMembers.reduce((acc, member) => {
      if ((member.admission === 'Batismo' || member.admission === 'Batismo Infantil') && member.admission_date) {
        const parts = civilYearMonth(member.admission_date);
        if (!parts) return acc;
        const key = `${parts.year}-${parts.month}`;
        acc[key] = (acc[key] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);

    // Análise de admissões por mês (membros com admission diferente de "Batismo" e "Batismo Infantil")
    const admissionByMonth = allMembers.reduce((acc, member) => {
      if (member.admission && member.admission !== 'Batismo' && member.admission !== 'Batismo Infantil' && member.admission_date) {
        const parts = civilYearMonth(member.admission_date);
        if (!parts) return acc;
        const key = `${parts.year}-${parts.month}`;
        acc[key] = (acc[key] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);

    // Formatar todos os membros para manter compatibilidade com o frontend
    const formattedMembers = allMembers.map(member => ({
      ...member,
      congregation: member.congregations,
      congregations: undefined
    }));

    // Membros por ano (batizados ou admitidos)
    const membersByYear = formattedMembers.reduce((acc, member) => {
      if (!member.admission_date) return acc;
      const parts = civilYearMonth(member.admission_date);
      if (!parts) return acc;

      // Adiciona o membro ao ano do recebimento (seja batismo ou outro tipo)
      if (!acc[parts.year]) acc[parts.year] = [];
      acc[parts.year].push(member);
      
      return acc;
    }, {} as Record<string, any[]>);

    // Membros por mês (batizados ou admitidos)
    const membersByMonth = formattedMembers.reduce((acc, member) => {
      if (!member.admission_date) return acc;
      const parts = civilYearMonth(member.admission_date);
      if (!parts) return acc;

      // Adiciona o membro ao mês do recebimento (seja batismo ou outro tipo)
      const key = `${parts.year}-${parts.month}`;
      
      if (!acc[key]) acc[key] = [];
      acc[key].push(member);
      
      return acc;
    }, {} as Record<string, any[]>);

    // Top 10 ocupações (apenas membros ativos, alinhado à demografia)
    const occupationStats = activeMembersOnly.reduce((acc, member) => {
      const occupation = member.occupation || 'Não informado';
      acc[occupation] = (acc[occupation] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const topOccupations = Object.entries(occupationStats)
      .sort(([,a], [,b]) => (b as number) - (a as number))
      .slice(0, 10)
      .map(([occupation, count]) => ({ occupation, count }));

    // Membros admitidos no ano atual
    const currentYear = new Date().getFullYear();
    const yearStart = new Date(currentYear, 0, 1); // 1º de janeiro do ano atual
    const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59, 999); // 31 de dezembro do ano atual
    
    const recentMembers = allMembers.filter(member => {
      if (!member.admission_date) return false;
      const admissionDate = new Date(member.admission_date);
      return admissionDate >= yearStart && admissionDate <= yearEnd;
    }).length;

    // Membros batizados recentemente (últimos 30 dias)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentBaptisms = allMembers.filter(member => {
      if ((member.admission !== 'Batismo' && member.admission !== 'Batismo Infantil') || !member.admission_date) return false;
      return new Date(member.admission_date) >= thirtyDaysAgo;
    }).length;

    const integrationSelect = `
      id,
      name,
      status,
      created_at,
      expected_congregation:congregations!integration_members_expected_congregation_id_fkey (
        id,
        name,
        abbreviation
      ),
      mentor:members!integration_members_mentor_id_fkey (
        id,
        name
      )
    `;

    let integrationQuery = supabase
      .from('integration_members')
      .select(integrationSelect)
      .eq('church_id', churchId);

    const integrationScoped = resolveScopedCongregationFilter(req.church!, congregation_id, {
      includeNullAsChurchWide: true,
    });
    if (!integrationScoped.ok) {
      return res.status(integrationScoped.status).json({
        error: 'Filtros inválidos',
        details: integrationScoped.message,
      });
    }
    integrationQuery = applyScopedCongregationFilter(
      integrationQuery,
      'expected_congregation_id',
      integrationScoped
    );

    const {
      data: integrationData,
      error: integrationError
    } = await integrationQuery;

    let integrationMeta: { available: boolean; error?: string };

    interface IntegrationStatusCounts {
      inProgress: number;
      integrated: number;
      discarded: number;
    }

    interface IntegrationMemberSummary {
      id: string;
      name: string;
      status: string;
      created_at: string;
      expected_congregation?: { id: string; name: string | null } | null;
      mentor?: { id: string; name: string | null } | null;
    }

    let integrationPayload: {
      totals: IntegrationStatusCounts & { total: number };
      timeline: {
        totalsByYear: Record<string, IntegrationStatusCounts>;
        totalsByMonth: Record<string, IntegrationStatusCounts>;
        membersByYear: Record<string, IntegrationMemberSummary[]>;
        membersByMonth: Record<string, IntegrationMemberSummary[]>;
      };
    } | null = null;

    const createEmptyCounts = (): IntegrationStatusCounts => ({
      inProgress: 0,
      integrated: 0,
      discarded: 0
    });

    const ensureCounts = (
      collection: Record<string, IntegrationStatusCounts>,
      key: string
    ) => {
      if (!collection[key]) {
        collection[key] = createEmptyCounts();
      }
      return collection[key];
    };

    const statusMap = {
      em_progresso: 'inProgress',
      integrado: 'integrated',
      descartado: 'discarded'
    } as const;

    if (integrationError) {
      logError('Erro ao buscar integrantes de integração:', integrationError);
      integrationMeta = {
        available: false,
        error: integrationError.message
      };
    } else {
      integrationMeta = { available: true };

    const integrationTotals: IntegrationStatusCounts = createEmptyCounts();
    const integrationTotalsByYear: Record<string, IntegrationStatusCounts> = {};
    const integrationTotalsByMonth: Record<string, IntegrationStatusCounts> = {};
    const integrationMembersByYear: Record<string, IntegrationMemberSummary[]> = {};
    const integrationMembersByMonth: Record<string, IntegrationMemberSummary[]> = {};

    // Transforma os dados do Supabase (que retorna arrays para relacionamentos) 
    // para o formato esperado (objetos únicos ou null)
    const integrationMembers: IntegrationMemberSummary[] = (integrationData || []).map((member: any) => {
      const expectedCongregation = Array.isArray(member.expected_congregation) 
        ? (member.expected_congregation[0] || null)
        : (member.expected_congregation || null);
      
      const mentor = Array.isArray(member.mentor)
        ? (member.mentor[0] || null)
        : (member.mentor || null);

      return {
        id: member.id,
        name: member.name,
        status: member.status,
        created_at: member.created_at,
        expected_congregation: expectedCongregation,
        mentor: mentor
      } as IntegrationMemberSummary;
    });

    integrationMembers.forEach(member => {
      if (!member.created_at) {
        return;
      }

      const createdAt = new Date(member.created_at);

      if (Number.isNaN(createdAt.getTime())) {
        return;
      }

      const year = createdAt.getFullYear().toString();
      const month = String(createdAt.getMonth() + 1).padStart(2, '0');
      const yearMonthKey = `${year}-${month}`;

      const statusKey =
        statusMap[member.status as keyof typeof statusMap] ?? 'inProgress';

      integrationTotals[statusKey] += 1;
      ensureCounts(integrationTotalsByYear, year)[statusKey] += 1;
      ensureCounts(integrationTotalsByMonth, yearMonthKey)[statusKey] += 1;

      const summary: IntegrationMemberSummary = {
        id: member.id,
        name: member.name,
        status: member.status,
        created_at: member.created_at,
        expected_congregation: member.expected_congregation || null,
        mentor: member.mentor || null
      };

      if (!integrationMembersByYear[year]) {
        integrationMembersByYear[year] = [];
      }
      integrationMembersByYear[year].push(summary);

      if (!integrationMembersByMonth[yearMonthKey]) {
        integrationMembersByMonth[yearMonthKey] = [];
      }
      integrationMembersByMonth[yearMonthKey].push(summary);
    });

    const sortByCreatedDesc = (list: IntegrationMemberSummary[]) => {
      return list.sort((a, b) => {
        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();
        return dateB - dateA;
      });
    };

    Object.keys(integrationMembersByYear).forEach(year => {
      integrationMembersByYear[year] = sortByCreatedDesc(integrationMembersByYear[year]);
    });

    Object.keys(integrationMembersByMonth).forEach(yearMonth => {
      integrationMembersByMonth[yearMonth] = sortByCreatedDesc(integrationMembersByMonth[yearMonth]);
    });

    integrationPayload = {
      totals: {
        ...integrationTotals,
        total: integrationMembers.length
      },
      timeline: {
        totalsByYear: integrationTotalsByYear,
        totalsByMonth: integrationTotalsByMonth,
        membersByYear: integrationMembersByYear,
        membersByMonth: integrationMembersByMonth
      }
    };
    }

    res.json({
      summary: {
        totalMembers,
        activeMembers,
        inactiveMembers,
        recentMembers,
        recentBaptisms,
        activePercentage: totalMembers > 0 ? Math.round((activeMembers / totalMembers) * 100) : 0
      },
      demographics: {
        gender: genderStatsSorted,
        maritalStatus: maritalStatsSorted,
        hasChildren: hasChildrenStats,
        ageRanges,
        cities: cityStatsSorted,
        states: stateStatsSorted
      },
      churchStructure: {
        congregations: congregationStats
      },
      timeline: {
        baptismsByYear: baptismByYear,
        admissionsByYear: admissionByYear,
        baptismsByMonth: baptismByMonth,
        admissionsByMonth: admissionByMonth,
        membersByYear: membersByYear,
        membersByMonth: membersByMonth
      },
      integration: integrationPayload,
      integrationMeta,
      topOccupations,
      filters: {
        congregation_id: congregation_id || null
      },
      generatedAt: new Date().toISOString()
    });

  } catch (error) {
    logError('Erro ao gerar relatório:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Retorna a contagem de aniversariantes em um mês específico
 */
export const getBirthdaysCount = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    // Parâmetros de filtro (mês, ano e congregação)
    const month = parseInt(req.query.month as string) || new Date().getMonth() + 1; // 1-12
    const year = parseInt(req.query.year as string) || new Date().getFullYear();
    const congregationId = req.query.congregation_id as string | undefined;

    // Validar mês
    if (month < 1 || month > 12) {
      return res.status(400).json({
        error: 'Parâmetro inválido',
        details: 'O mês deve estar entre 1 e 12'
      });
    }

    const churchId = req.church!.churchId;

    // Buscar todos os membros ativos da igreja com data de nascimento
    let query = supabase
      .from('members')
      .select('id, name, birth')
      .eq('church_id', churchId)
      .eq('active', true)
      .not('birth', 'is', null);

    // Aplicar filtro de congregação se fornecido
    const scoped = resolveScopedCongregationFilter(req.church!, congregationId, {
      includeNullAsChurchWide: false,
    });
    if (!scoped.ok) {
      return res.status(scoped.status).json({
        error: 'Parâmetro inválido',
        details: scoped.message,
      });
    }
    query = applyScopedCongregationFilter(query, 'congregation_id', scoped);

    const { data: members, error: membersError } = await query;

    if (membersError) {
      logError('Erro ao buscar membros:', membersError);
      return res.status(500).json({
        error: 'Erro ao buscar membros',
        details: membersError.message
      });
    }

    // Função auxiliar para extrair mês de uma data "YYYY-MM-DD" (ou ISO)
    const getMonthFromBirth = (birth: unknown): number | null => {
      if (!birth) return null;
      const raw = String(birth);
      const datePart = raw.includes('T') ? raw.split('T')[0] : raw;
      const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) return null;
      return parseInt(match[2], 10);
    };

    // Filtrar membros que fazem aniversário no mês especificado (sem usar Date() para evitar timezone)
    const birthdaysInMonth = (members || []).filter(member => {
      const birthMonth = getMonthFromBirth(member.birth);
      if (!birthMonth) return false;
      return birthMonth === month;
    });

    res.json({
      count: birthdaysInMonth.length,
      month,
      year
    });

  } catch (error) {
    logError('Erro ao buscar aniversariantes:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Retorna a lista completa de aniversariantes em um mês específico
 */
export const getBirthdaysList = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    // Parâmetros de filtro (mês, ano e congregação)
    const month = parseInt(req.query.month as string) || new Date().getMonth() + 1; // 1-12
    const year = parseInt(req.query.year as string) || new Date().getFullYear();
    const congregationId = req.query.congregation_id as string | undefined;

    // Validar mês
    if (month < 1 || month > 12) {
      return res.status(400).json({
        error: 'Parâmetro inválido',
        details: 'O mês deve estar entre 1 e 12'
      });
    }

    const churchId = req.church!.churchId;

    // Buscar todos os membros ativos da igreja com data de nascimento
    let query = supabase
      .from('members')
      .select(`
        id,
        name,
        birth,
        phone,
        whatsapp,
        email,
        congregations (
          id,
          name,
          abbreviation
        )
      `)
      .eq('church_id', churchId)
      .eq('active', true)
      .not('birth', 'is', null);

    // Aplicar filtro de congregação se fornecido
    const scoped = resolveScopedCongregationFilter(req.church!, congregationId, {
      includeNullAsChurchWide: false,
    });
    if (!scoped.ok) {
      return res.status(scoped.status).json({
        error: 'Parâmetro inválido',
        details: scoped.message,
      });
    }
    query = applyScopedCongregationFilter(query, 'congregation_id', scoped);

    const { data: members, error: membersError } = await query;

    if (membersError) {
      logError('Erro ao buscar membros:', membersError);
      return res.status(500).json({
        error: 'Erro ao buscar membros',
        details: membersError.message
      });
    }

    // Função auxiliar para extrair dia e mês de uma data "YYYY-MM-DD" (ou ISO)
    const getDayMonthFromBirth = (birth: unknown): { day: number; month: number } | null => {
      if (!birth) return null;
      const raw = String(birth);
      const datePart = raw.includes('T') ? raw.split('T')[0] : raw;
      const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) return null;
      const day = parseInt(match[3], 10);
      const month = parseInt(match[2], 10);
      return { day, month };
    };

    // Filtrar e mapear membros que fazem aniversário no mês especificado (sem usar Date() para evitar timezone)
    const birthdaysInMonth = (members || [])
      .reduce<Array<{
        id: string;
        name: string;
        birth: string;
        birthDay: number;
        birthMonth: number;
        phone?: string | null;
        whatsapp?: string | null;
        email?: string | null;
        congregation?: any;
      }>>((acc, member) => {
        const dm = getDayMonthFromBirth(member.birth);
        if (!dm || dm.month !== month) return acc;

        acc.push({
          id: member.id as string,
          name: member.name as string,
          birth: member.birth as string,
          birthDay: dm.day,
          birthMonth: dm.month,
          phone: member.phone as string | null | undefined,
          whatsapp: member.whatsapp as string | null | undefined,
          email: member.email as string | null | undefined,
          congregation: Array.isArray(member.congregations) 
            ? member.congregations[0] 
            : member.congregations
        });

        return acc;
      }, [])
      .sort((a, b) => a.birthDay - b.birthDay); // Ordenar por dia do mês

    res.json({
      data: birthdaysInMonth,
      count: birthdaysInMonth.length,
      month,
      year
    });

  } catch (error) {
    logError('Erro ao buscar lista de aniversariantes:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * ACHADO 05 / DEV-179: Altera a situação do membro de forma atômica.
 * Body: { situation } (preferido) ou { active: boolean } (compat → Ativo/Inativo).
 * → Ativo revalida limite do plano. Saída de Ativo limpa agenda futura (BR-MEM-011).
 *
 * PATCH /api/members/:id/status
 */
export const setMemberStatus = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autorizado', details: 'Usuário não está autenticado' });
    }

    const { id } = req.params;
    const churchId = req.church!.churchId;

    const resolved = resolveSituationFromStatusBody(req.body || {});
    if (!resolved.ok) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: resolved.details,
      });
    }

    const nextSituation = resolved.situation;
    const nextActive = nextSituation === 'ativo';

    const { data: existing, error: checkError } = await supabase
      .from('members')
      .select('id, name, active, situation, congregation_id')
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (checkError || !existing) {
      return res.status(404).json({
        error: 'Membro não encontrado',
        details: 'Não foi possível encontrar o membro solicitado'
      });
    }

    const access = assertCongregationAccess(req.church!, existing.congregation_id);
    if (!access.ok) {
      return res.status(access.status).json(access.body);
    }

    const previousSituation = isMemberSituation(existing.situation)
      ? existing.situation
      : existing.active
        ? 'ativo'
        : 'inativo';

    if (previousSituation === nextSituation) {
      return res.json({
        message: 'Situação do membro inalterada',
        member: {
          id: existing.id,
          name: existing.name,
          active: existing.active,
          situation: previousSituation,
        },
      });
    }

    // Reativação (qualquer não-Ativo → Ativo) revalida cota
    if (nextActive && !existing.active) {
      const limitCheck = await checkMemberLimit(churchId, 1);
      if (!limitCheck.canAdd) {
        return res.status(403).json({
          error: 'Limite de membros atingido',
          details: limitCheck.message || 'Não é possível reativar: limite do plano atingido',
          currentCount: limitCheck.currentCount,
          limit: limitCheck.limit,
        });
      }
    }

    const writeFields = situationWriteFields(nextSituation);
    const { data: updated, error: updateError } = await supabase
      .from('members')
      .update(writeFields)
      .eq('id', id)
      .eq('church_id', churchId)
      .select('id, name, active, situation, situation_changed_at')
      .single();

    if (updateError || !updated) {
      logError('Erro ao atualizar situação do membro:', updateError);
      return res.status(500).json({
        error: 'Erro ao atualizar situação do membro',
        details: updateError?.message
      });
    }

    // BR-MEM-011: saída de Ativo remove participações futuras
    if (existing.active === true && nextActive === false) {
      const now = new Date().toISOString();
      const { data: futureParticipations, error: participationsError } = await supabase
        .from('calendar_participants')
        .select(`
          id,
          calendar_item_id,
          calendar_items!inner (
            start_date
          )
        `)
        .eq('member_id', id)
        .gte('calendar_items.start_date', now);

      if (participationsError) {
        logError('Erro ao buscar participações futuras do membro desativado:', participationsError);
      } else if (futureParticipations && futureParticipations.length > 0) {
        const participationIds = futureParticipations.map(p => p.id);
        const { error: removeError } = await supabase
          .from('calendar_participants')
          .delete()
          .in('id', participationIds);

        if (removeError) {
          logError('Erro ao remover participações futuras do membro desativado:', removeError);
        }
      }
    }

    await logAudit(req, {
      entity: 'member',
      entityId: id,
      action: 'update',
      changesBefore: {
        name: existing.name,
        active: existing.active,
        situation: previousSituation,
      },
      changesAfter: {
        name: updated.name,
        active: updated.active,
        situation: updated.situation,
      },
    });

    const label = MEMBER_SITUATION_LABELS[nextSituation];
    res.json({
      message: `Situação do membro atualizada para ${label}`,
      member: updated,
    });

  } catch (error) {
    logError('Erro ao alterar situação do membro:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};