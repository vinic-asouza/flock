export type StackedListPosition = 'single' | 'first' | 'middle' | 'last';

/** Classes de borda/radius para listas empilhadas sem gap. */
export const STACKED_LIST_POSITION_CLASSES: Record<StackedListPosition, string> = {
  single: 'rounded-xl border border-primary/10',
  first: 'rounded-t-xl border border-primary/10',
  middle: 'rounded-none border-x border-b border-primary/10',
  last: 'rounded-b-xl border-x border-b border-primary/10',
};

export function getStackedListPosition(
  index: number,
  length: number
): StackedListPosition {
  const isFirst = index === 0;
  const isLast = index === length - 1;
  if (isFirst && isLast) return 'single';
  if (isFirst) return 'first';
  if (isLast) return 'last';
  return 'middle';
}
