import Joi from 'joi';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Data civil YYYY-MM-DD — rejeita calendário inválido (ex.: 2026-02-31). */
export function isValidIsoCalendarDate(iso: string): boolean {
  if (!ISO_DATE_PATTERN.test(iso)) return false;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const maxYear = new Date().getFullYear() + 1;
  if (year < 1900 || year > maxYear) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

const DATE_FILTER_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'birth_date_from', label: 'Data de nascimento (de)' },
  { key: 'birth_date_to', label: 'Data de nascimento (até)' },
  { key: 'baptism_date_from', label: 'Data de batismo (de)' },
  { key: 'baptism_date_to', label: 'Data de batismo (até)' },
  { key: 'admission_date_from', label: 'Data de recebimento (de)' },
  { key: 'admission_date_to', label: 'Data de recebimento (até)' },
];

/**
 * Schema de validação para filtros de relatórios de membros
 */
export const reportFiltersSchema = Joi.object({
  // Filtros básicos
  congregation_id: Joi.string()
    .allow('')
    .optional()
    .messages({
      'string.base': 'ID da congregação deve ser uma string'
    }),

  // Filtros demográficos
  gender: Joi.string()
    .valid('Masculino', 'Feminino', 'Outro', 'Não informado')
    .optional()
    .messages({
      'any.only': 'Gênero deve ser: Masculino, Feminino, Outro ou Não informado'
    }),

  marital_status: Joi.string()
    .valid('Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável', 'Não informado')
    .optional()
    .messages({
      'any.only': 'Estado civil inválido'
    }),

  nationality: Joi.string()
    .max(100)
    .optional()
    .messages({
      'string.max': 'Nacionalidade não pode ter mais de 100 caracteres'
    }),

  occupation: Joi.string()
    .max(100)
    .optional()
    .messages({
      'string.max': 'Ocupação não pode ter mais de 100 caracteres'
    }),

  city: Joi.string()
    .max(100)
    .optional()
    .messages({
      'string.max': 'Cidade não pode ter mais de 100 caracteres'
    }),

  state: Joi.string()
    .length(2)
    .optional()
    .messages({
      'string.length': 'Estado deve ser uma sigla de 2 caracteres (ex: SP, RJ)'
    }),

  // Filtros temporais - datas
  birth_date_from: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Data de nascimento (de) deve estar no formato YYYY-MM-DD'
    }),

  birth_date_to: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Data de nascimento (até) deve estar no formato YYYY-MM-DD'
    }),

  baptism_date_from: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Data de batismo (de) deve estar no formato YYYY-MM-DD'
    }),

  baptism_date_to: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Data de batismo (até) deve estar no formato YYYY-MM-DD'
    }),

  admission_date_from: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Data de recebimento (de) deve estar no formato YYYY-MM-DD'
    }),

  admission_date_to: Joi.string()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .messages({
      'string.pattern.base': 'Data de recebimento (até) deve estar no formato YYYY-MM-DD'
    }),

  // Filtros por faixa etária
  age_from: Joi.number()
    .integer()
    .min(0)
    .max(150)
    .optional()
    .messages({
      'number.base': 'Idade mínima deve ser um número',
      'number.integer': 'Idade mínima deve ser um número inteiro',
      'number.min': 'Idade mínima deve ser maior ou igual a 0',
      'number.max': 'Idade mínima deve ser menor ou igual a 150'
    }),

  age_to: Joi.number()
    .integer()
    .min(0)
    .max(150)
    .optional()
    .messages({
      'number.base': 'Idade máxima deve ser um número',
      'number.integer': 'Idade máxima deve ser um número inteiro',
      'number.min': 'Idade máxima deve ser maior ou igual a 0',
      'number.max': 'Idade máxima deve ser menor ou igual a 150'
    }),

  // Busca geral
  search: Joi.string()
    .max(255)
    .optional()
    .messages({
      'string.max': 'Busca não pode ter mais de 255 caracteres'
    })
}).custom((value, helpers) => {
  // Validação cruzada: data_from deve ser anterior a data_to
  for (const { key, label } of DATE_FILTER_FIELDS) {
    const raw = value[key as keyof typeof value] as string | undefined;
    if (raw && !isValidIsoCalendarDate(raw)) {
      return helpers.error('any.custom', {
        message: `${label} deve ser uma data válida no formato YYYY-MM-DD`,
      });
    }
  }

  const validateDateRange = (from: string | undefined, to: string | undefined, fieldName: string) => {
    if (from && to) {
      if (!isValidIsoCalendarDate(from) || !isValidIsoCalendarDate(to)) {
        return helpers.error('any.custom', {
          message: `${fieldName}: datas inválidas`,
        });
      }
      const fromParts = from.split('-').map(Number);
      const toParts = to.split('-').map(Number);
      const fromDate = new Date(fromParts[0], fromParts[1] - 1, fromParts[2]);
      const toDate = new Date(toParts[0], toParts[1] - 1, toParts[2]);

      if (fromDate > toDate) {
        return helpers.error('any.custom', {
          message: `${fieldName}: data inicial deve ser anterior à data final`
        });
      }
    }
    return value;
  };

  // Validar ranges de datas
  validateDateRange(value.birth_date_from, value.birth_date_to, 'Data de nascimento');
  validateDateRange(value.baptism_date_from, value.baptism_date_to, 'Data de batismo');
  validateDateRange(value.admission_date_from, value.admission_date_to, 'Data de recebimento');

  // Validação: age_from deve ser menor que age_to
  if (value.age_from !== undefined && value.age_to !== undefined) {
    if (value.age_from > value.age_to) {
      return helpers.error('any.custom', {
        message: 'Idade mínima deve ser menor ou igual à idade máxima'
      });
    }
  }

  return value;
}).messages({
  'any.custom': '{{#message}}',
});
