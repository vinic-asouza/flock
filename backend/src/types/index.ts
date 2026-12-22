import { Request } from 'express';
import { User } from '@supabase/supabase-js';

export interface Church {
  id: string;
  user_id: string;
  name: string;
  denomination: string;
  address: string;
  city: string;
  state: string;
  cnpj: string;
  email_church?: string;
  phone_church?: string;
  stripe_customer_id?: string;
  stripe_subscription_id?: string;
  subscription_status?: string;
  plan_type?: '100' | '200' | '500' | '800';
  subscription_start_date?: Date;
  subscription_end_date?: Date;
  subscription_updated_at?: Date;
  created_at: Date;
}

export interface Congregation {
  id: string;
  church_id: string;
  name: string;
  abbreviation?: string | null;
  address: string;
  city: string;
  state: string;
  leader?: string;
  phone?: string;
  is_primary: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Child {
  name: string;
  birth?: string;
  dependent?: boolean;
}

export interface Member {
  id: string;
  church_id: string;
  name: string;
  birth: Date;
  gender: 'Masculino' | 'Feminino';
  marital_status: 'Solteiro' | 'Casado' | 'Divorciado' | 'Viúvo' | 'Outro' | 'União Estável';
  nationality?: string; // depreciado — mantido para leitura de dados legados
  hometown?: string;
  document?: string; // depreciado — mantido para leitura de dados legados
  spouse?: string;
  wedding_date?: Date;
  spouse_is_member?: boolean;
  father_name?: string;
  father_is_member?: 'sim' | 'nao' | 'falecido';
  mother_name?: string;
  mother_is_member?: 'sim' | 'nao' | 'falecido';
  address?: string;
  address_number?: string;
  complement?: string;
  cep?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  minor_without_own_contact?: boolean;
  communication_consent_at?: string | null;
  communication_consent_source?: 'internal' | 'public' | 'import' | null;
  duplicate_review_pending?: boolean;
  baptism_date?: Date;
  occupation?: string;
  admission?: string;
  admission_date?: Date;
  congregation_id?: string;
  children?: Child[];
  /** Derivado de `situation`: true somente quando situation === 'ativo' (BR-MEM-012). */
  active: boolean;
  /** Situação do membro no rol (DEV-179). */
  situation: 'ativo' | 'inativo' | 'transferido' | 'desligado' | 'falecido';
  situation_changed_at?: Date | string;
  created_at: Date;
  updated_at: Date;
}

export type IntegrationBaptismType =
  | 'catolica'
  | 'adulto_nesta_igreja'
  | 'adulto_outra_igreja'
  | 'crianca_nesta_igreja'
  | 'crianca_outra_igreja'
  | 'novo_convertido'
  | 'sem_religiao';

export type IntegrationSundayAttendance =
  | 'todos_os_domingos'
  | 'regularmente'
  | 'as_vezes'
  | 'nao';

export interface IntegrationMember {
  id: string;
  church_id: string;
  name: string;
  birth?: Date;
  gender?: 'masculino' | 'feminino';
  marital_status?: 'solteiro' | 'casado' | 'divorciado' | 'viuvo' | 'outro';
  phone?: string;
  whatsapp?: string;
  expected_admission_type?: 'batismo' | 'transferencia' | 'profissao de fe' | 'outro';
  expected_congregation_id?: string | null;
  mentor_id?: string | null;
  notes?: string | null;
  // Questionário eclesiástico (BR-INT-016)
  years_evangelical?: string | null;
  evangelical_family?: boolean | null;
  is_baptized?: boolean | null;
  baptism_type?: IntegrationBaptismType | null;
  baptism_other_church_name?: string | null;
  previous_religion?: string | null;
  previous_church_active?: boolean | null;
  reason_joining?: string | null;
  time_attending?: string | null;
  sunday_attendance?: IntegrationSundayAttendance | null;
  weekly_activities?: boolean | null;
  weekly_activities_which?: string | null;
  status: 'em_progresso' | 'integrado' | 'descartado';
  created_at: Date;
  updated_at: Date;
}

/** Papel do usuário na igreja (church_users.role) */
export type ChurchUserRole = 'owner' | 'admin' | 'editor' | 'reader';

/** Status do vínculo na igreja */
export type ChurchUserStatus = 'active' | 'invited' | 'disabled';

/** Contexto de igreja + papel para o usuário autenticado */
export interface ChurchContext {
  churchId: string;
  role: ChurchUserRole;
  /** true = acesso dinâmico a todas as congregações (admin/owner ou flag) */
  accessAllCongregations: boolean;
  /** IDs permitidos quando accessAllCongregations=false; vazio quando all */
  congregationIds: string[];
}

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
  /** Preenchido pelo auth middleware quando o usuário pertence a uma igreja */
  church?: ChurchContext;
}

