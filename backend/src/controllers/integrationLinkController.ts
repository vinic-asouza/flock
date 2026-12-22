import { Response } from 'express';
import { randomBytes } from 'crypto';
import { supabaseAdmin as supabase } from '../services/supabase';
import { AuthRequest, PublicIntegrationLink, CreateIntegrationLinkData } from '../types';
import { validateIntegrationLink } from '../validators/integrationLinkValidator';
import { logAudit } from '../utils/auditLogger';
import { assertCongregationAccess } from '../utils/congregationScope';
import { error as logError } from '../utils/logger';

/**
 * Gera um token único e seguro para o link de integração
 */
const generateSecureToken = (): string => {
  // Gera um token de 32 bytes (256 bits) em base64
  // Remove caracteres especiais e deixa apenas alfanuméricos
  return randomBytes(32)
    .toString('base64')
    .replace(/[+/=]/g, '')
    .substring(0, 48); // Limita a 48 caracteres para URLs mais curtas
};

/**
 * Lista todos os links de integração da igreja do usuário
 * 
 * Retorna links com:
 * - URL completa
 * - Status (ativo, expirado, limite atingido)
 * - Contadores de uso
 * 
 * @param req - Request autenticado
 * @param res - Response com lista de links
 * @returns JSON com data (array de links) e count (total)
 */
export const listIntegrationLinks = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    // Buscar a igreja do usuário
    const churchId = req.church!.churchId;


    // Buscar todos os links da igreja
    const { data: links, error: linksError } = await supabase
      .from('public_integration_links')
      .select('*')
      .eq('church_id', churchId)
      .order('created_at', { ascending: false });

    if (linksError) {
      logError('Erro ao buscar links:', linksError);
      return res.status(500).json({
        error: 'Erro ao buscar links de integração',
        details: linksError.message
      });
    }

    // Construir URLs completas para cada link
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    const linksWithUrls = links.map(link => ({
      ...link,
      url: `${frontendUrl}/public/integration/${link.token}`,
      is_expired: new Date(link.expires_at) <= new Date(),
      remaining_uses: link.max_uses 
        ? link.max_uses - link.current_uses 
        : null,
      is_limit_reached: link.max_uses 
        ? link.current_uses >= link.max_uses 
        : false
    }));

    res.json({
      data: linksWithUrls,
      count: linksWithUrls.length
    });

  } catch (error) {
    logError('Erro ao listar links de integração:', error);
    res.status(500).json({
      error: 'Erro ao carregar links de integração',
      details: error instanceof Error ? error.message : 'Não foi possível carregar a lista de links. Tente novamente.'
    });
  }
};

/**
 * Busca um link de integração específico por ID
 * 
 * @param req - Request com link ID nos params
 * @param res - Response com dados do link
 * @returns JSON com objeto PublicIntegrationLink completo
 */
export const getIntegrationLink = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { id } = req.params;

    // Buscar a igreja do usuário
    const churchId = req.church!.churchId;


    // Buscar o link
    const { data: link, error: linkError } = await supabase
      .from('public_integration_links')
      .select('*')
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (linkError || !link) {
      return res.status(404).json({
        error: 'Link não encontrado',
        details: 'O link de integração solicitado não foi encontrado'
      });
    }

    // Construir URL completa
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    const linkWithUrl = {
      ...link,
      url: `${frontendUrl}/public/integration/${link.token}`
    };

    res.json(linkWithUrl);

  } catch (error) {
    logError('Erro ao buscar link de integração:', error);
    res.status(500).json({
      error: 'Erro ao carregar link de integração',
      details: error instanceof Error ? error.message : 'Não foi possível carregar os dados do link. Tente novamente.'
    });
  }
};

/**
 * Cria um novo link de integração pública
 * 
 * Processo:
 * 1. Valida data de expiração (deve ser no futuro)
 * 2. Valida max_uses (se fornecido, deve ser > 0)
 * 3. Gera token único e seguro
 * 4. Cria link
 * 5. Registra auditoria
 * 
 * @param req - Request com dados do link no body (expires_at, max_uses, notes)
 * @param res - Response com link criado incluindo URL completa
 * @returns JSON com objeto PublicIntegrationLink criado (status 201) ou erro
 */
