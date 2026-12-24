/**
 * Who speaks first in a clue round (Room Opener Bag). It picks `firstPlayerId` and nothing else: the rest of the
 * table follows its seats. Every player of a room opens once before anyone opens again (across games), and nobody
 * opens twice in a row with 3+ players. It only ever sees ids, so it cannot favour or skip a role.
 *
 * The bag lives in this server process (the browser tab for Pass-and-Play). A restart, or a second instance,
 * starts it empty: the draw stays fair, only the memory of who already opened is lost.
 */

export type Pick = (max: number) => number;

export type FirstPlayerResult = {
  roomId: string;
  roundNumber: number;
  firstPlayerId: string;
  remainingPoolCount: number;
  seedUsed: string | null;
};

type RoomOpenerState = {
  openerPool: string[];
  lastOpenerId: string | null;
  /** Everyone already counted, so a newcomer joins the pool without refilling those who already opened. */
  knownIds: string[];
  /** Still waiting from a cycle that ended while they were away; they open before anyone repeats. */
  owedIds: string[];
  /** Answers by `gameId:roundNumber`, so a re-applied action gets the same opener without drawing again. */
  drawn: Map<string, string>;
  touchedAt: number;
};

/** Rooms expire after 12 hours, so anything untouched that long is gone. */
const ROOM_TTL_MS = 12 * 60 * 60_000;

// globalThis: Next may load this module once per route bundle, and they must share one bag.
const cache = globalThis as typeof globalThis & { __undercoverOpeners?: Map<string, RoomOpenerState> };
const rooms = (cache.__undercoverOpeners ??= new Map<string, RoomOpenerState>());

/** Unbiased integer in [0, max) from a 32-bit source, by rejecting the uneven tail. */
function below(max: number, next: () => number): number {
  if (max <= 0) throw new Error("Rentang acak tidak valid.");
  const ceiling = Math.floor(0x1_0000_0000 / max) * max;
  let sample = next();
  while (sample >= ceiling) sample = next();
  return sample % max;
}

export function randomIndex(max: number): number {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) throw new Error("Sumber angka acak aman tidak tersedia.");
  const sample = new Uint32Array(1);
  return below(max, () => cryptoApi.getRandomValues(sample)[0]!);
}

/** Reproducible picks for replay and tests (mulberry32 over a hash of the seed). Not for secrets. */
export function seededPick(seed: string): Pick {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return (max) => below(max, () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return (t ^ (t >>> 14)) >>> 0;
  });
}

function roomState(roomId: string, now: number): RoomOpenerState {
  for (const [id, state] of rooms) if (now - state.touchedAt > ROOM_TTL_MS) rooms.delete(id);
  const state = rooms.get(roomId) ?? { openerPool: [], lastOpenerId: null, knownIds: [], owedIds: [], drawn: new Map<string, string>(), touchedAt: now };
  state.touchedAt = now;
  rooms.set(roomId, state);
  return state;
}

export function selectFirstPlayer({ roomId, gameId, roundNumber, activePlayerIds, seed }: {
  roomId: string;
  gameId: string;
  roundNumber: number;
  /** Players still in the game. */
  activePlayerIds: readonly string[];
  seed?: string;
}): FirstPlayerResult {
  const active = [...new Set(activePlayerIds)];
  if (active.length === 0) throw new Error("Tidak ada pemain aktif untuk dipilih.");
  const state = roomState(roomId, Date.now());
  const result = (firstPlayerId: string): FirstPlayerResult => ({ roomId, roundNumber, firstPlayerId, remainingPoolCount: state.openerPool.length, seedUsed: seed ?? null });
  if (active.length === 1) return result(active[0]!);

  const key = `${gameId}:${roundNumber}`;
  const before = state.drawn.get(key);
  if (before !== undefined && active.includes(before)) return result(before);

  const pick = seed === undefined ? randomIndex : seededPick(seed);
  const newcomers = active.filter((id) => !state.knownIds.includes(id));
  state.knownIds.push(...newcomers);
  state.openerPool.push(...newcomers);
  const returning = state.owedIds.filter((id) => active.includes(id));
  let candidates = returning.length ? returning : state.openerPool.filter((id) => active.includes(id));
  if (candidates.length === 0) {
    // Cycle done for everyone still playing. Whoever is still waiting while away keeps their turn.
    state.owedIds = [...new Set([...state.owedIds, ...state.openerPool])];
    state.openerPool = [...new Set([...state.openerPool, ...active])];
    candidates = active;
  }
  // One uniform draw (a Fisher-Yates step with k = 1); the last opener sits out if anyone else can go.
  const others = active.length >= 3 ? candidates.filter((id) => id !== state.lastOpenerId) : candidates;
  const from = others.length ? others : candidates;
  const firstPlayerId = from[pick(from.length)]!;

  state.openerPool = state.openerPool.filter((id) => id !== firstPlayerId);
  state.owedIds = state.owedIds.filter((id) => id !== firstPlayerId);
  state.lastOpenerId = firstPlayerId;
  state.drawn.set(key, firstPlayerId);
  return result(firstPlayerId);
}

/** Drops a room's bag when the room is closed; idle rooms are also dropped after `ROOM_TTL_MS`. */
export function clearRoomOpenerState(roomId: string): void {
  rooms.delete(roomId);
}
