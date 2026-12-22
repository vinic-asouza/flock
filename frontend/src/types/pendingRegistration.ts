/** Cadastro enviado por link público aguardando aprovação (DEV-281). */
export interface PendingRegistration {
  id: string;
  name: string;
  created_at: string;
  link_name: string | null;
  congregation_id: string;
  congregation: { id: string; name: string; abbreviation?: string | null } | null;
  /** Dados do formulário público (inclui groups/communication_consent). */
  payload: Record<string, unknown>;
  groups: Array<{ id: string; name: string; status: boolean; congregation_id?: string | null }>;
}