export interface ChurchRegistrationData {
  email: string;
  password: string;
  phone?: string;
  name: string;
  denomination: string;
  address: string;
  city: string;
  state: string;
  cnpj: string;
  email_church?: string;
  phone_church?: string;
  link_token?: string;
  /** session_id do Stripe Checkout (fluxo landing pós-pagamento) */
  checkout_session_id?: string;
}

export interface PublicRegistrationLink {
  id: string;
  church_id: string;
  token: string;
  expires_at: Date;
  max_uses?: number | null;
  current_uses: number;
  is_active: boolean;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
  default_congregation_id?: string | null;
  notes?: string | null;
}

export interface CreateRegistrationLinkData {
  expires_at: string; // ISO date string
  max_uses?: number | null;
  default_congregation_id: string;
  notes?: string | null;
}

export interface PublicRegistrationRequest extends Request {
  registrationLink?: PublicRegistrationLink;
  churchId?: string;
}

export interface PublicIntegrationLink {
  id: string;
  church_id: string;
  token: string;
  expires_at: Date;
  max_uses?: number | null;
  current_uses: number;
  is_active: boolean;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
  default_congregation_id?: string | null;
  notes?: string | null;
}

export interface CreateIntegrationLinkData {
  expires_at: string; // ISO date string
  max_uses?: number | null;
  default_congregation_id: string;
  notes?: string | null;
}

export interface PublicIntegrationRequest extends Request {
  integrationLink?: PublicIntegrationLink;
  churchId?: string;
}

export interface Group {
  id: string;
  church_id: string;
  congregation_id?: string | null;
  name: string;
  description?: string | null;
  responsible_id?: string | null;
  status: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface MemberGroup {
  id: string;
  member_id: string;
  group_id: string;
  created_at: Date;
}

// Tipos para Calendário
export type CalendarItemType = 'Programação' | 'Evento' | 'Encontro' | 'Reunião';
export type CalendarStatus = 'active' | 'cancelled' | 'postponed';
export type RecurrencePattern = 'weekly' | 'monthly';

export interface CalendarItem {
  id: string;
  church_id: string;
  title: string;
  type: CalendarItemType;
  description?: string | null;
  start_date: Date;
  end_date?: Date | null;
  is_recurring: boolean;
  recurrence_pattern?: RecurrencePattern | null;
  recurrence_end_date?: Date | null;
  recurrence_time?: string | null; // Formato TIME (HH:mm:ss)
  recurrence_duration_minutes?: number | null;
  recurrence_day_of_week?: number | null; // 0 = Domingo, 6 = Sábado
  recurrence_day_of_month?: number | null; // 1-31
  recurrence_week_of_month?: number | null; // -1 = último, 1-4 = primeira a quarta semana
  location?: string | null;
  congregation_id?: string | null;
  status: CalendarStatus;
  group_id?: string | null;
  responsible_member_id?: string | null;
  created_at: Date;
  updated_at: Date;
  created_by?: string | null;
  // Relacionamentos (via joins)
  congregation?: {
    id: string;
    name: string;
  } | null;
  group?: {
    id: string;
    name: string;
    type: string;
  } | null;
  responsible_member?: {
    id: string;
    name: string;
  } | null;
  // Participantes
  participants?: CalendarParticipant[];
}

export interface CalendarParticipant {
  id: string;
  calendar_item_id: string;
  member_id?: string | null;
  guest_name?: string | null;
  guest_email?: string | null;
  guest_phone?: string | null;
  guest_whatsapp?: string | null;
  created_at: Date;
  updated_at: Date;
  // Relacionamento (via join)
  member?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    whatsapp?: string;
  } | null;
}