export const createIntegrationLink = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { error: validationError } = validateIntegrationLink(req.body);
    if (validationError) {
      return res.status(400).json({
        error: 'Dados inválidos',
        details: validationError.details.map(detail => detail.message)
      });
    }

    const churchId = req.church!.churchId;
    const defaultCongregationId = req.body.default_congregation_id as string;

    const { data: congregation, error: congError } = await supabase
      .from('congregations')
      .select('id')
      .eq('id', defaultCongregationId)
      .eq('church_id', churchId)
      .single();

    if (congError || !congregation) {
      return res.status(400).json({
        error: 'Congregação inválida',
        details: 'A congregação especificada não pertence à sua igreja'
      });
    }

    const access = assertCongregationAccess(req.church!, defaultCongregationId);
    if (!access.ok) {
      return res.status(access.status).json(access.body);
    }

    let token = generateSecureToken();
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      const { data: existingLink } = await supabase
        .from('public_integration_links')
        .select('id')
        .eq('token', token)
        .single();

      if (!existingLink) {
        break;
      }

      token = generateSecureToken();
      attempts++;
    }

    if (attempts >= maxAttempts) {
      return res.status(500).json({
        error: 'Erro ao gerar token',
        details: 'Não foi possível gerar um token único. Tente novamente.'
      });
    }

    const linkData = {
      church_id: churchId,
      token,
      expires_at: req.body.expires_at,
      max_uses: req.body.max_uses || null,
      current_uses: 0,
      is_active: true,
      created_by: req.user.id,
      default_congregation_id: defaultCongregationId,
      notes: req.body.notes || null
    };

    const { data: link, error: linkError } = await supabase
      .from('public_integration_links')
      .insert([linkData])
      .select()
      .single();

    if (linkError) {
      logError('Erro ao criar link:', linkError);
      return res.status(400).json({
        error: 'Erro ao criar link de integração',
        details: linkError.message
      });
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    const linkWithUrl = {
      ...link,
      url: `${frontendUrl}/public/integration/${link.token}`
    };

    await logAudit(req, {
      entity: 'public_integration_link',
      entityId: link.id,
      action: 'create',
      changesAfter: linkWithUrl
    });

    res.status(201).json(linkWithUrl);

  } catch (error) {
    logError('Erro ao criar link de integração:', error);
    res.status(500).json({
      error: 'Erro ao gerar link de integração',
      details: error instanceof Error ? error.message : 'Não foi possível criar o link. Verifique os dados e tente novamente.'
    });
  }
};

/**
 * Atualiza um link de integração existente
 * 
 * Permite atualizar:
 * - Data de expiração
 * - Número máximo de usos
 * - Status (ativo/inativo)
 * - Notas
 * 
 * @param req - Request com link ID nos params e dados atualizados no body
 * @param res - Response com link atualizado
 * @returns JSON com objeto PublicIntegrationLink atualizado ou erro
 */
export const updateIntegrationLink = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { id } = req.params;

    // Buscar a igreja do usuário
    const churchId = req.church!.churchId;


    // Buscar o link existente
    const { data: existingLink, error: fetchError } = await supabase
      .from('public_integration_links')
      .select('*')
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (fetchError || !existingLink) {
      return res.status(404).json({
        error: 'Link não encontrado',
        details: 'O link de integração solicitado não foi encontrado'
      });
    }

    if (
      req.body.expires_at ||
      req.body.max_uses !== undefined ||
      req.body.default_congregation_id !== undefined ||
      req.body.notes !== undefined
    ) {
      const expiresAtString = req.body.expires_at
        ? req.body.expires_at
        : (existingLink.expires_at instanceof Date
          ? existingLink.expires_at.toISOString()
          : typeof existingLink.expires_at === 'string'
          ? existingLink.expires_at
          : new Date(existingLink.expires_at).toISOString());

      const validationPayload: CreateIntegrationLinkData = {
        expires_at: expiresAtString,
        max_uses: req.body.max_uses !== undefined ? req.body.max_uses : existingLink.max_uses,
        default_congregation_id:
          req.body.default_congregation_id ?? existingLink.default_congregation_id ?? '',
        notes: req.body.notes ?? existingLink.notes ?? null
      };

      const { error: validationError } = validateIntegrationLink(validationPayload);
      if (validationError) {
        return res.status(400).json({
          error: 'Dados inválidos',
          details: validationError.details.map(detail => detail.message)
        });
      }
    }

    if (req.body.default_congregation_id !== undefined) {
      if (!req.body.default_congregation_id) {
        return res.status(400).json({
          error: 'Dados inválidos',
          details: ['Congregação é obrigatória']
        });
      }

      const { data: congregation, error: congError } = await supabase
        .from('congregations')
        .select('id')
        .eq('id', req.body.default_congregation_id)
        .eq('church_id', churchId)
        .single();

      if (congError || !congregation) {
        return res.status(400).json({
          error: 'Congregação inválida',
          details: 'A congregação especificada não pertence à sua igreja'
        });
      }

      const access = assertCongregationAccess(req.church!, req.body.default_congregation_id);
      if (!access.ok) {
        return res.status(access.status).json(access.body);
      }
    }

    const updateData: Partial<PublicIntegrationLink> = {
      ...(req.body.expires_at && { expires_at: new Date(req.body.expires_at) as any }),
      ...(req.body.max_uses !== undefined && { max_uses: req.body.max_uses }),
      ...(req.body.is_active !== undefined && { is_active: req.body.is_active }),
      ...(req.body.default_congregation_id !== undefined && {
        default_congregation_id: req.body.default_congregation_id
      }),
      ...(req.body.notes !== undefined && { notes: req.body.notes || null })
    };

    // Atualizar o link
    const { data: updatedLink, error: updateError } = await supabase
      .from('public_integration_links')
      .update(updateData)
      .eq('id', id)
      .eq('church_id', churchId)
      .select()
      .single();

    if (updateError) {
      logError('Erro ao atualizar link:', updateError);
      return res.status(400).json({
        error: 'Erro ao atualizar link de integração',
        details: updateError.message
      });
    }

    // Construir URL completa
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    const linkWithUrl = {
      ...updatedLink,
      url: `${frontendUrl}/public/integration/${updatedLink.token}`
    };

    await logAudit(req, {
      entity: 'public_integration_link',
      entityId: existingLink.id,
      action: 'update',
      changesBefore: existingLink,
      changesAfter: linkWithUrl
    });

    res.json(linkWithUrl);

  } catch (error) {
    logError('Erro ao atualizar link de integração:', error);
    res.status(500).json({
      error: 'Erro ao atualizar link de integração',
      details: error instanceof Error ? error.message : 'Não foi possível atualizar o link. Tente novamente.'
    });
  }
};

