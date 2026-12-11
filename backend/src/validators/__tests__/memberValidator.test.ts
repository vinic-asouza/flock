import { validateMember } from '../memberValidator';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

const validMember = {
  name: 'João Silva',
  birth: '1990-01-15',
  gender: 'Masculino',
  marital_status: 'Solteiro',
  address: 'Rua das Flores',
  city: 'São Paulo',
  state: 'SP',
  admission: 'Batismo',
  admission_date: '2020-05-10',
  congregation_id: VALID_UUID,
  active: true,
  phone: '(11) 98888-7777',
};

const adultWithoutContact = {
  name: 'João Silva',
  birth: '1990-01-15',
  gender: 'Masculino',
  marital_status: 'Solteiro',
  address: 'Rua das Flores',
  city: 'São Paulo',
  state: 'SP',
  admission: 'Batismo',
  admission_date: '2020-05-10',
  congregation_id: VALID_UUID,
  active: true,
};

describe('validateMember ecclesiastical questionnaire', () => {
  it('accepts a member payload without questionnaire fields', () => {
    const { error } = validateMember(validMember as never);
    expect(error).toBeUndefined();
  });

  it('rejects years_evangelical on member payload', () => {
    const { error } = validateMember({
      ...validMember,
      years_evangelical: '10',
    } as never);
    expect(error).toBeDefined();
  });

  it('rejects baptism_type on member payload', () => {
    const { error } = validateMember({
      ...validMember,
      baptism_type: 'catolica',
    } as never);
    expect(error).toBeDefined();
  });

  it('rejects sunday_attendance on member payload', () => {
    const { error } = validateMember({
      ...validMember,
      sunday_attendance: 'regularmente',
    } as never);
    expect(error).toBeDefined();
  });
});

describe('validateMember contact and gender', () => {
  it.each(['create', 'update'] as const)('rejects Não informado on %s', (mode) => {
    const { error } = validateMember({
      ...validMember,
      gender: 'Não informado',
    } as never, { mode });
    expect(error?.details.map((detail) => detail.message).join(' ')).toContain('Masculino ou Feminino');
  });

  it('requires phone or WhatsApp on create for adults', () => {
    const withoutContact = validateMember(adultWithoutContact as never, { mode: 'create' });
    expect(withoutContact.error?.details.map((detail) => detail.message).join(' ')).toContain(
      'telefone ou WhatsApp'
    );
  });

  it('rejects adult create with only email (email does not satisfy)', () => {
    const { error } = validateMember({
      ...adultWithoutContact,
      email: 'ana@igreja.com',
    } as never, { mode: 'create' });
    expect(error?.details.map((detail) => detail.message).join(' ')).toContain('telefone ou WhatsApp');
  });

  it('accepts adult create with phone', () => {
    const { error } = validateMember(validMember as never, { mode: 'create' });
    expect(error).toBeUndefined();
  });

  it('accepts adult create with whatsapp', () => {
    const { error } = validateMember({
      ...adultWithoutContact,
      whatsapp: '(11) 98888-7777',
    } as never, { mode: 'create' });
    expect(error).toBeUndefined();
  });

  it('allows minor create without phone or WhatsApp', () => {
    const { error } = validateMember({
      ...adultWithoutContact,
      birth: '2015-06-01',
    } as never, { mode: 'create' });
    expect(error).toBeUndefined();
  });

  it('does not bypass adult contact with minor_without_own_contact', () => {
    const { error } = validateMember({
      ...adultWithoutContact,
      minor_without_own_contact: true,
    } as never, { mode: 'create' });
    expect(error?.details.map((detail) => detail.message).join(' ')).toContain('telefone ou WhatsApp');
  });

  it('requires phone or WhatsApp on update for adults', () => {
    const { error } = validateMember(adultWithoutContact as never, { mode: 'update' });
    expect(error?.details.map((detail) => detail.message).join(' ')).toContain('telefone ou WhatsApp');
  });

  it('does not require contact on import', () => {
    const { error } = validateMember(adultWithoutContact as never, { mode: 'import' });
    expect(error).toBeUndefined();
  });

  it('accepts situation fields injected by CSV import', () => {
    const { error } = validateMember({
      ...adultWithoutContact,
      situation: 'ativo',
      situation_changed_at: new Date().toISOString(),
    } as never, { mode: 'import' });
    expect(error).toBeUndefined();
  });

  it('keeps the phone validation message', () => {
    const { error } = validateMember({
      ...validMember,
      phone: '123',
    } as never, { mode: 'create' });
    expect(error?.details.map((detail) => detail.message).join(' ')).toContain('Telefone inválido');
  });
});
