/**
 * Garante que falha na contagem não deve ser interpretada como igreja cheia (DEV-264).
 * Lógica espelhada em memberImportController.validateImport.
 */
describe('import limit flag when count fails', () => {
  const churchFullFrom = (limitCheck: {
    countSucceeded?: boolean;
    limit: number;
    remaining: number;
  }) =>
    limitCheck.countSucceeded !== false &&
    Number.isFinite(limitCheck.limit) &&
    limitCheck.remaining <= 0;

  it('does not mark church full when member count failed', () => {
    const limitCheck = {
      countSucceeded: false as const,
      limit: 100,
      remaining: 0,
      message: 'Erro ao verificar limite de membros',
    };
    expect(churchFullFrom(limitCheck)).toBe(false);
  });

  it('marks church full when count succeeded and no slots remain', () => {
    const limitCheck = {
      countSucceeded: true as const,
      limit: 100,
      remaining: 0,
    };
    expect(churchFullFrom(limitCheck)).toBe(true);
  });
});