import { validateIntegrationLink } from '../integrationLinkValidator';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

function futureIso(days = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

describe('validateIntegrationLink', () => {
  it('should accept payload with required default_congregation_id', () => {
    const { error, value } = validateIntegrationLink({
      expires_at: futureIso(),
      default_congregation_id: VALID_UUID,
    });

    expect(error).toBeUndefined();
    expect(value.default_congregation_id).toBe(VALID_UUID);
  });

  it('should reject missing default_congregation_id', () => {
    const { error } = validateIntegrationLink({
      expires_at: futureIso(),
    });

    expect(error).toBeDefined();
    expect(error?.details.some((d) => d.message.includes('Congregação'))).toBe(true);
  });

  it('should reject null default_congregation_id', () => {
    const { error } = validateIntegrationLink({
      expires_at: futureIso(),
      default_congregation_id: null as unknown as string,
    });

    expect(error).toBeDefined();
  });

  it('should reject invalid default_congregation_id UUID', () => {
    const { error } = validateIntegrationLink({
      expires_at: futureIso(),
      default_congregation_id: 'not-a-uuid',
    });

    expect(error).toBeDefined();
  });

  it('should reject past expiry with specific message', () => {
    const past = new Date();
    past.setDate(past.getDate() - 1);
    const { error } = validateIntegrationLink({
      expires_at: past.toISOString(),
      default_congregation_id: VALID_UUID,
    });

    expect(error).toBeDefined();
    expect(error?.details[0]?.message).toMatch(/deve ser no futuro/i);
  });

  it('should reject expiry more than 1 year ahead with specific message', () => {
    const far = new Date();
    far.setFullYear(far.getFullYear() + 2);
    const { error } = validateIntegrationLink({
      expires_at: far.toISOString(),
      default_congregation_id: VALID_UUID,
    });

    expect(error).toBeDefined();
    expect(error?.details[0]?.message).toMatch(/mais de 1 ano no futuro/i);
  });
});
