export const EVENT_CUSTOM_FIELD_TYPES = ['text', 'number', 'boolean', 'select'] as const;
export type EventCustomFieldType = (typeof EVENT_CUSTOM_FIELD_TYPES)[number];

export const MAX_EVENT_CUSTOM_FIELDS = 10;
export const MAX_SELECT_OPTIONS = 20;
export const MAX_FIELD_LABEL_LEN = 80;
export const MAX_TEXT_ANSWER_LEN = 200;

export type EventCustomField = {
  id: string;
  label: string;
  type: EventCustomFieldType;
  options?: string[];
  sort_order: number;
};

export type EventCustomAnswers = Record<string, string | number | boolean | null>;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isEventCustomFieldType(value: unknown): value is EventCustomFieldType {
  return typeof value === 'string' && (EVENT_CUSTOM_FIELD_TYPES as readonly string[]).includes(value);
}

export function normalizeCustomFields(raw: unknown): {
  ok: true;
  fields: EventCustomField[];
} | {
  ok: false;
  message: string;
} {
  if (raw === undefined || raw === null) {
    return { ok: true, fields: [] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, message: 'custom_fields deve ser um array' };
  }
  if (raw.length > MAX_EVENT_CUSTOM_FIELDS) {
    return {
      ok: false,
      message: `É permitido no máximo ${MAX_EVENT_CUSTOM_FIELDS} campos personalizados`,
    };
  }

  const fields: EventCustomField[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i] as Record<string, unknown>;
    if (!item || typeof item !== 'object') {
      return { ok: false, message: `Campo personalizado inválido na posição ${i + 1}` };
    }

    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || !UUID_RE.test(id)) {
      return { ok: false, message: `ID do campo personalizado inválido na posição ${i + 1}` };
    }
    if (seenIds.has(id)) {
      return { ok: false, message: 'IDs de campos personalizados devem ser únicos' };
    }
    seenIds.add(id);

    const label = typeof item.label === 'string' ? item.label.trim() : '';
    if (label.length < 1 || label.length > MAX_FIELD_LABEL_LEN) {
      return {
        ok: false,
        message: `O rótulo do campo deve ter entre 1 e ${MAX_FIELD_LABEL_LEN} caracteres`,
      };
    }

    if (!isEventCustomFieldType(item.type)) {
      return {
        ok: false,
        message: `Tipo de campo inválido. Use: ${EVENT_CUSTOM_FIELD_TYPES.join(', ')}`,
      };
    }

    let options: string[] | undefined;
    if (item.type === 'select') {
      if (!Array.isArray(item.options)) {
        return { ok: false, message: `O campo "${label}" do tipo lista precisa de opções` };
      }
      options = item.options
        .map((opt) => (typeof opt === 'string' ? opt.trim() : ''))
        .filter(Boolean);
      if (options.length < 2) {
        return {
          ok: false,
          message: `O campo "${label}" precisa de pelo menos 2 opções`,
        };
      }
      if (options.length > MAX_SELECT_OPTIONS) {
        return {
          ok: false,
          message: `O campo "${label}" pode ter no máximo ${MAX_SELECT_OPTIONS} opções`,
        };
      }
    }

    const sort_order =
      typeof item.sort_order === 'number' && Number.isFinite(item.sort_order)
        ? item.sort_order
        : i;

    fields.push({
      id,
      label,
      type: item.type,
      ...(options ? { options } : {}),
      sort_order,
    });
  }

  fields.sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label, 'pt-BR'));
  return {
    ok: true,
    fields: fields.map((field, index) => ({ ...field, sort_order: index })),
  };
}

export function assertCustomFieldsMutationAllowed(
  previous: EventCustomField[],
  next: EventCustomField[],
  fieldIdsWithAnswers: Set<string>
): { ok: true } | { ok: false; message: string } {
  const nextById = new Map(next.map((field) => [field.id, field]));

  for (const prev of previous) {
    if (!fieldIdsWithAnswers.has(prev.id)) continue;
    const updated = nextById.get(prev.id);
    if (!updated) {
      return {
        ok: false,
        message: `Não é possível remover o campo "${prev.label}" porque já possui respostas`,
      };
    }
    if (updated.label !== prev.label) {
      return {
        ok: false,
        message: `Não é possível renomear o campo "${prev.label}" porque já possui respostas`,
      };
    }
    if (updated.type !== prev.type) {
      return {
        ok: false,
        message: `Não é possível alterar o tipo do campo "${prev.label}" porque já possui respostas`,
      };
    }
  }

  return { ok: true };
}

export function normalizeCustomAnswers(
  fields: EventCustomField[],
  raw: unknown
): { ok: true; answers: EventCustomAnswers } | { ok: false; message: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, answers: {} };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, message: 'custom_answers deve ser um objeto' };
  }

  const input = raw as Record<string, unknown>;
  const fieldById = new Map(fields.map((field) => [field.id, field]));
  const answers: EventCustomAnswers = {};

  for (const [key, value] of Object.entries(input)) {
    const field = fieldById.get(key);
    if (!field) {
      return { ok: false, message: 'Resposta para campo personalizado desconhecido' };
    }
    if (value === null || value === undefined || value === '') {
      continue;
    }

    if (field.type === 'text') {
      if (typeof value !== 'string') {
        return { ok: false, message: `Resposta inválida para "${field.label}"` };
      }
      const trimmed = value.trim();
      if (!trimmed) continue;
      if (trimmed.length > MAX_TEXT_ANSWER_LEN) {
        return {
          ok: false,
          message: `"${field.label}" deve ter no máximo ${MAX_TEXT_ANSWER_LEN} caracteres`,
        };
      }
      answers[key] = trimmed;
      continue;
    }

    if (field.type === 'number') {
      const num = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(num)) {
        return { ok: false, message: `"${field.label}" deve ser um número` };
      }
      answers[key] = num;
      continue;
    }

    if (field.type === 'boolean') {
      if (typeof value !== 'boolean') {
        return { ok: false, message: `"${field.label}" deve ser sim ou não` };
      }
      answers[key] = value;
      continue;
    }

    if (field.type === 'select') {
      if (typeof value !== 'string' || !(field.options || []).includes(value)) {
        return { ok: false, message: `Opção inválida para "${field.label}"` };
      }
      answers[key] = value;
    }
  }

  return { ok: true, answers };
}

export function collectFieldIdsWithAnswers(
  rows: Array<{ custom_answers?: EventCustomAnswers | null }>
): Set<string> {
  const ids = new Set<string>();
  for (const row of rows) {
    const answers = row.custom_answers;
    if (!answers || typeof answers !== 'object') continue;
    for (const [key, value] of Object.entries(answers)) {
      if (value !== null && value !== undefined && value !== '') {
        ids.add(key);
      }
    }
  }
  return ids;
}

export function annotateFieldsWithAnswers(
  fields: EventCustomField[],
  fieldIdsWithAnswers: Set<string>
): Array<EventCustomField & { has_answers: boolean }> {
  return fields.map((field) => ({
    ...field,
    has_answers: fieldIdsWithAnswers.has(field.id),
  }));
}