/**
 * Desativa um link de integração (soft delete)
 * 
 * Define is_active = false, mas mantém o link no banco de dados
 * 
 * @param req - Request com link ID nos params
 * @param res - Response com mensagem de sucesso
 * @returns JSON com mensagem de confirmação ou erro
 */
export const deactivateIntegrationLink = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { id } = req.params;

    // Buscar a igreja do usuário
    const churchId = req.church!.churchId;


    // Buscar o link existente
    const { data: existingLink, error: fetchError } = await supabase
      .from('public_integration_links')
      .select('*')
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (fetchError || !existingLink) {
      return res.status(404).json({
        error: 'Link não encontrado',
        details: 'O link de integração solicitado não foi encontrado'
      });
    }

    // Desativar o link (soft delete)
    const { data: updatedLink, error: updateError } = await supabase
      .from('public_integration_links')
      .update({ is_active: false })
      .eq('id', id)
      .eq('church_id', churchId)
      .select()
      .single();

    if (updateError) {
      logError('Erro ao desativar link:', updateError);
      return res.status(400).json({
        error: 'Erro ao desativar link de integração',
        details: updateError.message
      });
    }

    await logAudit(req, {
      entity: 'public_integration_link',
      entityId: existingLink.id,
      action: 'deactivate',
      changesBefore: existingLink,
      changesAfter: updatedLink
    });

    res.json({
      message: 'Link de integração desativado com sucesso'
    });

  } catch (error) {
    logError('Erro ao desativar link de integração:', error);
    res.status(500).json({
      error: 'Erro ao desativar link',
      details: error instanceof Error ? error.message : 'Não foi possível desativar o link. Tente novamente.'
    });
  }
};

/**
 * Remove permanentemente um link de integração
 * 
 * @param req - Request com link ID nos params
 * @param res - Response com mensagem de sucesso
 * @returns JSON com mensagem de confirmação ou erro
 */
export const deleteIntegrationLink = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Não autorizado',
        details: 'Usuário não está autenticado'
      });
    }

    const { id } = req.params;

    // Buscar a igreja do usuário
    const churchId = req.church!.churchId;


    // Buscar o link existente
    const { data: existingLink, error: fetchError } = await supabase
      .from('public_integration_links')
      .select('*')
      .eq('id', id)
      .eq('church_id', churchId)
      .single();

    if (fetchError || !existingLink) {
      return res.status(404).json({
        error: 'Link não encontrado',
        details: 'O link de integração solicitado não foi encontrado'
      });
    }

    // Remover permanentemente o link
    const { error: deleteError } = await supabase
      .from('public_integration_links')
      .delete()
      .eq('id', id)
      .eq('church_id', churchId);

    if (deleteError) {
      logError('Erro ao excluir link:', deleteError);
      return res.status(400).json({
        error: 'Erro ao excluir link de integração',
        details: deleteError.message
      });
    }

    await logAudit(req, {
      entity: 'public_integration_link',
      entityId: existingLink.id,
      action: 'delete',
      changesBefore: existingLink,
      changesAfter: null
    });

    res.json({
      message: 'Link de integração excluído permanentemente com sucesso'
    });

  } catch (error) {
    logError('Erro ao excluir link de integração:', error);
    res.status(500).json({
      error: 'Erro ao excluir link',
      details: error instanceof Error ? error.message : 'Não foi possível excluir o link. Tente novamente.'
    });
  }
};

