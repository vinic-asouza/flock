import { z } from 'zod';
import { validatePhone, validateCEP, validateCPFOrCNPJ, validateDateFormat } from '@/utils/validations';
import { formatDateToISO } from '@/utils';

const requiredString = (message: string) =>
  z.string({
    required_error: message,
    invalid_type_error: message,
  });

export const memberSchema = z.object({
  name: requiredString('Nome é obrigatório').min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  phone: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validatePhone(val), {
      message: 'Telefone inválido. Use o formato (XX) XXXX-XXXX ou (XX) 9XXXX-XXXX',
    }),
  whatsapp: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validatePhone(val), {
      message: 'WhatsApp inválido. Use o formato (XX) 9XXXX-XXXX',
    }),
  birth: requiredString('Data de nascimento é obrigatória')
    .min(1, 'Data de nascimento é obrigatória')
    .refine((val) => validateDateFormat(val), {
      message: 'Data inválida. Use DD/MM/YYYY',
    })
    .refine((val) => {
      const date = formatDateToISO(val);
      if (!date) return false;
      return new Date(date) <= new Date();
    }, { message: 'Data de nascimento não pode ser no futuro.' }),
  gender: z.enum(['Masculino', 'Feminino'], {
    errorMap: () => ({ message: 'Selecione o gênero' }),
  }).or(z.literal('')),
  marital_status: z
    .enum(['Solteiro', 'Casado', 'Divorciado', 'Viúvo', 'Outro', 'União Estável'], {
      errorMap: () => ({ message: 'Estado civil é obrigatório' }),
    })
    .or(z.literal('')),
  hometown: z.string().optional().or(z.literal('')),
  // nationality mantido para não quebrar leitura legada, mas não exibido no form
  nationality: z.string().optional().or(z.literal('')),
  document: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validateCPFOrCNPJ(val), {
      message: 'CPF ou CNPJ inválido',
    }),
  occupation: z.string().optional().or(z.literal('')),
  occupation_other: z.string().optional().or(z.literal('')),
  wedding_date: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validateDateFormat(val), {
      message: 'Data deve estar no formato DD/MM/YYYY',
    }),
  spouse: z.string().optional().or(z.literal('')),
  spouse_is_member: z.boolean().optional(),
  father_name: z.string().optional().or(z.literal('')),
  father_is_member: z.enum(['sim', 'nao', 'falecido']).optional(),
  mother_name: z.string().optional().or(z.literal('')),
  mother_is_member: z.enum(['sim', 'nao', 'falecido']).optional(),
  children: z.array(z.object({
    name: z.string().min(1, 'Nome do filho é obrigatório'),
    birth: z.string()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || val.trim() === '' || validateDateFormat(val), {
        message: 'Data de nascimento do filho deve estar no formato DD/MM/YYYY',
      }),
    dependent: z.boolean().optional(),
  })).optional(),
  address: requiredString('Endereço é obrigatório').min(1, 'Endereço é obrigatório'),
  address_number: z.string().optional().or(z.literal('')),
  complement: z.string().optional().or(z.literal('')),
  neighborhood: z.string().optional().or(z.literal('')),
  city: requiredString('Cidade é obrigatória').min(1, 'Cidade é obrigatória'),
  state: requiredString('Estado é obrigatório').min(1, 'Estado é obrigatório'),
  cep: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validateCEP(val), {
      message: 'CEP inválido. Deve conter 8 dígitos',
    }),
  // Informações de Recebimento
  baptism_date: z.string()
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || val.trim() === '' || validateDateFormat(val), {
      message: 'Data de batismo deve estar no formato DD/MM/YYYY',
    }),
  admission: requiredString('Tipo de recebimento é obrigatório').min(1, 'Tipo de recebimento é obrigatório'),
  admission_date: requiredString('Data de recebimento é obrigatória')
    .min(1, 'Data de recebimento é obrigatória')
    .refine((val) => {
      if (!val) return false;
      if (!validateDateFormat(val)) return false;
      const date = formatDateToISO(val);
      if (!date) return false;
      return new Date(date) <= new Date();
    }, { message: 'Data de recebimento deve estar no formato DD/MM/YYYY e não pode ser no futuro' }),
  congregation_id: requiredString('Congregação é obrigatória').min(1, 'Congregação é obrigatória'),
  active: z.boolean(),
  minor_without_own_contact: z.boolean().optional(),
  communication_consent: z.boolean().optional(),
}).superRefine((data, ctx) => {
  if (data.gender !== 'Masculino' && data.gender !== 'Feminino') {
    ctx.addIssue({ code: 'custom', path: ['gender'], message: 'Selecione o gênero' });
  }
  if (!data.marital_status) {
    ctx.addIssue({ code: 'custom', path: ['marital_status'], message: 'Estado civil é obrigatório' });
  }
  if (data.occupation === 'Outra' && !data.occupation_other?.trim()) {
    ctx.addIssue({
      code: 'custom',
      path: ['occupation_other'],
      message: 'Por favor, especifique a profissão',
    });
  }
});

export const CONTACT_REQUIRED_MESSAGE =
  'Maiores de 18 anos devem informar telefone ou WhatsApp.';

export function hasPhoneOrWhatsapp(data: { phone?: string; whatsapp?: string }): boolean {
  return [data.phone, data.whatsapp].some(
    (value) => typeof value === 'string' && value.trim() !== ''
  );
}

/** @deprecated Use hasPhoneOrWhatsapp — e-mail não satisfaz a regra de contato. */
export function hasMemberContact(data: { phone?: string; whatsapp?: string; email?: string }): boolean {
  return hasPhoneOrWhatsapp(data);
}

export type MemberFormData = z.infer<typeof memberSchema>;
