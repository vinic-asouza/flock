import {
  assertCustomFieldsMutationAllowed,
  normalizeCustomAnswers,
  normalizeCustomFields,
} from '../eventCustomFields';

const fieldId = '11111111-1111-4111-8111-111111111111';
const fieldId2 = '22222222-2222-4222-8222-222222222222';

describe('normalizeCustomFields', () => {
  it('accepts empty and normalizes order', () => {
    expect(normalizeCustomFields([])).toEqual({ ok: true, fields: [] });
    const result = normalizeCustomFields([
      {
        id: fieldId2,
        label: 'B',
        type: 'text',
        sort_order: 2,
      },
      {
        id: fieldId,
        label: 'A',
        type: 'boolean',
        sort_order: 1,
      },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fields.map((f) => f.label)).toEqual(['A', 'B']);
    expect(result.fields[0].sort_order).toBe(0);
  });

  it('rejects more than 10 fields and invalid select', () => {
    const many = Array.from({ length: 11 }, (_, i) => ({
      id: `11111111-1111-4111-8111-1111111111${String(i).padStart(2, '0')}`,
      label: `F${i}`,
      type: 'text',
    }));
    expect(normalizeCustomFields(many).ok).toBe(false);
    expect(
      normalizeCustomFields([
        { id: fieldId, label: 'Lista', type: 'select', options: ['Só uma'] },
      ]).ok
    ).toBe(false);
  });
});

describe('assertCustomFieldsMutationAllowed', () => {
  const previous = [
    { id: fieldId, label: 'Qtd', type: 'number' as const, sort_order: 0 },
  ];

  it('blocks delete/rename/type change when field has answers', () => {
    const withAnswers = new Set([fieldId]);
    expect(
      assertCustomFieldsMutationAllowed(previous, [], withAnswers).ok
    ).toBe(false);
    expect(
      assertCustomFieldsMutationAllowed(
        previous,
        [{ id: fieldId, label: 'Outro', type: 'number', sort_order: 0 }],
        withAnswers
      ).ok
    ).toBe(false);
    expect(
      assertCustomFieldsMutationAllowed(
        previous,
        [{ id: fieldId, label: 'Qtd', type: 'text', sort_order: 0 }],
        withAnswers
      ).ok
    ).toBe(false);
  });

  it('allows add and free edit when no answers', () => {
    expect(
      assertCustomFieldsMutationAllowed(
        previous,
        [
          { id: fieldId, label: 'Qtd', type: 'number', sort_order: 0 },
          {
            id: fieldId2,
            label: 'Obs',
            type: 'text',
            sort_order: 1,
          },
        ],
        new Set([fieldId])
      ).ok
    ).toBe(true);
    expect(
      assertCustomFieldsMutationAllowed(
        previous,
        [{ id: fieldId, label: 'Renomeado', type: 'text', sort_order: 0 }],
        new Set()
      ).ok
    ).toBe(true);
  });
});

describe('normalizeCustomAnswers', () => {
  const fields = [
    { id: fieldId, label: 'Texto', type: 'text' as const, sort_order: 0 },
    {
      id: fieldId2,
      label: 'Lista',
      type: 'select' as const,
      options: ['A', 'B'],
      sort_order: 1,
    },
  ];

  it('keeps valid answers and rejects unknown/invalid', () => {
    expect(
      normalizeCustomAnswers(fields, { [fieldId]: '  oi  ', [fieldId2]: 'A' })
    ).toEqual({
      ok: true,
      answers: { [fieldId]: 'oi', [fieldId2]: 'A' },
    });
    expect(normalizeCustomAnswers(fields, { x: '1' }).ok).toBe(false);
    expect(normalizeCustomAnswers(fields, { [fieldId2]: 'Z' }).ok).toBe(false);
  });
});
