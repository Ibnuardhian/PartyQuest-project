/** Votes in display order: real votes first, "tidak memilih" (no target) listed last, otherwise in the given order. */
export function abstainLast<T extends { targetId: string | null }>(votes: readonly T[]): T[] {
  return [...votes.filter((vote) => vote.targetId !== null), ...votes.filter((vote) => vote.targetId === null)];
}
