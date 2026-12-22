import { emptyPagePagination, isRangeNotSatisfiable } from '../postgrestRange';

describe('isRangeNotSatisfiable', () => {
  it('detects PGRST103 code', () => {
    expect(isRangeNotSatisfiable({ code: 'PGRST103', message: 'other' })).toBe(true);
  });

  it('detects message from PostgREST', () => {
    expect(
      isRangeNotSatisfiable({ message: 'Requested range not satisfiable' })
    ).toBe(true);
  });

  it('returns false for other errors', () => {
    expect(isRangeNotSatisfiable({ code: '42P01', message: 'relation missing' })).toBe(
      false
    );
    expect(isRangeNotSatisfiable(null)).toBe(false);
  });
});

describe('emptyPagePagination', () => {
  it('returns empty page metadata for out-of-range page', () => {
    expect(emptyPagePagination(2, 100, 5)).toEqual({
      page: 2,
      limit: 100,
      total: 5,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: true,
      nextPage: null,
      prevPage: 1,
    });
  });

  it('handles zero total', () => {
    expect(emptyPagePagination(2, 100, 0)).toMatchObject({
      total: 0,
      totalPages: 0,
      hasNextPage: false,
    });
  });
});
