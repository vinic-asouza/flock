import { resolveEmailGreetingName } from '../emailGreeting';

describe('resolveEmailGreetingName', () => {
  it('prefers an explicit name', () => {
    expect(resolveEmailGreetingName('Igreja Alpha', 'user@example.com')).toBe('Igreja Alpha');
  });

  it('does not use the email local part as greeting', () => {
    expect(resolveEmailGreetingName(null, 'flocktester+owner-2026-12-02@example.com')).toBe(
      'Usuário'
    );
  });

  it('trims preferred names', () => {
    expect(resolveEmailGreetingName('  Ana  ', 'a@b.com')).toBe('Ana');
  });

  it('capitalizes the fallback Usuário', () => {
    expect(resolveEmailGreetingName(undefined, 'x@y.com')).toBe('Usuário');
    expect(resolveEmailGreetingName('   ', 'x@y.com')).toBe('Usuário');
  });
});
