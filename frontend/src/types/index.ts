// Tipos baseados na documentação do backend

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
  created_at: string;
  // Campos de assinatura Stripe
  stripe_customer_id?: string;
  stripe_subscription_id?: string;
  subscription_status?: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete' | 'incomplete_expired' | 'unpaid' | null;
  plan_type?: '100' | '200' | '500' | '800' | null;
  subscription_start_date?: string | null;
  subscription_end_date?: string | null;
  subscription_updated_at?: string | null;
}

export interface Session {
  access_token: string;
  token_type: string;
  expires_in: number;
  expires_at: number;
  refresh_token: string;
  user: {
    id: string;
    aud: string;
    role: string;
    email: string;
    email_confirmed_at: string;
    phone: string;
    confirmed_at: string;
    last_sign_in_at: string;
    app_metadata: {
      provider: string;
      providers: string[];
    };
    user_metadata: {
      email: string;
      email_verified: boolean;
      phone_verified: boolean;
      sub: string;
    };
    identities: Array<{
      identity_id: string;
      id: string;
      user_id: string;
      identity_data: {
        email: string;
        email_verified: boolean;
        phone_verified: boolean;
        sub: string;
      };
      provider: string;
      last_sign_in_at: string;
      created_at: string;
      updated_at: string;
      email: string;
    }>;
    created_at: string;
    updated_at: string;
    is_anonymous: boolean;
  };
}

export interface LoginResponse {
  message: string;
  church: Church;
  role?: ChurchUserRole;
  email?: string;
  memberships?: ChurchMembership[];
  activeChurchId?: string;
}

export interface RegisterData {
  email: string;
  password: string;
  name: string;
  denomination: string;
  address: string;
  city: string;
  state: string;
  cnpj: string;
  link_token?: string;
  checkout_session_id?: string;
}

export interface ChurchMembership {
  churchId: string;
  role: ChurchUserRole;
  churchName: string;
}

export interface RegisterResponse {
  message: string;
  church: Church;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface ForgotPasswordData {
  email: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export interface ResetPasswordData {
  newPassword: string;
  token: string;
}

/** Papel do usuário na igreja (compatível com backend) */
export type ChurchUserRole = 'owner' | 'admin' | 'editor' | 'reader';

/** Resposta do endpoint /refresh/check */
export interface CheckAuthResponse {
  authenticated: boolean;
  user?: { id: string; email: string };
  church?: Church;
  role?: ChurchUserRole;
  memberships?: ChurchMembership[];
  activeChurchId?: string | null;
  accessAllCongregations?: boolean;
  congregationIds?: string[];
  code?: 'CHURCH_SELECTION_REQUIRED';
  message?: string;
}

/** Item da listagem de usuários da igreja */
export interface ChurchUserListItem {
  id: string;
  user_id: string;
  role: ChurchUserRole;
  status: string;
  email: string | null;
  roleLabel: string;
  created_at: string;
  updated_at?: string;
  accessAllCongregations?: boolean;
  congregationIds?: string[];
  /** Owner via churches.user_id sem linha em church_users */
  isLegacyOwner?: boolean;
}

export interface AuthContextType {
  user: Church | null;
  session: Session | null;
  /** Papel do usuário na igreja (owner | admin | editor | reader) */
  currentRole: ChurchUserRole | null;
  /** false quando currentRole === 'reader'; true para editor/admin/owner; undefined se não autenticado */
  canEdit: boolean | undefined;
  /** true = acesso dinâmico a todas as congregações */
  accessAllCongregations: boolean;
  /** IDs permitidos quando accessAllCongregations=false */
  congregationIds: string[];
  /** Pode criar novas congregações (apenas admin/owner) */
  canCreateCongregations: boolean;
  isLoading: boolean;
  isOperationLoading: boolean;
  /** A checagem inicial de sessão falhou ou estourou o tempo. */
  authInitFailed: boolean;
  retryAuth: () => void;
  isAuthenticated: boolean;
  login: (data: LoginData) => Promise<void>;
  register: (data: RegisterData) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  forgotPassword: (data: ForgotPasswordData) => Promise<void>;
  changePassword: (data: ChangePasswordData) => Promise<void>;
  resetPassword: (data: ResetPasswordData) => Promise<void>;
  updateChurch: (data: Partial<Church>) => Promise<Church>;
  refreshChurch: () => Promise<void>;
  /** Atualiza o plano na tela antes da releitura da igreja. */
  applyPlanType: (planType: string) => void;
  /** Atualiza o email na sessão local (ex.: após changeEmail). */
  updateSessionEmail: (email: string) => void;
  memberships: ChurchMembership[];
  activeChurchId: string | null;
  churchSelectionRequired: boolean;
  switchChurch: (churchId: string) => Promise<void>;
}

// Tipos para componentes de formulário
export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'select' | 'textarea';
  placeholder?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  validation?: unknown; // Zod schema
}

// Estados de loading e erro
export interface LoadingState {
  isLoading: boolean;
  error: string | null;
}

// Resposta padrão da API
export interface ApiResponse<T = unknown> {
  data?: T;
  message?: string;
  error?: string;
  details?: string | string[];
}

// Estrutura de erro da API
export interface ApiError {
  error: string;
  details?: string | string[];
  message?: string;
}

// Re-export dos tipos de relatórios
export * from './reports';
export * from './integration';

// Tipos para importação de membros
export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

export interface ValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: Array<{
    row: number;
    errors: ValidationError[];
  }>;
  preview: Array<{
    name: string;
    birth?: string;
    gender?: string;
    [key: string]: unknown;
  }>;
  warnings?: Array<{
    row: number;
    messages: string[];
  }>;
  /** Colunas do CSV ignoradas (Idade, Status, Congregação, etc.) — aviso, não erro */
  ignoredColumns?: string[];
  /** Presente em 200 quando a igreja está cheia e não há linhas válidas */
  limitExceeded?: boolean;
  limitMessage?: string;
  currentCount?: number;
  limit?: number;
  remaining?: number;
}

