import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CONGREGATION_SET_VALUE_OPTIONS,
  USER_FIELD_SET_VALUE_OPTIONS,
  createMemberCloseNeedsConfirm,
} from './memberFormSetValueOptions.ts';

describe('memberFormSetValueOptions', () => {
  it('não marca dirty ao aplicar congregação default', () => {
    assert.equal(DEFAULT_CONGREGATION_SET_VALUE_OPTIONS.shouldDirty, false);
    assert.equal(DEFAULT_CONGREGATION_SET_VALUE_OPTIONS.shouldValidate, true);
  });

  it('marca dirty em campos preenchidos pelo usuário (selects/checkbox)', () => {
    assert.equal(USER_FIELD_SET_VALUE_OPTIONS.shouldDirty, true);
    assert.equal(USER_FIELD_SET_VALUE_OPTIONS.shouldValidate, true);
  });

  it('fecha direto com form limpo e sem filhos/grupos', () => {
    assert.equal(
      createMemberCloseNeedsConfirm({
        formDirty: false,
        childrenCount: 0,
        selectedGroupsCount: 0,
      }),
      false
    );
  });

  it('pede confirmação se o form estiver sujo ou houver filhos/grupos', () => {
    assert.equal(
      createMemberCloseNeedsConfirm({
        formDirty: true,
        childrenCount: 0,
        selectedGroupsCount: 0,
      }),
      true
    );
    assert.equal(
      createMemberCloseNeedsConfirm({
        formDirty: false,
        childrenCount: 1,
        selectedGroupsCount: 0,
      }),
      true
    );
    assert.equal(
      createMemberCloseNeedsConfirm({
        formDirty: false,
        childrenCount: 0,
        selectedGroupsCount: 1,
      }),
      true
    );
  });
});
