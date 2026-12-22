import {
  omitMemberControlFields,
  resolveConsentForCreate,
} from './memberIdentity';
import { situationWriteFields } from './memberSituation';

/**
 * Prepara o payload de insert em `members` a partir do body do formulário de conversão.
 * Remove campos de controle do MemberForm e mapeia consentimento para colunas reais.
 */
export function prepareConvertMemberInsertPayload(
  formPayload: Record<string, unknown>,
  churchId: string,
  now: Date = new Date()
): {
  acknowledgeDuplicates: boolean;
  insertPayload: Record<string, unknown>;
} {
  const acknowledgeDuplicates = Boolean(formPayload.acknowledgeDuplicates);
  const communicationConsent = Boolean(formPayload.communication_consent);

  const insertPayload: Record<string, unknown> = {
    ...omitMemberControlFields(formPayload),
    ...resolveConsentForCreate(communicationConsent, 'internal', now),
    minor_without_own_contact: Boolean(formPayload.minor_without_own_contact),
    duplicate_review_pending: false,
    church_id: churchId,
    ...situationWriteFields('ativo', now.toISOString()),
    children:
      formPayload.children && Array.isArray(formPayload.children)
        ? formPayload.children
        : [],
  };

  return { acknowledgeDuplicates, insertPayload };
}
