-- DEV-231: permite entity = church_user em audit_logs.
-- A check constraint audit_logs_entity_check existe no banco (db20_audit_logs_constraints
-- e evoluções posteriores), mas não está versionada nas migrations do repo.
-- Esta migration é idempotente: DROP IF EXISTS + ADD com a lista completa atual + church_user.
-- NÃO aplicar automaticamente em produção — aplicar manualmente no Supabase (staging/prod).

ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_entity_check;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_entity_check
  CHECK (
    entity = ANY (
      ARRAY[
        'member'::text,
        'role'::text,
        'congregation'::text,
        'integration_member'::text,
        'public_registration_link'::text,
        'public_integration_link'::text,
        'group'::text,
        'member_group'::text,
        'calendar_item'::text,
        'account'::text,
        'church'::text,
        'teaching_program'::text,
        'teaching_class'::text,
        'teaching_class_teachers'::text,
        'teaching_enrollment'::text,
        'teaching_public_link'::text,
        'teaching_lesson'::text,
        'teaching_lesson_series'::text,
        'teaching_lesson_attendance'::text,
        'teaching_material'::text,
        'event'::text,
        'event_organizers'::text,
        'event_registration'::text,
        'event_public_link'::text,
        'church_user'::text
      ]
    )
  );
