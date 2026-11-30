-- DEV-193: campos personalizados em Eventos (definição no evento + respostas na inscrição)

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS custom_fields jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.event_registrations
  ADD COLUMN IF NOT EXISTS custom_answers jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.events.custom_fields IS
  'Definição ordenada de campos opcionais da inscrição (máx. 10). Formato: [{id,label,type,options?,sort_order}]';

COMMENT ON COLUMN public.event_registrations.custom_answers IS
  'Respostas dos campos personalizados do evento. Mapa fieldId → valor (string|number|boolean|null).';
