import {
  collapseGroupName,
  findGroupNameConflict,
  groupNameMatchesSearch,
  normalizeGroupName,
} from '../groupName';

describe('groupName', () => {
  it('collapseGroupName trims and collapses spaces', () => {
    expect(collapseGroupName('  E2E   Louvor  ')).toBe('E2E Louvor');
    expect(collapseGroupName('   ')).toBe('');
  });

  it('normalizeGroupName folds case and accents', () => {
    expect(normalizeGroupName('E2E Louvor')).toBe('e2e louvor');
    expect(normalizeGroupName('e2e louvor')).toBe('e2e louvor');
    expect(normalizeGroupName("E2E B9 Ação d'Ávila")).toBe("e2e b9 acao d'avila");
    expect(normalizeGroupName('  Ação  ')).toBe('acao');
  });

  it('findGroupNameConflict detects case/accent duplicates', () => {
    const existing = [
      { id: '1', name: 'E2E Louvor' },
      { id: '2', name: 'Recepção' },
    ];
    expect(findGroupNameConflict('e2e louvor', existing)?.id).toBe('1');
    expect(findGroupNameConflict('RECEPCAO', existing)?.id).toBe('2');
    expect(findGroupNameConflict('e2e louvor', existing, '1')).toBeUndefined();
    expect(findGroupNameConflict('Novo', existing)).toBeUndefined();
  });

  it('groupNameMatchesSearch ignores accents in needle and haystack', () => {
    expect(groupNameMatchesSearch("E2E B9 Ação d'Ávila", 'acao')).toBe(true);
    expect(groupNameMatchesSearch("E2E B9 Ação d'Ávila", 'Avila')).toBe(true);
    expect(groupNameMatchesSearch("E2E B9 Ação d'Ávila", 'xyz')).toBe(false);
  });
});
