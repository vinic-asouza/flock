import {
  applySpouseFieldsByMaritalStatus,
  isSpouseAllowedMaritalStatus,
} from '../spouseFieldsByMaritalStatus';

describe('spouseFieldsByMaritalStatus', () => {
  it('reconhece Casado e União Estável', () => {
    expect(isSpouseAllowedMaritalStatus('Casado')).toBe(true);
    expect(isSpouseAllowedMaritalStatus('União Estável')).toBe(true);
    expect(isSpouseAllowedMaritalStatus('Solteiro')).toBe(false);
  });

  describe('criar com Solteiro e cônjuge enviado', () => {
    it('zera spouse, spouse_is_member e wedding_date', () => {
      const result = applySpouseFieldsByMaritalStatus({
        name: 'João Silva',
        marital_status: 'Solteiro',
        spouse: 'Maria Souza',
        spouse_is_member: true,
        wedding_date: '2020-01-15',
        city: 'São Paulo',
      });

      expect(result).toEqual({
        name: 'João Silva',
        marital_status: 'Solteiro',
        spouse: null,
        spouse_is_member: null,
        wedding_date: null,
        city: 'São Paulo',
      });
    });
  });

  describe('editar com Solteiro e cônjuge enviado (form sujo / shouldUnregister false)', () => {
    it('zera dados de cônjuge mesmo quando o cliente ainda manda o valor antigo', () => {
      const result = applySpouseFieldsByMaritalStatus({
        marital_status: 'Solteiro',
        spouse: 'Cônjuge Antigo',
        spouse_is_member: false,
        wedding_date: '2018-05-20',
      });

      expect(result.spouse).toBeNull();
      expect(result.spouse_is_member).toBeNull();
      expect(result.wedding_date).toBeNull();
      expect(result.marital_status).toBe('Solteiro');
    });
  });

  describe('Casado mantém cônjuge', () => {
    it('preserva spouse e flags no create/update', () => {
      const payload = {
        marital_status: 'Casado',
        spouse: 'Ana Lima',
        spouse_is_member: true,
        wedding_date: '2019-03-10',
      };
      const result = applySpouseFieldsByMaritalStatus(payload);

      expect(result).toEqual(payload);
      expect(result).not.toBe(payload);
    });
  });

  describe('União Estável mantém cônjuge', () => {
    it('preserva spouse', () => {
      const result = applySpouseFieldsByMaritalStatus({
        marital_status: 'União Estável',
        spouse: 'Pedro',
        spouse_is_member: false,
        wedding_date: '2021-08-01',
      });

      expect(result.spouse).toBe('Pedro');
      expect(result.spouse_is_member).toBe(false);
      expect(result.wedding_date).toBe('2021-08-01');
    });
  });

  it('não altera payload parcial sem marital_status', () => {
    const payload = { spouse: 'Maria', name: 'João' };
    expect(applySpouseFieldsByMaritalStatus(payload)).toBe(payload);
  });
});
