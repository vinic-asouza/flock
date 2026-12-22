/** Estados civis que permitem dados de cônjuge (DEV-236 item 9). */
export const SPOUSE_ALLOWED_MARITAL_STATUSES = ['Casado', 'União Estável'] as const;

export type SpouseAllowedMaritalStatus = (typeof SPOUSE_ALLOWED_MARITAL_STATUSES)[number];

export function isSpouseAllowedMaritalStatus(status: unknown): status is SpouseAllowedMaritalStatus {
  return status === 'Casado' || status === 'União Estável';
}

/**
 * Se o estado civil não for Casado/União Estável, zera campos de cônjuge.
 * Só age quando `marital_status` vem no payload (não limpa em patch parcial sem o campo).
 */
export function applySpouseFieldsByMaritalStatus<T extends Record<string, unknown>>(payload: T): T {
  if (!Object.prototype.hasOwnProperty.call(payload, 'marital_status')) {
    return payload;
  }
  if (isSpouseAllowedMaritalStatus(payload.marital_status)) {
    return { ...payload };
  }
  return {
    ...payload,
    spouse: null,
    spouse_is_member: null,
    wedding_date: null,
  };
}
