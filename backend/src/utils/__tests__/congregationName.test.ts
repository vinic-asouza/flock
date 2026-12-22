import {
  findCongregationNameConflict,
  findDuplicateNormalizedNamesInList,
  normalizeCongregationName,
} from '../congregationName';

describe('normalizeCongregationName', () => {
  it('should strip accents, cedilla and normalize case/spaces', () => {
    expect(normalizeCongregationName('  E2E Congregação Norte  ')).toBe(
      'e2e congregacao norte'
    );
    expect(normalizeCongregationName('E2E Congregacao Norte')).toBe(
      'e2e congregacao norte'
    );
    expect(normalizeCongregationName('e2e CONGREGAÇÃO   norte')).toBe(
      'e2e congregacao norte'
    );
  });

  it('should treat empty/whitespace as empty key', () => {
    expect(normalizeCongregationName('')).toBe('');
    expect(normalizeCongregationName('   ')).toBe('');
    expect(normalizeCongregationName(null)).toBe('');
    expect(normalizeCongregationName(undefined)).toBe('');
  });
});

describe('findCongregationNameConflict (create / rename)', () => {
  const norteId = 'efa9a80a-fff7-4640-8c36-b978c1b718c2';
  const otherId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const existing = [
    { id: norteId, name: 'E2E Congregação Norte' },
    { id: otherId, name: 'IGREJA E2E TESTER 2026-12-02' },
  ];

  it('should reject create when name differs only by accent/cedilla (DEV-232 / B3)', () => {
    const conflict = findCongregationNameConflict(
      'E2E Congregacao Norte',
      existing
    );
    expect(conflict).toEqual({ id: norteId, name: 'E2E Congregação Norte' });
  });

  it('should reject create when name differs only by case', () => {
    const conflict = findCongregationNameConflict(
      'e2e congregação norte',
      existing
    );
    expect(conflict?.id).toBe(norteId);
  });

  it('should accept create when name is distinct after normalization', () => {
    expect(
      findCongregationNameConflict('E2E Congregação Sul', existing)
    ).toBeUndefined();
  });

  it('should reject rename onto another congregation with equivalent name', () => {
    const renamingId = '9b81c444-332f-4f82-8b02-c0b9a07f9af4';
    const conflict = findCongregationNameConflict(
      'E2E Congregacao Norte',
      existing,
      renamingId
    );
    expect(conflict?.id).toBe(norteId);
  });

  it('should allow keeping the same name on update (exclude self)', () => {
    expect(
      findCongregationNameConflict('E2E Congregação Norte', existing, norteId)
    ).toBeUndefined();
  });

  it('should allow rename of self to accent-equivalent of own name', () => {
    expect(
      findCongregationNameConflict('E2E Congregacao Norte', existing, norteId)
    ).toBeUndefined();
  });
});

describe('findDuplicateNormalizedNamesInList (batch)', () => {
  it('should flag payload duplicates that differ only by accent', () => {
    const duplicates = findDuplicateNormalizedNamesInList([
      'E2E Congregação Norte',
      'E2E Congregacao Norte',
    ]);
    expect(duplicates).toEqual(['E2E Congregacao Norte']);
  });

  it('should return empty when all normalized names are unique', () => {
    expect(
      findDuplicateNormalizedNamesInList([
        'E2E Congregação Norte',
        'E2E Congregação Sul',
      ])
    ).toEqual([]);
  });
});
