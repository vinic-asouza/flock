const PERSON_ID_FIELDS = ['responsible_id', 'mentor_id'] as const;

type AuditChangeSide = Record<string, unknown> | null | undefined;

export type AuditLogLike = {
  changes_before?: AuditChangeSide;
  changes_after?: AuditChangeSide;
};

/** Mesma regra de `formatMemberName` — local para o util ser testável no node:test. */
function toMemberDisplayName(name: string | null | undefined): string {
  if (!name) return '';
  return name.toUpperCase().trim().replace(/\s+/g, ' ');
}

/** Coleta IDs de responsável/mentor presentes no histórico (antes/depois). */
export function collectAuditPersonIds(logs: AuditLogLike[]): string[] {
  const ids = new Set<string>();
  for (const log of logs) {
    for (const side of [log.changes_before, log.changes_after]) {
      if (!side) continue;
      for (const field of PERSON_ID_FIELDS) {
        const value = side[field];
        if (typeof value === 'string' && value.trim()) {
          ids.add(value.trim());
        }
      }
    }
  }
  return [...ids];
}

export type FetchMemberById = (
  id: string
) => Promise<{ id?: string; name?: string | null } | null | undefined>;

/**
 * Resolve nomes só para os IDs pedidos (via getMember).
 * IDs inexistentes/falhos ficam de fora — o rótulo amigável cobre o fallback.
 */
export async function fetchMemberNamesByIds(
  ids: string[],
  fetchMember: FetchMemberById
): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const map: Record<string, string> = {};

  await Promise.all(
    unique.map(async (id) => {
      try {
        const member = await fetchMember(id);
        const label = toMemberDisplayName(member?.name);
        if (label) {
          map[id] = label;
        }
      } catch {
        // Mantém ausente; UI usa "(usuário removido)"
      }
    })
  );

  return map;
}
