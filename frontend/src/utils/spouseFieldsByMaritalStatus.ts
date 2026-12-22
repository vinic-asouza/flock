/** Estados civis que permitem dados de cônjuge (DEV-236 item 9). */
export function isSpouseAllowedMaritalStatus(status: unknown): boolean {
  return status === 'Casado' || status === 'União Estável';
}

type SpousePayloadFields = {
  marital_status?: string | null;
  spouse?: string | null;
  spouse_is_member?: boolean | null;
  wedding_date?: string | null;
};

/**
 * Limpa cônjuge no payload do front quando o estado civil não for Casado/UE.
 * Espelha a regra de servidor (shouldUnregister: false deixa valores fantasmas).
 */
export function applySpouseFieldsByMaritalStatus<T extends SpousePayloadFields>(
  payload: T
): T {
  if (!isSpouseAllowedMaritalStatus(payload.marital_status)) {
    return {
      ...payload,
      spouse: null,
      spouse_is_member: null,
      wedding_date: null,
    };
  }
  return payload;
}
