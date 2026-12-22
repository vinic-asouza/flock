import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AUDIT_REMOVED_USER_LABEL,
  resolveAuditPersonLabel,
} from './auditPersonLabel.ts';

describe('resolveAuditPersonLabel', () => {
  it('retorna o nome quando encontrado', () => {
    assert.equal(
      resolveAuditPersonLabel('11111111-1111-4111-8111-111111111111', {
        '11111111-1111-4111-8111-111111111111': 'Maria Silva',
      }),
      'Maria Silva'
    );
  });

  it('nunca devolve UUID cru quando o nome falta', () => {
    const id = '22222222-2222-4222-8222-222222222222';
    assert.equal(resolveAuditPersonLabel(id, {}), AUDIT_REMOVED_USER_LABEL);
    assert.notEqual(resolveAuditPersonLabel(id, {}), id);
  });
});
