import { resolveEmailGreetingName } from '../emailGreeting';

describe('resolveEmailGreetingName', () => {
  it('prefers an explicit name', () => {
    expect(resolveEmailGreetingName('Igreja Alpha', 'user@example.com')).toBe('Igreja Alpha');
  });

  it('does not use the email local part as greeting', () => {
    expect(resolveEmailGreetingName(null, 'flocktester+owner-2026-12-02@example.com')).toBe(
      'usuário'
    );
  });

  it('trims preferred names', () => {
    expect(resolveEmailGreetingName('  Ana  ', 'a@b.com')).toBe('Ana');
  });
});
