import {
  PENDING_REGISTRATIONS_CAP,
  buildPendingPayload,
  mergeApprovalPayload,
} from '../pendingRegistration';

describe('pendingRegistration', () => {
  describe('buildPendingPayload', () => {
    it('mantém groups/consent explícitos, remove campos de controle e força a congregação do link', () => {
      const payload = buildPendingPayload(
        {
          name: '  Maria   Silva ',
          birth: '2000-01-01',
          active: false,
          situation: 'falecido',
          acknowledgeDuplicates: true,
          congregation_id: 'outra-congregacao',
        },
        { congregationId: 'cong-link', groups: ['g1', '', 42, 'g2'], communicationConsent: 1 }
      );

      expect(payload.name).toBe('Maria Silva');
      expect(payload.congregation_id).toBe('cong-link');
      expect(payload.groups).toEqual(['g1', 'g2']);
      expect(payload.communication_consent).toBe(true);
      expect(payload).not.toHaveProperty('active');
      expect(payload).not.toHaveProperty('situation');
      expect(payload).not.toHaveProperty('acknowledgeDuplicates');
    });

    it('trata ausência de groups e consentimento', () => {
      const payload = buildPendingPayload(
        { name: 'João', birth: '1990-02-02' },
        { congregationId: 'c1', groups: undefined, communicationConsent: undefined }
      );
      expect(payload.groups).toEqual([]);
      expect(payload.communication_consent).toBe(false);
    });
  });

  describe('mergeApprovalPayload', () => {
    const original = {
      name: 'Maria',
      birth: '2000-01-01',
      congregation_id: 'c1',
      groups: ['g1'],
      communication_consent: true,
      phone: '11999999999',
    };

    it('sem override devolve o original', () => {
      const merged = mergeApprovalPayload(original, null);
      expect(merged).toMatchObject(original);
    });

    it('aplica edição do aprovador, mas ignora campos protegidos', () => {
      const merged = mergeApprovalPayload(original, {
        name: 'Maria Souza',
        church_id: 'hack',
        id: 'hack',
        communication_consent_source: 'internal',
        duplicate_review_pending: false,
      });
      expect(merged.name).toBe('Maria Souza');
      expect(merged).not.toHaveProperty('church_id');
      expect(merged).not.toHaveProperty('id');
      expect(merged).not.toHaveProperty('communication_consent_source');
      expect(merged).not.toHaveProperty('duplicate_review_pending');
    });

    it('aprovador pode revogar, mas nunca conceder consentimento', () => {
      expect(
        mergeApprovalPayload(original, { communication_consent: false }).communication_consent
      ).toBe(false);
      expect(
        mergeApprovalPayload({ ...original, communication_consent: false }, {
          communication_consent: true,
        }).communication_consent
      ).toBe(false);
      expect(mergeApprovalPayload(original, {}).communication_consent).toBe(true);
    });

    it('normaliza groups vindos do override', () => {
      const merged = mergeApprovalPayload(original, { groups: ['g2', null, ''] as unknown as string[] });
      expect(merged.groups).toEqual(['g2']);
    });
  });

  it('expõe teto da fila', () => {
    expect(PENDING_REGISTRATIONS_CAP).toBe(200);
  });
});
