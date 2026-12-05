/**
 * Nome amigável para saudação de e-mail.
 * Evita usar a parte local do e-mail (ex.: flocktester+owner-2026-12-02).
 * Preferencial: nome da igreja / nome explícito; fallback capitalizado "Usuário".
 */
export function resolveEmailGreetingName(
  preferred?: string | null,
  _email?: string | null
): string {
  const trimmed = preferred?.trim();
  if (trimmed) return trimmed;
  return 'Usuário';
}
