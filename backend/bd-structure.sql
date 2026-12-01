-- Flock — snapshot parcial de referência (módulos Ensino e Eventos)
-- Fonte de verdade: schema live no Supabase (projeto flock-app-01).
-- Este arquivo NÃO é o dump completo do banco; espelha apenas teaching_* e events_* (events, event_organizers,
-- event_registrations, event_public_links).
-- Atualizado: 2026-11-02 (DEV-102 Eventos; Ensino: DEV-130)

-- ---------------------------------------------------------------------------
-- teaching_programs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  congregation_id uuid REFERENCES public.congregations(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_programs_name_len CHECK (
    (char_length(TRIM(BOTH FROM name)) >= 2) AND (char_length(name) <= 100)
  )
);

CREATE INDEX IF NOT EXISTS teaching_programs_church_id_idx
  ON public.teaching_programs (church_id);
CREATE INDEX IF NOT EXISTS teaching_programs_church_name_idx
  ON public.teaching_programs (church_id, name);

-- ---------------------------------------------------------------------------
-- teaching_classes (Turma)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.teaching_programs(id) ON DELETE CASCADE,
  congregation_id uuid NOT NULL REFERENCES public.congregations(id) ON DELETE RESTRICT,
  name text NOT NULL,
  location text,
  schedule text,
  status text NOT NULL DEFAULT 'draft',
  responsible_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  start_date date NOT NULL,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_classes_name_len CHECK (
    (char_length(TRIM(BOTH FROM name)) >= 2) AND (char_length(name) <= 100)
  ),
  CONSTRAINT teaching_classes_status_check CHECK (
    status = ANY (ARRAY['draft'::text, 'open'::text, 'in_progress'::text, 'closed'::text, 'archived'::text])
  ),
  CONSTRAINT teaching_classes_end_date_check CHECK (
    (end_date IS NULL) OR (end_date >= start_date)
  )
);

CREATE INDEX IF NOT EXISTS teaching_classes_church_id_idx
  ON public.teaching_classes (church_id);
CREATE INDEX IF NOT EXISTS teaching_classes_program_id_idx
  ON public.teaching_classes (program_id);
CREATE INDEX IF NOT EXISTS teaching_classes_congregation_id_idx
  ON public.teaching_classes (congregation_id);
CREATE INDEX IF NOT EXISTS teaching_classes_status_idx
  ON public.teaching_classes (church_id, status);
CREATE INDEX IF NOT EXISTS idx_teaching_classes_church_start_date
  ON public.teaching_classes (church_id, start_date);

-- ---------------------------------------------------------------------------
-- teaching_class_teachers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_class_teachers (
  class_id uuid NOT NULL REFERENCES public.teaching_classes(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (class_id, member_id)
);

CREATE INDEX IF NOT EXISTS teaching_class_teachers_member_id_idx
  ON public.teaching_class_teachers (member_id);

-- ---------------------------------------------------------------------------
-- teaching_enrollments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.teaching_classes(id) ON DELETE CASCADE,
  kind text NOT NULL,
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  full_name text,
  whatsapp text,
  birth_date date,
  email text,
  match_meta jsonb,
  attendance_eligible_from date,
  removed_at timestamptz,
  removed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  display_name_snapshot text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_enrollments_kind_check CHECK (
    kind = ANY (ARRAY['member'::text, 'guest'::text, 'possible_member'::text])
  ),
  CONSTRAINT teaching_enrollments_member_kind_check CHECK (
    ((kind = 'member'::text) AND (member_id IS NOT NULL))
    OR (
      (kind = ANY (ARRAY['guest'::text, 'possible_member'::text]))
      AND (full_name IS NOT NULL)
      AND (whatsapp IS NOT NULL)
      AND (birth_date IS NOT NULL)
    )
  ),
  CONSTRAINT teaching_enrollments_attendance_lifecycle_check CHECK (
    (
      (kind = 'possible_member'::text)
      AND (attendance_eligible_from IS NULL)
      AND (removed_at IS NULL)
    )
    OR (
      (kind = ANY (ARRAY['member'::text, 'guest'::text]))
      AND (attendance_eligible_from IS NOT NULL)
    )
  )
);

