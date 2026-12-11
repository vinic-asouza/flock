/**
 * Opções de setValue do MemberForm no fluxo de criação.
 * Congregação default não suja o form; campos escolhidos pelo usuário sujam.
 */

export const DEFAULT_CONGREGATION_SET_VALUE_OPTIONS = {
  shouldValidate: true,
  shouldDirty: false,
  shouldTouch: false,
} as const;

export const USER_FIELD_SET_VALUE_OPTIONS = {
  shouldValidate: true,
  shouldDirty: true,
} as const;

/** Confirmação no X do criar: sujo ou com filhos/ministérios selecionados. */
export function createMemberCloseNeedsConfirm(input: {
  formDirty: boolean;
  childrenCount: number;
  selectedGroupsCount: number;
}): boolean {
  return (
    input.formDirty ||
    input.childrenCount > 0 ||
    input.selectedGroupsCount > 0
  );
}
