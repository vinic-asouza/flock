import { prepareConvertMemberInsertPayload } from '../convertIntegrationMemberPayload';

describe('prepareConvertMemberInsertPayload', () => {
  const churchId = 'church-convert-1';
  const now = new Date('2026-12-11T12:00:00.000Z');

  const formLikePayload = {
    name: 'Maria Silva',
    birth: '1990-05-20',
    gender: 'Feminino',
    marital_status: 'Solteiro',
    phone: '11999999999',
    whatsapp: '11999999999',
    email: 'maria@igreja.com',
    admission: 'Batismo',
    congregation_id: '11111111-1111-4111-8111-111111111111',
    groups: ['group-1'],
    acknowledgeDuplicates: true,
    communication_consent: true,
    active: true,
    minor_without_own_contact: false,
  };

  it('remove acknowledgeDuplicates e communication_consent do insert (payload do MemberForm)', () => {
    const { acknowledgeDuplicates, insertPayload } = prepareConvertMemberInsertPayload(
      formLikePayload,
      churchId,
      now
    );

    expect(acknowledgeDuplicates).toBe(true);
    expect(insertPayload).not.toHaveProperty('acknowledgeDuplicates');
    expect(insertPayload).not.toHaveProperty('communication_consent');
    expect(insertPayload).not.toHaveProperty('groups');
    expect(insertPayload.communication_consent_at).toBe('2026-12-11T12:00:00.000Z');
    expect(insertPayload.communication_consent_source).toBe('internal');
    expect(insertPayload.church_id).toBe(churchId);
    expect(insertPayload.situation).toBe('ativo');
    expect(insertPayload.active).toBe(true);
    expect(insertPayload.duplicate_review_pending).toBe(false);
    expect(insertPayload.name).toBe('Maria Silva');
  });

  it('sem consentimento deixa communication_consent_at nulo', () => {
    const { insertPayload } = prepareConvertMemberInsertPayload(
      { ...formLikePayload, communication_consent: false, acknowledgeDuplicates: false },
      churchId,
      now
    );

    expect(insertPayload.communication_consent_at).toBeNull();
    expect(insertPayload.communication_consent_source).toBeNull();
  });

  it('acknowledgeDuplicates false quando ausente no form', () => {
    const { name: _n, acknowledgeDuplicates: _a, ...withoutAck } = formLikePayload;
    const { acknowledgeDuplicates } = prepareConvertMemberInsertPayload(
      { ...withoutAck, name: 'João' },
      churchId,
      now
    );
    expect(acknowledgeDuplicates).toBe(false);
  });
});