export interface ImportResult {
  success: boolean;
  totalRows: number;
  importedRows: number;
  errorRows: number;
  skippedRows: number;
  errors: Array<{
    row: number;
    errors: string[];
  }>;
  skipped: Array<{
    row: number;
    reason: string;
  }>;
  warnings?: Array<{
    row: number;
    messages: string[];
  }>;
}

// Tipos para Ministérios (API: /groups)
export interface Group {
  id: string;
  church_id: string;
  congregation_id?: string | null;
  name: string;
  description?: string | null;
  responsible_id?: string | null;
  status: boolean;
  created_at: string;
  updated_at: string;
  // Relacionamentos
  congregations?: {
    id: string;
    name: string;
    abbreviation?: string | null;
  } | null;
  members?: {
    id: string;
    name: string;
  } | null; // Responsável (via foreign key responsible_id)
  memberCount?: number;
  /** Até 4 membros para facepile no card do hub */
  memberPreview?: Array<{ id: string; name: string }>;
}

export interface GroupWithMembers extends Omit<Group, 'members'> {
  // Responsável (renomeado para evitar colisão)
  responsible?: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    whatsapp?: string;
  } | null;
  // Membros vinculados (quando buscar grupo específico)
  membersList?: Array<{
    id: string;
    name: string;
    email?: string;
    phone?: string;
    whatsapp?: string;
    active: boolean;
    congregation_id?: string | null;
    memberGroupId?: string;
    addedAt?: string;
    congregations?: {
      id: string;
      name: string;
      abbreviation?: string | null;
    } | null;
  }>;
}

export interface GroupPayload {
  name: string;
  description?: string;
  congregation_id?: string | null;
  responsible_id?: string | null;
  status?: boolean;
}

export interface GroupFilters {
  search: string;
  congregationId: string;
  status: 'active' | 'inactive' | 'all';
}

export interface GroupSorting {
  sort_by: 'name' | 'created_at' | 'updated_at' | 'status';
  sort_order: 'asc' | 'desc';
}

// Tipos para Eventos
export type EventStatus =
  | 'draft'
  | 'open'
  | 'in_progress'
  | 'closed'
  | 'archived';

export type EventRegistrationKind = 'member' | 'guest' | 'possible_member';

