import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { prefersReducedMotionFromMedia } from './usePrefersReducedMotion.ts';

describe('prefersReducedMotionFromMedia', () => {
  it('returns true when media matches', () => {
    assert.equal(prefersReducedMotionFromMedia({ matches: true }), true);
  });
  it('returns false when media does not match', () => {
    assert.equal(prefersReducedMotionFromMedia({ matches: false }), false);
  });
});