/**
 * Normalização de nome de congregação para unicidade (BR-CON-002).
 * Equivalência: caixa + diacríticos (acento/cedilha) + espaços colapsados.
 * Alinhado ao padrão de membros (`normalizeMemberName`).
 */

export type CongregationNameRow = {
  id: string;
  name: string;
};

export function normalizeCongregationName(name: string | null | undefined): string {
  return (name ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Retorna a congregação existente cujo nome é equivalente ao candidato
 * (após normalização). Em update, passe `excludeId` para ignorar a própria.
 */
export function findCongregationNameConflict(
  candidateName: string,
  existing: CongregationNameRow[],
  excludeId?: string
): CongregationNameRow | undefined {
  const normalized = normalizeCongregationName(candidateName);
  if (!normalized) return undefined;

  return existing.find((row) => {
    if (excludeId && row.id === excludeId) return false;
    return normalizeCongregationName(row.name) === normalized;
  });
}

/**
 * Nomes do payload (batch) que colidem entre si sob a mesma normalização.
 * Retorna os valores originais das ocorrências posteriores à primeira.
 */
export function findDuplicateNormalizedNamesInList(names: string[]): string[] {
  const seen = new Map<string, number>();
  const duplicates: string[] = [];

  names.forEach((name, index) => {
    const key = normalizeCongregationName(name);
    if (!key) return;

    const firstIndex = seen.get(key);
    if (firstIndex === undefined) {
      seen.set(key, index);
      return;
    }

    if (!duplicates.includes(name)) {
      duplicates.push(name);
    }
  });

  return duplicates;
}
