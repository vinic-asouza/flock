import { isValidIsoCalendarDate, reportFiltersSchema } from '../reportValidator';

describe('isValidIsoCalendarDate', () => {
  it('accepts valid calendar dates', () => {
    expect(isValidIsoCalendarDate('2026-01-15')).toBe(true);
    expect(isValidIsoCalendarDate('2000-02-29')).toBe(true);
  });

  it('rejects invalid calendar dates', () => {
    expect(isValidIsoCalendarDate('2026-02-31')).toBe(false);
    expect(isValidIsoCalendarDate('2026-02-30')).toBe(false);
    expect(isValidIsoCalendarDate('2023-02-29')).toBe(false);
    expect(isValidIsoCalendarDate('not-a-date')).toBe(false);
    expect(isValidIsoCalendarDate('2026-13-01')).toBe(false);
  });
});

describe('reportFiltersSchema calendar dates', () => {
  it('rejects admission_date_from with invalid calendar day', () => {
    const { error } = reportFiltersSchema.validate({
      admission_date_from: '2026-02-31',
    });
    expect(error).toBeDefined();
    const detail = error?.details[0]?.message ?? '';
    expect(detail).toMatch(/recebimento/i);
  });

  it('accepts valid date range', () => {
    const { error } = reportFiltersSchema.validate({
      birth_date_from: '2020-01-01',
      birth_date_to: '2025-12-31',
    });
    expect(error).toBeUndefined();
  });
});