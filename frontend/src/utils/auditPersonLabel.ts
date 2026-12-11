const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const AUDIT_REMOVED_USER_LABEL = '(usuário removido)';

/** Resolve ID de responsável/mentor para nome; nunca devolve UUID cru. */
export function resolveAuditPersonLabel(
  id: string,
  namesById: Record<string, string>
): string {
  const name = namesById[id];
  if (name) return name;
  if (UUID_RE.test(id)) return AUDIT_REMOVED_USER_LABEL;
  return AUDIT_REMOVED_USER_LABEL;
}