export type EventCustomFieldType = 'text' | 'number' | 'boolean' | 'select';

export interface EventCustomField {
  id: string;
  label: string;
  type: EventCustomFieldType;
  options?: string[];
  sort_order: number;
  has_answers?: boolean;
}

export type EventCustomAnswers = Record<string, string | number | boolean | null>;

export interface ChurchEvent {
  id: string;
  church_id: string;
  name: string;
  description?: string | null;
  starts_at: string;
  ends_at?: string | null;
  location?: string | null;
  congregation_id?: string | null;
  status: EventStatus;
  capacity?: number | null;
  responsible_id: string;
  group_id?: string | null;
  custom_fields?: EventCustomField[];
  registration_count?: number;
  spots_remaining?: number | null;
  created_at: string;
  updated_at: string;
  congregations?: { id: string; name: string; abbreviation?: string | null } | null;
  groups?: { id: string; name: string; congregation_id?: string | null } | null;
  responsible?: { id: string; name: string } | null;
  organizers?: Array<{ id: string; name: string } | null>;
  organizer_ids?: string[];
}

export interface EventRegistration {
  id: string;
  church_id: string;
  event_id: string;
  kind: EventRegistrationKind;
  member_id?: string | null;
  full_name?: string | null;
  whatsapp?: string | null;
  birth_date?: string | null;
  email?: string | null;
  custom_answers?: EventCustomAnswers;
  display_name?: string;
  whatsapp_masked?: string;
  age?: number | null;
  signals?: { N: boolean; W: boolean; D: boolean };
  queue_candidates?: Array<{
    id: string;
    name: string;
    age?: number | null;
    birth?: string | null;
    email?: string | null;
    whatsapp?: string | null;
    whatsapp_masked?: string;
    congregation?: { id: string; name: string; abbreviation?: string | null } | null;
    already_enrolled?: boolean;
    signals?: { N: boolean; W: boolean; D: boolean };
  }>;
  member?: {
    id: string;
    name: string;
    congregation_id?: string | null;
    whatsapp?: string | null;
    whatsapp_masked?: string | null;
    age?: number | null;
    birth?: string | null;
    congregations?: { id: string; name: string; abbreviation?: string | null } | null;
  } | null;
  created_at: string;
}

export interface EventPublicLink {
  id: string;
  event_id: string;
  token: string;
  url: string;
  expires_at: string;
  max_uses?: number | null;
  current_uses: number;
  is_active: boolean;
  enrollment_allowed?: boolean;
  event_status?: EventStatus;
}

// Tipos para Ensino (Teaching)
export type TeachingClassStatus =
  | 'draft'
  | 'open'
  | 'in_progress'
  | 'closed'
  | 'archived';

export type TeachingEnrollmentKind = 'member' | 'guest' | 'possible_member';

export interface TeachingPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  nextPage: number | null;
  prevPage: number | null;
}

export interface TeachingProgram {
  id: string;
  church_id: string;
  name: string;
  description?: string | null;
  congregation_id?: string | null;
  class_count?: number;
  created_at: string;
  updated_at: string;
  congregations?: { id: string; name: string; abbreviation?: string | null } | null;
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
  created_at: string;
  updated_at: string;
  congregations?: { id: string; name: string; abbreviation?: string | null } | null;
  program?: { id: string; name: string; congregation_id?: string | null } | null;
  responsible?: { id: string; name: string } | null;
  teachers?: Array<{ id: string; name: string } | null>;
  teacher_ids?: string[];
}

export interface TeachingEnrollment {
  id: string;
  church_id: string;
  class_id: string;
  kind: TeachingEnrollmentKind;
  member_id?: string | null;
  removed_at?: string | null;
  full_name?: string | null;
  whatsapp?: string | null;
  birth_date?: string | null;
  email?: string | null;
  display_name?: string;
  whatsapp_masked?: string;
  age?: number | null;
  signals?: { N: boolean; W: boolean; D: boolean };
  queue_candidates?: Array<{
    id: string;
    name: string;
    age?: number | null;
    birth?: string | null;
    email?: string | null;
    whatsapp?: string | null;
    whatsapp_masked?: string;
    congregation?: { id: string; name: string; abbreviation?: string | null } | null;
    already_enrolled?: boolean;
    signals?: { N: boolean; W: boolean; D: boolean };
  }>;
  member?: {
    id: string;
    name: string;
    congregation_id?: string | null;
    whatsapp?: string | null;
    whatsapp_masked?: string | null;
    age?: number | null;
    birth?: string | null;
    congregations?: { id: string; name: string; abbreviation?: string | null } | null;
  } | null;
  created_at: string;
}

