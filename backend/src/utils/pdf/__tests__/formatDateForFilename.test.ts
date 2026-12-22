import { formatDateForFilename, formatDateSafe, sanitizePdfLabel } from '../format';

describe('formatDateForFilename', () => {
  it('uses America/Sao_Paulo civil date (not UTC day)', () => {
    // 2026-12-05 00:30 UTC = 2026-12-04 21:30 in São Paulo
    const date = new Date('2026-12-05T00:30:00.000Z');
    expect(formatDateForFilename(date)).toBe('2026-12-04');
  });

  it('keeps afternoon BRT on the same civil day', () => {
    const date = new Date('2026-12-04T18:00:00.000Z'); // 15:00 BRT
    expect(formatDateForFilename(date)).toBe('2026-12-04');
  });
});

describe('formatDateSafe', () => {
  it('keeps date-only YYYY-MM-DD as civil date without timezone shift', () => {
    expect(formatDateSafe('2026-03-15')).toBe('15/03/2026');
  });

  it('formats timestamps in America/Sao_Paulo (not UTC calendar day)', () => {
    // 2026-03-16 02:30 UTC = 2026-03-15 23:30 BRT
    expect(formatDateSafe('2026-03-16T02:30:00.000Z')).toBe('15/03/2026');
  });
});

describe('sanitizePdfLabel', () => {
  it('normalizes curly apostrophes and strips leading whitespace', () => {
    expect(sanitizePdfLabel(" E2E B9 Ação d\u2019Ávila")).toBe("E2E B9 Ação d'Ávila");
  });
});
