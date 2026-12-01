-- DEV-214: congregação no link público de Integração (espelho registration links)

ALTER TABLE public.public_integration_links
  ADD COLUMN IF NOT EXISTS default_congregation_id uuid;

-- Backfill: congregação principal da igreja
UPDATE public.public_integration_links pil
SET default_congregation_id = c.id
FROM public.congregations c
WHERE c.church_id = pil.church_id
  AND c.is_primary = true
  AND pil.default_congregation_id IS NULL;

-- Fallback: primeira congregação por nome quando não há principal
UPDATE public.public_integration_links pil
SET default_congregation_id = sub.id
FROM (
  SELECT DISTINCT ON (church_id) id, church_id
  FROM public.congregations
  ORDER BY church_id, name
) sub
WHERE sub.church_id = pil.church_id
  AND pil.default_congregation_id IS NULL;

ALTER TABLE public.public_integration_links
  DROP CONSTRAINT IF EXISTS public_integration_links_default_congregation_id_fkey;

ALTER TABLE public.public_integration_links
  ADD CONSTRAINT public_integration_links_default_congregation_id_fkey
  FOREIGN KEY (default_congregation_id)
  REFERENCES public.congregations(id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_public_integration_links_default_congregation_id
  ON public.public_integration_links (default_congregation_id);
