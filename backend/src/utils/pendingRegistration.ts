/**
 * DEV-281: fila de aprovação de cadastros enviados por link público.
 * Funções puras (sem I/O) para montar o payload pendente e mesclar a edição
 * feita por Admin/Editor na aprovação.
 */
import { collapseMemberName, omitMemberControlFields } from './memberIdentity';

/** Teto de cadastros aguardando aprovação por igreja (protege contra link vazado sem max_uses). */
export const PENDING_REGISTRATIONS_CAP = 200;

/** Campos que a aprovação nunca aceita vindos do cliente. */
const PROTECTED_APPROVAL_FIELDS = [
  'id',
  'church_id',
  'created_at',
  'updated_at',
  'duplicate_review_pending',
  'communication_consent_at',
  'communication_consent_source',
] as const;

export type PendingRegistrationPayload = Record<string, unknown> & {
  congregation_id: string;
  groups: string[];
  communication_consent: boolean;
};

/**
 * Monta o payload armazenado na solicitação pendente a partir do body público já
 * normalizado (datas/cônjuge). Mantém `groups` e `communication_consent` explícitos
 * (omitMemberControlFields os remove do restante).
 */
export function buildPendingPayload(
  normalizedBody: Record<string, unknown>,
  options: { congregationId: string; groups: unknown; communicationConsent: unknown }
): PendingRegistrationPayload {
  const base = omitMemberControlFields({ ...normalizedBody }) as Record<string, unknown>;
  if (typeof base.name === 'string') {
    base.name = collapseMemberName(base.name);
  }
  const groups = Array.isArray(options.groups)
    ? options.groups.filter((g): g is string => typeof g === 'string' && g.trim() !== '')
    : [];
  return {
    ...base,
    congregation_id: options.congregationId,
    groups,
    communication_consent: Boolean(options.communicationConsent),
  };
}

/**
 * Mescla a edição do aprovador sobre o payload original.
 * - Campos protegidos do override são ignorados.
 * - O consentimento de comunicação só vale se o visitante deu e o aprovador não revogou.
 */
export function mergeApprovalPayload(
  original: Record<string, unknown>,
  override: Record<string, unknown> | null | undefined
): PendingRegistrationPayload {
  const merged: Record<string, unknown> = { ...original };
  const safeOverride = { ...(override ?? {}) };
  for (const key of PROTECTED_APPROVAL_FIELDS) {
    delete safeOverride[key];
  }
  Object.assign(merged, safeOverride);

  const originalConsent = Boolean(original.communication_consent);
  const overrideConsent = (override ?? {}).communication_consent;
  merged.communication_consent = originalConsent && overrideConsent !== false;

  const groupsSource = Array.isArray(merged.groups) ? merged.groups : [];
  merged.groups = groupsSource.filter(
    (g): g is string => typeof g === 'string' && g.trim() !== ''
  );

  return merged as PendingRegistrationPayload;
}
