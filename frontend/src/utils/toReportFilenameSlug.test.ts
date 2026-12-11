import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toReportFilenameSlug } from './index.ts';

describe('toReportFilenameSlug', () => {
  it('strips parenthetical abbreviation and accents', () => {
    assert.equal(
      toReportFilenameSlug('E2E Congregação Sul (E2E-S)'),
      'e2e-congregacao-sul'
    );
  });

  it('keeps plain names without parentheses', () => {
    assert.equal(toReportFilenameSlug('Sede Central'), 'sede-central');
  });
});
