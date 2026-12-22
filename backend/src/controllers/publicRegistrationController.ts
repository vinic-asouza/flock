import { Response } from 'express';
import { supabaseAdmin as supabase } from '../services/supabase';
import { PublicRegistrationRequest } from '../types';
import { validateMember } from '../validators/memberValidator';
import { validateGroups } from '../utils/memberValidations';
import { collapseMemberName } from '../utils/memberIdentity';
import { normalizeMemberDates } from '../utils/dateNormalizer';
import { PENDING_REGISTRATIONS_CAP, buildPendingPayload } from '../utils/pendingRegistration';
import { validateCongregationBelongsToChurch } from '../utils/congregationValidation';
import { applySpouseFieldsByMaritalStatus } from '../utils/spouseFieldsByMaritalStatus';

/**
 * Valida um link de registro público (sem criar membro)
 * Usado para verificar se o link é válido antes de exibir o formulário
 */
export const validateRegistrationLink = async (
  req: PublicRegistrationRequest,
  res: Response
) => {
  try {
    const registrationLink = req.registrationLink!;
    const churchId = req.churchId!;

    const { data: church, error: churchError } = await supabase
      .from('churches')
      .select('id, name')
      .eq('id', churchId)
      .single();

    if (churchError || !church) {
      return res.status(404).json({
        error: 'Igreja não encontrada',
        details: 'A igreja associada a este link não foi encontrada'
      });
    }

    // DEV-281: o envio não consome cota (cadastro vai para aprovação); o limite do plano é checado na aprovação.

    if (!registrationLink.default_congregation_id) {
      return res.status(400).json({
        valid: false,
        error: 'Link mal configurado',
        details: 'Este link de registro não tem congregação definida. Solicite um novo link à secretaria da igreja.',
        church_name: church.name,
        blocked_reason: 'missing_congregation',
      });
    }

    // Nota: congregations não tem coluna `active` (só members/groups usam flags)
    const { data: congregation } = await supabase
      .from('congregations')
      .select('id, name, abbreviation')
      .eq('id', registrationLink.default_congregation_id)
      .eq('church_id', churchId)
      .single();

    if (!congregation) {
      return res.status(400).json({
        valid: false,
        error: 'Link mal configurado',
        details: 'A congregação associada a este link não está disponível. Solicite um novo link à secretaria da igreja.',
        church_name: church.name,
        blocked_reason: 'invalid_congregation',
      });
    }

    res.json({
      valid: true,
      church_name: church.name,
      expires_at: registrationLink.expires_at,
      max_uses: registrationLink.max_uses,
      current_uses: registrationLink.current_uses,
      remaining_uses: registrationLink.max_uses
        ? registrationLink.max_uses - registrationLink.current_uses
        : null,
      default_congregation_id: congregation.id,
      default_congregation: congregation,
    });

  } catch (error) {
    console.error('Erro ao validar link de registro:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};

/**
 * Lista grupos disponíveis para autocadastro público (filtrados por congregação)
 */
export const listPublicRegistrationGroups = async (
  req: PublicRegistrationRequest,
  res: Response
) => {
  try {
    const churchId = req.churchId!;
    const registrationLink = req.registrationLink!;
    const congregation_id = registrationLink.default_congregation_id;

    if (!congregation_id) {
      return res.status(400).json({
        error: 'Link mal configurado',
        details: 'Este link de registro não tem congregação definida.',
      });
    }

    const congregationCheck = await validateCongregationBelongsToChurch(congregation_id, churchId);
    if (!congregationCheck.valid) {
      return res.status(400).json({
        error: 'Congregação inválida',
        details: congregationCheck.message,
      });
    }

    const { data: groups, error } = await supabase
      .from('groups')
      .select(`
        id,
        name,
        congregations (
          id,
          name,
          abbreviation
        )
      `)
      .eq('church_id', churchId)
      .eq('status', true)
      .eq('congregation_id', congregation_id)
      .order('name');

    if (error) {
      return res.status(400).json({
        error: 'Erro ao buscar grupos',
        details: error.message,
      });
    }

    res.json(groups || []);
  } catch (error) {
    console.error('Erro ao listar grupos públicos:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido',
    });
  }
};

/**
 * Recebe um cadastro enviado por link público (DEV-281).
 * Não cria `members`: registra uma solicitação pendente que Admin/Editor aprova depois
 * (a cota do plano só é consumida na aprovação).
 */
export const createMemberViaPublicLink = async (
  req: PublicRegistrationRequest,
  res: Response
) => {
  try {
    const registrationLink = req.registrationLink!;
    const churchId = req.churchId!;

    // Congregação vem exclusivamente do link (não aceitar override do body)
    const congregationId = registrationLink.default_congregation_id;

    if (!congregationId) {
      return res.status(400).json({
        error: 'Link mal configurado',
        details: 'Este link de registro não tem congregação definida. Solicite um novo link à secretaria da igreja.'
      });
    }

    const payload = {
      ...req.body,
      congregation_id: congregationId,
    };
    if (payload.name != null) {
      payload.name = collapseMemberName(payload.name as string);
    }

    const { error: validationError } = validateMember(payload, { mode: 'create' });
    if (validationError) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: validationError.details.map(detail => detail.message)
      });
    }

    let normalizedData = normalizeMemberDates(payload);
    normalizedData = applySpouseFieldsByMaritalStatus(normalizedData);

    const congregationCheck = await validateCongregationBelongsToChurch(congregationId, churchId);
    if (!congregationCheck.valid) {
      return res.status(400).json({
        error: 'Congregação inválida',
        details: congregationCheck.message,
      });
    }

    const rawGroups = (req.body as { groups?: unknown }).groups;
    const groups = Array.isArray(rawGroups)
      ? rawGroups.filter((g): g is string => typeof g === 'string' && g.trim() !== '')
      : [];
    const groupsValidation = await validateGroups(groups, churchId);
    if (!groupsValidation.isValid) {
      return res.status(400).json({
        error: 'Erro ao validar grupos',
        details: groupsValidation.errorMessage || 'Um ou mais grupos são inválidos',
      });
    }

    const { count: pendingCount, error: pendingCountError } = await supabase
      .from('member_registration_requests')
      .select('id', { count: 'exact', head: true })
      .eq('church_id', churchId);

    if (pendingCountError) {
      console.error('Erro ao contar cadastros pendentes:', pendingCountError.message);
      return res.status(500).json({
        error: 'Erro interno do servidor',
        details: 'Não foi possível registrar o cadastro. Tente novamente.',
      });
    }

    if ((pendingCount ?? 0) >= PENDING_REGISTRATIONS_CAP) {
      return res.status(409).json({
        error: 'Fila de cadastros cheia',
        code: 'PENDING_QUEUE_FULL',
        details: 'Há muitos cadastros aguardando aprovação. Tente novamente mais tarde ou contate a secretaria da igreja.',
      });
    }

    const pendingPayload = buildPendingPayload(normalizedData, {
      congregationId,
      groups,
      communicationConsent: (req.body as { communication_consent?: unknown }).communication_consent,
    });

    const { data: pendingRequest, error: insertError } = await supabase
      .from('member_registration_requests')
      .insert([
        {
          church_id: churchId,
          link_id: registrationLink.id,
          link_name: registrationLink.notes?.trim() || null,
          congregation_id: congregationId,
          name: pendingPayload.name as string,
          payload: pendingPayload,
        },
      ])
      .select('id')
      .single();

    if (insertError || !pendingRequest) {
      console.error('Erro ao registrar cadastro pendente:', insertError?.message);
      return res.status(400).json({
        error: 'Erro ao registrar cadastro',
        details: insertError?.message ?? 'Não foi possível registrar o cadastro.',
      });
    }

    if (registrationLink.max_uses !== null) {
      const { data: claimed, error: claimError } = await supabase
        .from('public_registration_links')
        .update({ current_uses: registrationLink.current_uses + 1 })
        .eq('id', registrationLink.id)
        .eq('current_uses', registrationLink.current_uses)
        .lt('current_uses', registrationLink.max_uses)
        .select('current_uses')
        .single();

      if (claimError || !claimed) {
        await supabase.from('member_registration_requests').delete().eq('id', pendingRequest.id);
        return res.status(409).json({
          error: 'Limite de usos atingido',
          details: 'O limite máximo de cadastros deste link foi atingido. Tente novamente ou contate a igreja.'
        });
      }
    } else {
      const { error: updateError } = await supabase
        .from('public_registration_links')
        .update({ current_uses: registrationLink.current_uses + 1 })
        .eq('id', registrationLink.id);

      if (updateError) {
        console.error('Erro ao atualizar contador de usos (sem limite):', updateError);
      }
    }

    const { data: church } = await supabase
      .from('churches')
      .select('name')
      .eq('id', churchId)
      .single();

    res.status(201).json({
      message: 'Cadastro enviado para aprovação',
      status: 'pending',
      church_name: church?.name || 'Igreja'
    });

  } catch (error) {
    console.error('Erro ao registrar cadastro via link público:', error);
    res.status(500).json({
      error: 'Erro interno do servidor',
      details: error instanceof Error ? error.message : 'Erro desconhecido'
    });
  }
};