CREATE INDEX IF NOT EXISTS teaching_enrollments_class_id_idx
  ON public.teaching_enrollments (class_id);
CREATE INDEX IF NOT EXISTS teaching_enrollments_church_kind_idx
  ON public.teaching_enrollments (church_id, kind);
CREATE UNIQUE INDEX IF NOT EXISTS teaching_enrollments_class_member_active_uidx
  ON public.teaching_enrollments (class_id, member_id)
  WHERE ((member_id IS NOT NULL) AND (removed_at IS NULL));
CREATE INDEX IF NOT EXISTS idx_teaching_enrollments_class_lifecycle
  ON public.teaching_enrollments (
    church_id,
    class_id,
    removed_at,
    attendance_eligible_from
  );

-- ---------------------------------------------------------------------------
-- teaching_lesson_series
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_lesson_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.teaching_classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  start_time time NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  recurrence_type text NOT NULL,
  weekdays smallint[],
  day_of_month smallint,
  interval_days smallint,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_lesson_series_title_len CHECK (
    char_length(BTRIM(title)) BETWEEN 2 AND 150
  ),
  CONSTRAINT teaching_lesson_series_period_check CHECK (ends_on >= starts_on),
  CONSTRAINT teaching_lesson_series_rule_check CHECK (
    (
      recurrence_type = 'weekly'
      AND cardinality(weekdays) BETWEEN 1 AND 7
      AND weekdays <@ ARRAY[0,1,2,3,4,5,6]::smallint[]
      AND day_of_month IS NULL
      AND interval_days IS NULL
    )
    OR (
      recurrence_type = 'monthly'
      AND weekdays IS NULL
      AND day_of_month BETWEEN 1 AND 31
      AND interval_days IS NULL
    )
    OR (
      recurrence_type = 'interval_days'
      AND weekdays IS NULL
      AND day_of_month IS NULL
      AND interval_days BETWEEN 1 AND 366
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_teaching_lesson_series_church_class
  ON public.teaching_lesson_series (church_id, class_id);

-- ---------------------------------------------------------------------------
-- teaching_lessons
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.teaching_classes(id) ON DELETE CASCADE,
  series_id uuid REFERENCES public.teaching_lesson_series(id) ON DELETE SET NULL,
  lesson_date date NOT NULL,
  start_time time NOT NULL,
  title text NOT NULL,
  description text,
  occurrence_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_lessons_title_len CHECK (
    char_length(BTRIM(title)) BETWEEN 2 AND 150
  ),
  CONSTRAINT teaching_lessons_occurrence_key_check CHECK (
    (series_id IS NULL AND occurrence_key IS NULL)
    OR (series_id IS NOT NULL AND occurrence_key IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS teaching_lessons_series_occurrence_uidx
  ON public.teaching_lessons (series_id, occurrence_key)
  WHERE series_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS teaching_lessons_class_schedule_uidx
  ON public.teaching_lessons (class_id, lesson_date, start_time);
CREATE INDEX IF NOT EXISTS idx_teaching_lessons_church_class_date
  ON public.teaching_lessons (church_id, class_id, lesson_date, start_time, id);

-- ---------------------------------------------------------------------------
-- teaching_lesson_attendance
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_lesson_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.teaching_lessons(id) ON DELETE CASCADE,
  enrollment_id uuid NOT NULL REFERENCES public.teaching_enrollments(id) ON DELETE RESTRICT,
  status text NOT NULL,
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_lesson_attendance_status_check CHECK (
    status IN ('present', 'absent')
  ),
  CONSTRAINT teaching_lesson_attendance_lesson_enrollment_key UNIQUE (
    lesson_id,
    enrollment_id
  )
);

CREATE INDEX IF NOT EXISTS idx_teaching_lesson_attendance_church_lesson
  ON public.teaching_lesson_attendance (church_id, lesson_id, status);
CREATE INDEX IF NOT EXISTS idx_teaching_lesson_attendance_enrollment
  ON public.teaching_lesson_attendance (enrollment_id);

-- ---------------------------------------------------------------------------
-- teaching_public_links
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_public_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.teaching_classes(id) ON DELETE CASCADE,
  token text NOT NULL,
  expires_at timestamptz NOT NULL,
  max_uses integer,
  current_uses integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_public_links_token_key UNIQUE (token),
  CONSTRAINT teaching_public_links_max_uses_check CHECK (
    (max_uses IS NULL) OR (max_uses > 0)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS teaching_public_links_class_uidx
  ON public.teaching_public_links (class_id);
CREATE INDEX IF NOT EXISTS teaching_public_links_church_id_idx
  ON public.teaching_public_links (church_id);
CREATE INDEX IF NOT EXISTS teaching_public_links_token_idx
  ON public.teaching_public_links (token);

-- ---------------------------------------------------------------------------
-- teaching_materials (DEV-112)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teaching_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.teaching_classes(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  url text,
  content text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teaching_materials_type_check CHECK (
    type = ANY (ARRAY['link'::text, 'note'::text])
  ),
  CONSTRAINT teaching_materials_title_len CHECK (
    (char_length(TRIM(BOTH FROM title)) >= 2) AND (char_length(title) <= 120)
  ),
  CONSTRAINT teaching_materials_type_fields_check CHECK (
    (
      (type = 'link'::text)
      AND (url IS NOT NULL)
      AND (char_length(TRIM(BOTH FROM url)) > 0)
      AND (content IS NULL)
    )
    OR (
      (type = 'note'::text)
      AND (content IS NOT NULL)
      AND (char_length(TRIM(BOTH FROM content)) > 0)
      AND (url IS NULL)
    )
  ),
  CONSTRAINT teaching_materials_url_len CHECK (
    (url IS NULL) OR (char_length(url) <= 2048)
  ),
  CONSTRAINT teaching_materials_content_len CHECK (
    (content IS NULL) OR (char_length(content) <= 5000)
  )
);

CREATE INDEX IF NOT EXISTS teaching_materials_church_id_idx
  ON public.teaching_materials (church_id);
CREATE INDEX IF NOT EXISTS teaching_materials_class_updated_idx
  ON public.teaching_materials (class_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS teaching_materials_class_type_idx
  ON public.teaching_materials (class_id, type);

-- ---------------------------------------------------------------------------
-- RLS (DEV-130) — mesmo padrão da DEV-111
-- anon/authenticated sem acesso; service_role only; sem policy permissiva.
-- teaching_lesson_series, teaching_lessons e teaching_lesson_attendance
-- já receberam este bloco na migration 20260914130000.
-- ---------------------------------------------------------------------------
ALTER TABLE public.teaching_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teaching_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teaching_class_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teaching_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teaching_public_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teaching_materials ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.teaching_programs FROM anon, authenticated;
REVOKE ALL ON public.teaching_classes FROM anon, authenticated;
REVOKE ALL ON public.teaching_class_teachers FROM anon, authenticated;
REVOKE ALL ON public.teaching_enrollments FROM anon, authenticated;
REVOKE ALL ON public.teaching_public_links FROM anon, authenticated;
REVOKE ALL ON public.teaching_materials FROM anon, authenticated;

GRANT ALL ON public.teaching_programs TO service_role;
GRANT ALL ON public.teaching_classes TO service_role;
GRANT ALL ON public.teaching_class_teachers TO service_role;
GRANT ALL ON public.teaching_enrollments TO service_role;
GRANT ALL ON public.teaching_public_links TO service_role;
GRANT ALL ON public.teaching_materials TO service_role;

-- ===========================================================================
-- DEV-102: módulo Eventos (migration 20261102210000_dev_102_events_module.sql)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- events
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  location text,
  congregation_id uuid REFERENCES public.congregations(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft',
  capacity integer,
  responsible_id uuid NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  group_id uuid REFERENCES public.groups(id) ON DELETE SET NULL,
  custom_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_name_len CHECK (
    (char_length(TRIM(BOTH FROM name)) >= 2) AND (char_length(name) <= 100)
  ),
  CONSTRAINT events_status_check CHECK (
    status = ANY (ARRAY['draft'::text, 'open'::text, 'in_progress'::text, 'closed'::text, 'archived'::text])
  ),
  CONSTRAINT events_ends_at_check CHECK (
    (ends_at IS NULL) OR (ends_at >= starts_at)
  ),
  CONSTRAINT events_capacity_check CHECK (
    (capacity IS NULL) OR (capacity > 0)
  )
);

CREATE INDEX IF NOT EXISTS events_church_id_idx
  ON public.events (church_id);
CREATE INDEX IF NOT EXISTS events_church_starts_at_idx
  ON public.events (church_id, starts_at);
CREATE INDEX IF NOT EXISTS events_church_congregation_id_idx
  ON public.events (church_id, congregation_id);
CREATE INDEX IF NOT EXISTS events_church_status_idx
  ON public.events (church_id, status);
CREATE INDEX IF NOT EXISTS events_group_id_idx
  ON public.events (group_id);

-- ---------------------------------------------------------------------------
-- event_organizers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_organizers (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, member_id)
);

CREATE INDEX IF NOT EXISTS event_organizers_member_id_idx
  ON public.event_organizers (member_id);

-- ---------------------------------------------------------------------------
-- event_registrations
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  kind text NOT NULL,
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  full_name text,
  whatsapp text,
  birth_date date,
  email text,
  match_meta jsonb,
  custom_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT event_registrations_kind_check CHECK (
    kind = ANY (ARRAY['member'::text, 'guest'::text, 'possible_member'::text])
  ),
  CONSTRAINT event_registrations_member_kind_check CHECK (
    ((kind = 'member'::text) AND (member_id IS NOT NULL))
    OR (
      (kind = ANY (ARRAY['guest'::text, 'possible_member'::text]))
      AND (full_name IS NOT NULL)
      AND (whatsapp IS NOT NULL)
      AND (birth_date IS NOT NULL)
    )
  )
);

CREATE INDEX IF NOT EXISTS event_registrations_event_id_idx
  ON public.event_registrations (event_id);
CREATE INDEX IF NOT EXISTS event_registrations_church_kind_idx
  ON public.event_registrations (church_id, kind);
CREATE UNIQUE INDEX IF NOT EXISTS event_registrations_event_member_uidx
  ON public.event_registrations (event_id, member_id)
  WHERE (member_id IS NOT NULL);

-- ---------------------------------------------------------------------------
-- event_public_links
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_public_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  token text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  max_uses integer,
  current_uses integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT event_public_links_token_unique UNIQUE (token),
  CONSTRAINT event_public_links_max_uses_check CHECK (
    (max_uses IS NULL) OR (max_uses > 0)
  ),
  CONSTRAINT event_public_links_current_uses_check CHECK (current_uses >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS event_public_links_event_id_uidx
  ON public.event_public_links (event_id);
CREATE INDEX IF NOT EXISTS event_public_links_church_id_idx
  ON public.event_public_links (church_id);

-- ---------------------------------------------------------------------------
-- RLS + grants (service_role only)
-- ---------------------------------------------------------------------------
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_organizers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_public_links ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.events FROM anon, authenticated;
REVOKE ALL ON public.event_organizers FROM anon, authenticated;
REVOKE ALL ON public.event_registrations FROM anon, authenticated;
REVOKE ALL ON public.event_public_links FROM anon, authenticated;

GRANT ALL ON public.events TO service_role;
GRANT ALL ON public.event_organizers TO service_role;
GRANT ALL ON public.event_registrations TO service_role;
GRANT ALL ON public.event_public_links TO service_role;
