/**
 * A screen can have several loads in flight at once (an action, the SSE event, the poll), and their answers can arrive
 * out of order. An older answer must never roll the table back: every step forward again would replay its sounds, such
 * as the 8-9 warning heartbeat.
 */

/** True when `next` is an older state of the same session than the one on screen (the phone view is one session). */
export function isOlderSnapshot(next: { stateVersion: number }, current: { stateVersion: number } | null) {
  return current !== null && next.stateVersion < current.stateVersion;
}

type TvSession = { sessionId: string; stateVersion: number } | null | undefined;

/** True when the TV answer holds an older state of the round already on screen; a new round (rematch) always wins. */
export function isOlderTvSession(next: TvSession, current: TvSession) {
  return Boolean(next && current && next.sessionId === current.sessionId && next.stateVersion < current.stateVersion);
}
