import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveAuditPersonLabel } from './auditPersonLabel.ts';
import {
  collectAuditPersonIds,
  fetchMemberNamesByIds,
} from './auditMemberNameLookup.ts';

describe('collectAuditPersonIds', () => {
  it('extrai responsible_id e mentor_id de antes/depois', () => {
    const ids = collectAuditPersonIds([
      {
        changes_before: {
          mentor_id: '11111111-1111-4111-8111-111111111111',
          responsible_id: null,
        },
        changes_after: {
          mentor_id: '22222222-2222-4222-8222-222222222222',
          responsible_id: '33333333-3333-4333-8333-333333333333',
        },
      },
    ]);
    assert.deepEqual(ids.sort(), [
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
    ]);
  });
});

describe('fetchMemberNamesByIds + resolveAuditPersonLabel', () => {
  it('resolve com nome real via lookup por ID (sem listMembers)', async () => {
    const mentorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const map = await fetchMemberNamesByIds([mentorId], async (id) => {
      assert.equal(id, mentorId);
      return { id: mentorId, name: 'Ana Mentora' };
    });

    assert.equal(map[mentorId], 'ANA MENTORA');
    assert.equal(resolveAuditPersonLabel(mentorId, map), 'ANA MENTORA');
  });

  it('não inventa nome quando o fetch falha', async () => {
    const id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const map = await fetchMemberNamesByIds([id], async () => {
      throw new Error('not found');
    });
    assert.deepEqual(map, {});
    assert.equal(resolveAuditPersonLabel(id, map), '(usuário removido)');
  });
});