export interface CreateParticipantData {
  member_id?: string;
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  guest_whatsapp?: string;
}

// Tipos para Ensino (Teaching)
export type TeachingClassStatus =
  | 'draft'
  | 'open'
  | 'in_progress'
  | 'closed'
  | 'archived';

export type TeachingEnrollmentKind = 'member' | 'guest' | 'possible_member';

export interface TeachingProgram {
  id: string;
  church_id: string;
  name: string;
  description?: string | null;
  congregation_id?: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface TeachingClass {
  id: string;
  church_id: string;
  program_id: string;
  congregation_id: string;
  name: string;
  location?: string | null;
  schedule?: string | null;
  start_date: string;
  end_date?: string | null;
  status: TeachingClassStatus;
  responsible_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface TeachingClassTeacher {
  class_id: string;
  member_id: string;
  created_at: Date;
}

export interface TeachingEnrollmentMatchSignals {
  N: boolean;
  W: boolean;
  D: boolean;
}

export interface TeachingEnrollmentMatchMeta {
  signals?: TeachingEnrollmentMatchSignals;
  candidates?: Array<{
    id: string;
    signals: TeachingEnrollmentMatchSignals;
  }>;
}

export interface TeachingEnrollment {
  id: string;
  church_id: string;
  class_id: string;
  kind: TeachingEnrollmentKind;
  member_id?: string | null;
  full_name?: string | null;
  whatsapp?: string | null;
  birth_date?: string | null;
  email?: string | null;
  match_meta?: TeachingEnrollmentMatchMeta | null;
  attendance_eligible_from?: string | null;
  removed_at?: Date | string | null;
  removed_by?: string | null;
  display_name_snapshot: string;
  created_at: Date;
  updated_at: Date;
}

export type TeachingRecurrenceType = 'weekly' | 'monthly' | 'interval_days';
export type TeachingLessonAttendanceStatus = 'present' | 'absent';

export interface TeachingLessonSeries {
  id: string;
  church_id: string;
  class_id: string;
  title: string;
  description?: string | null;
  start_time: string;
  starts_on: string;
  ends_on: string;
  recurrence_type: TeachingRecurrenceType;
  weekdays?: number[] | null;
  day_of_month?: number | null;
  interval_days?: number | null;
  created_by?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface TeachingLesson {
  id: string;
  church_id: string;
  class_id: string;
  series_id?: string | null;
  lesson_date: string;
  start_time: string;
  title: string;
  description?: string | null;
  occurrence_key?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface TeachingLessonAttendance {
  id: string;
  church_id: string;
  lesson_id: string;
  enrollment_id: string;
  status: TeachingLessonAttendanceStatus;
  recorded_by?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface TeachingPublicLink {
  id: string;
  church_id: string;
  class_id: string;
  token: string;
  expires_at: Date | string;
  max_uses?: number | null;
  current_uses: number;
  is_active: boolean;
  created_by?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface PublicTeachingRequest extends Request {
  teachingLink?: TeachingPublicLink;
  churchId?: string;
  churchName?: string;
}

export type EventStatus = 'draft' | 'open' | 'in_progress' | 'closed' | 'archived';
export type EventRegistrationKind = 'member' | 'guest' | 'possible_member';

export interface Event {
  id: string;
  church_id: string;
  name: string;
  description?: string | null;
  starts_at: Date | string;
  ends_at?: Date | string | null;
  location?: string | null;
  congregation_id?: string | null;
  status: EventStatus;
  capacity?: number | null;
  responsible_id: string;
  group_id?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface EventPublicLink {
  id: string;
  church_id: string;
  event_id: string;
  token: string;
  is_active: boolean;
  expires_at: Date | string;
  max_uses?: number | null;
  current_uses: number;
  created_by?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface PublicEventRequest extends Request {
  eventLink?: EventPublicLink;
  churchId?: string;
  churchName?: string;
} 