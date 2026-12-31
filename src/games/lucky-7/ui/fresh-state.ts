/**
 * The TV polls `/api/rooms/<code>/tv`, whose answers can arrive out of order. An older answer must never rewind
 * the board, but a genuinely new session (the room reopened as a lobby, or a rematch started) must never be
 * mistaken for an older one just because its `stateVersion` resets low.
 */

type TvSession = { sessionId: string; stateVersion: number } | null | undefined;

/** True when the TV answer holds an older state of the round already on screen; a new session always wins. */
export function isOlderTvSession(next: TvSession, current: TvSession) {
  return Boolean(next && current && next.sessionId === current.sessionId && next.stateVersion < current.stateVersion);
}
