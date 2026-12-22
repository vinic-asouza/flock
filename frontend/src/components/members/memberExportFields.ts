export type MemberExportFieldCategory =
  | 'personal'
  | 'contact'
  | 'ecclesiastical'
  | 'address';

export interface MemberExportFieldOption {
  id: string;
  label: string;
  category: MemberExportFieldCategory;
}

/**
 * Catálogo base alinhado ao cadastro (sem questionário eclesiástico nem legado).
 * Idade fica só no PDF — CSV modelo/exportação não inclui.
 */
const MEMBER_EXPORT_FIELD_OPTIONS_BASE: MemberExportFieldOption[] = [
  { id: 'name', label: 'Nome', category: 'personal' },
  { id: 'birth', label: 'Data de Nascimento', category: 'personal' },
  { id: 'gender', label: 'Gênero', category: 'personal' },
  { id: 'marital_status', label: 'Estado Civil', category: 'personal' },
  { id: 'hometown', label: 'Natural de', category: 'personal' },
  { id: 'wedding_date', label: 'Data do Casamento', category: 'personal' },
  { id: 'spouse', label: 'Cônjuge', category: 'personal' },
  { id: 'spouse_is_member', label: 'Cônjuge é membro', category: 'personal' },
  { id: 'father_name', label: 'Nome do Pai', category: 'personal' },
  { id: 'father_is_member', label: 'Pai é membro', category: 'personal' },
  { id: 'mother_name', label: 'Nome da Mãe', category: 'personal' },
  { id: 'mother_is_member', label: 'Mãe é membro', category: 'personal' },
  { id: 'occupation', label: 'Profissão', category: 'personal' },
  { id: 'children', label: 'Filhos', category: 'personal' },
  { id: 'phone', label: 'Telefone', category: 'contact' },
  { id: 'whatsapp', label: 'WhatsApp', category: 'contact' },
  { id: 'email', label: 'Email', category: 'contact' },
  { id: 'active', label: 'Situação', category: 'ecclesiastical' },
  { id: 'congregation', label: 'Congregação', category: 'ecclesiastical' },
  { id: 'admission', label: 'Tipo de Recebimento', category: 'ecclesiastical' },
  { id: 'admission_date', label: 'Data de Recebimento', category: 'ecclesiastical' },
  { id: 'address', label: 'Endereço', category: 'address' },
  { id: 'address_number', label: 'Número', category: 'address' },
  { id: 'complement', label: 'Complemento', category: 'address' },
  { id: 'neighborhood', label: 'Bairro', category: 'address' },
  { id: 'city', label: 'Cidade', category: 'address' },
  { id: 'state', label: 'Estado', category: 'address' },
  { id: 'cep', label: 'CEP', category: 'address' },
];

const AGE_EXPORT_FIELD: MemberExportFieldOption = {
  id: 'age',
  label: 'Idade',
  category: 'personal',
};

/** PDF (lista / congregação / ministério): inclui Idade. */
export const MEMBER_PDF_EXPORT_FIELD_OPTIONS: MemberExportFieldOption[] = [
  MEMBER_EXPORT_FIELD_OPTIONS_BASE[0],
  AGE_EXPORT_FIELD,
  ...MEMBER_EXPORT_FIELD_OPTIONS_BASE.slice(1),
];

/** CSV (exportação e labels de importação): sem Idade. */
export const MEMBER_CSV_EXPORT_FIELD_OPTIONS: MemberExportFieldOption[] =
  MEMBER_EXPORT_FIELD_OPTIONS_BASE;

/**
 * @deprecated Preferir MEMBER_PDF_EXPORT_FIELD_OPTIONS ou MEMBER_CSV_EXPORT_FIELD_OPTIONS.
 * Mantido como alias do PDF para não quebrar imports pontuais.
 */
export const MEMBER_EXPORT_FIELD_OPTIONS = MEMBER_PDF_EXPORT_FIELD_OPTIONS;

export const MEMBER_EXPORT_CATEGORIES: Record<MemberExportFieldCategory, string> = {
  personal: 'Informações Pessoais',
  contact: 'Contato',
  ecclesiastical: 'Informações Eclesiásticas',
  address: 'Endereço',
};
