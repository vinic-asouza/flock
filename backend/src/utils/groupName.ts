/**
 * Normalização de nome de ministério para unicidade (BR-GRP-003) e busca.
 * Equivalência: caixa + diacríticos (acento/cedilha) + espaços colapsados.
 * Alinhado a congregações (`normalizeCongregationName`) e membros.
 */

export type GroupNameRow = {
  id: string;
  name: string;
};

/** Trim + colapsa espaços múltiplos (preserva capitalização) — uso ao salvar. */
export function collapseGroupName(name: string | null | undefined): string {
  return (name ?? '').trim().replace(/\s+/g, ' ');
}

export function normalizeGroupName(name: string | null | undefined): string {
  return collapseGroupName(name)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

/**
 * Retorna o ministério ativo existente cujo nome é equivalente ao candidato
 * (após normalização). Em update, passe `excludeId` para ignorar o próprio.
 */
export function findGroupNameConflict(
  candidateName: string,
  existing: GroupNameRow[],
  excludeId?: string
): GroupNameRow | undefined {
  const normalized = normalizeGroupName(candidateName);
  if (!normalized) return undefined;

  return existing.find((row) => {
    if (excludeId && row.id === excludeId) return false;
    return normalizeGroupName(row.name) === normalized;
  });
}

/** True se o texto de busca (já normalizado) casa com o nome do ministério. */
export function groupNameMatchesSearch(
  name: string | null | undefined,
  search: string | null | undefined
): boolean {
  const needle = normalizeGroupName(search);
  if (!needle) return true;
  return normalizeGroupName(name).includes(needle);
}
