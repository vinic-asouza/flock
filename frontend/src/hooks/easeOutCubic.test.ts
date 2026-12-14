import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { easeOutCubic } from './easeOutCubic.ts';

describe('easeOutCubic', () => {
  it('maps 0→0 and 1→1', () => {
    assert.equal(easeOutCubic(0), 0);
    assert.equal(easeOutCubic(1), 1);
  });
  it('is above linear midpoints (ease-out)', () => {
    assert.ok(easeOutCubic(0.5) > 0.5);
  });
});