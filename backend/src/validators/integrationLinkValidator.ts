import Joi from 'joi';
import { CreateIntegrationLinkData } from '../types';

const integrationLinkSchema = Joi.object<CreateIntegrationLinkData>({
  expires_at: Joi.string()
    .required()
    .isoDate()
    .custom((value, helpers) => {
      const expiresAt = new Date(value);
      const now = new Date();

      if (expiresAt <= now) {
        return helpers.error('any.custom', {
          message: 'Data de expiração deve ser no futuro'
        });
      }

      const oneYearFromNow = new Date();
      oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);

      if (expiresAt > oneYearFromNow) {
        return helpers.error('any.custom', {
          message: 'Data de expiração não pode ser mais de 1 ano no futuro'
        });
      }

      return value;
    })
    .messages({
      'string.empty': 'Data de expiração é obrigatória',
      'any.required': 'Data de expiração é obrigatória',
      'string.isoDate': 'Data de expiração deve estar no formato ISO (YYYY-MM-DDTHH:mm:ss.sssZ)',
      // Propagar message do custom (DEV-238 / J2) em vez de sobrescrever com genérico
      'any.custom': '{{#message}}'
    }),

  max_uses: Joi.number()
    .integer()
    .min(1)
    .max(10000)
    .optional()
    .allow(null)
    .messages({
      'number.base': 'Número máximo de usos deve ser um número',
      'number.integer': 'Número máximo de usos deve ser um número inteiro',
      'number.min': 'Número máximo de usos deve ser pelo menos 1',
      'number.max': 'Número máximo de usos não pode ser maior que 10000'
    }),

  default_congregation_id: Joi.string()
    .uuid()
    .required()
    .messages({
      'string.empty': 'Congregação é obrigatória',
      'any.required': 'Congregação é obrigatória',
      'string.guid': 'ID da congregação inválido'
    }),

  notes: Joi.string()
    .max(500)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Notas não podem ter mais de 500 caracteres'
    })
});

export const validateIntegrationLink = (
  data: Partial<CreateIntegrationLinkData> | CreateIntegrationLinkData
) => {
  return integrationLinkSchema.validate(data, { abortEarly: false });
};
