import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applySpouseFieldsByMaritalStatus } from './spouseFieldsByMaritalStatus.ts';

describe('applySpouseFieldsByMaritalStatus (FE payload)', () => {
  it('zera cônjuge quando Solteiro', () => {
    const result = applySpouseFieldsByMaritalStatus({
      marital_status: 'Solteiro',
      spouse: 'Maria',
      spouse_is_member: true,
      wedding_date: '2020-01-01',
    });
    assert.equal(result.spouse, null);
    assert.equal(result.spouse_is_member, null);
    assert.equal(result.wedding_date, null);
  });

  it('mantém cônjuge quando Casado', () => {
    const result = applySpouseFieldsByMaritalStatus({
      marital_status: 'Casado',
      spouse: 'Maria',
      spouse_is_member: true,
      wedding_date: '2020-01-01',
    });
    assert.equal(result.spouse, 'Maria');
    assert.equal(result.spouse_is_member, true);
    assert.equal(result.wedding_date, '2020-01-01');
  });
});
