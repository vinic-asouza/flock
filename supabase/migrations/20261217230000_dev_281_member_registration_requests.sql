-- DEV-281: fila de aprovação de cadastros enviados por link público de autocadastro.
-- Cadastros públicos deixam de criar `members` diretamente: entram aqui como pendentes
-- (sem consumir cota) e só viram membro quando Admin/Editor aprova.
-- Idempotente. NÃO aplicar automaticamente em produção — aplicar manualmente no Supabase
-- (staging/prod) ANTES do deploy do backend que usa esta tabela.
-- Rollback: DROP TABLE public.member_registration_requests;

CREATE TABLE IF NOT EXISTS public.member_registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL,
  link_id uuid NULL,
  link_name text NULL,
  congregation_id uuid NOT NULL,
  name text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.member_registration_requests
  DROP CONSTRAINT IF EXISTS member_registration_requests_link_id_fkey;
ALTER TABLE public.member_registration_requests
  ADD CONSTRAINT member_registration_requests_link_id_fkey
  FOREIGN KEY (link_id)
  REFERENCES public.public_registration_links(id)
  ON DELETE SET NULL;

ALTER TABLE public.member_registration_requests
  DROP CONSTRAINT IF EXISTS member_registration_requests_congregation_id_fkey;
ALTER TABLE public.member_registration_requests
  ADD CONSTRAINT member_registration_requests_congregation_id_fkey
  FOREIGN KEY (congregation_id)
  REFERENCES public.congregations(id)
  ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_member_registration_requests_church_created
  ON public.member_registration_requests (church_id, created_at);

-- RLS: padrão do projeto (acesso apenas via backend com service_role)
ALTER TABLE public.member_registration_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'member_registration_requests'
      AND policyname = 'deny_anon'
  ) THEN
    CREATE POLICY deny_anon ON public.member_registration_requests
      AS RESTRICTIVE
      FOR ALL
      TO anon
      USING (false)
      WITH CHECK (false);
  END IF;
END $$;