export interface TeachingPublicLink {
  id: string;
  class_id: string;
  token: string;
  url: string;
  expires_at: string;
  max_uses?: number | null;
  current_uses: number;
  is_active: boolean;
  enrollment_allowed?: boolean;
  class_status?: TeachingClassStatus;
}

export type TeachingMaterialType = 'link' | 'note';

export interface TeachingMaterial {
  id: string;
  church_id: string;
  class_id: string;
  type: TeachingMaterialType;
  title: string;
  url?: string | null;
  content?: string | null;
  created_at: string;
  updated_at: string;
}

export type TeachingRecurrenceType = 'weekly' | 'monthly' | 'interval_days';
export type TeachingLessonScope = 'single' | 'following';
export type TeachingAttendanceStatus = 'unregistered' | 'present' | 'absent';

export interface TeachingClassStatistics {
  enrollments: {
    active_members: number;
    active_guests: number;
    queue: number;
  };
  lessons_count: number;
  attendance: {
    present: number;
    absent: number;
    unregistered: number;
  };
  rate: number | null;
  by_lesson: Array<{
    lesson_id: string;
    lesson_date: string;
    start_time: string | null;
    title: string | null;
    present: number;
    absent: number;
  }>;
  by_enrollment: Array<{
    enrollment_id: string;
    display_name: string;
    kind: 'member' | 'guest';
    present: number;
    absent: number;
    unregistered: number;
    rate: number | null;
  }>;
}

export interface TeachingLessonSeries {
  id: string;
  recurrence_type: TeachingRecurrenceType;
  starts_on: string;
  ends_on: string;
  weekdays?: number[] | null;
  day_of_month?: number | null;
  interval_days?: number | null;
}

export interface TeachingLesson {
  id: string;
  church_id: string;
  class_id: string;
  series_id?: string | null;
  occurrence_key?: string | null;
  title: string;
  description?: string | null;
  lesson_date: string;
  start_time: string;
  created_at: string;
  updated_at: string;
  teaching_lesson_series?: TeachingLessonSeries | null;
}

export interface TeachingLessonPayload {
  title: string;
  description?: string | null;
  lesson_date: string;
  start_time: string;
}

export interface TeachingLessonRecurrencePayload {
  title: string;
  description?: string | null;
  start_time: string;
  starts_on: string;
  ends_on: string;
  recurrence_type: TeachingRecurrenceType;
  weekdays?: number[];
  day_of_month?: number;
  interval_days?: number;
}

export interface TeachingLessonConflict {
  id: string;
  lesson_date: string;
  start_time: string;
  title: string;
  series_id?: string | null;
  occurrence_key?: string | null;
}

export interface TeachingLessonSeriesPreview {
  count: number;
  first_date: string;
  last_date: string;
  dates: string[];
  skipped_months: string[];
  conflicts: TeachingLessonConflict[];
}

export interface TeachingAttendanceItem {
  enrollment_id: string;
  kind: Exclude<TeachingEnrollmentKind, 'possible_member'>;
  display_name: string;
  removed_from_class: boolean;
  status: TeachingAttendanceStatus;
  attendance_updated_at?: string | null;
}

export interface TeachingAttendanceSummary {
  total: number;
  present: number;
  absent: number;
  unregistered: number;
}

export interface TeachingAttendanceResponse {
  lesson: Pick<TeachingLesson, 'id' | 'lesson_date' | 'start_time' | 'title'>;
  data: TeachingAttendanceItem[];
  summary: TeachingAttendanceSummary;
  pagination: TeachingPagination;
}

export interface TeachingAttendanceChange {
  enrollment_id: string;
  status: Exclude<TeachingAttendanceStatus, 'unregistered'> | null;
}
