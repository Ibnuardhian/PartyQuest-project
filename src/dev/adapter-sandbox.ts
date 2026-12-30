import { OnlineGameError, type OnlineGameServer, type StoredSession } from "@/games/online-game";

/**
 * Dev sandbox for any online game (docs: /dev). It runs a game's `OnlineGameServer` adapter in the browser the way
 * the session API routes do, with fake members, so the game's own screens can be tried without a room, a database,
 * or several phones. Pure functions over a value; nothing here talks to the server.
 *
 * Adding a game to the sandbox needs no code here: register its adapter and screen in `src/games/dev-registry.ts`.
 */

export const DEV_NAMES = ["Ayu", "Budi", "Citra", "Dimas", "Eka", "Fajar", "Gita", "Hadi", "Indah", "Joko", "Kiki", "Lina", "Maya", "Nando", "Okta", "Putri"] as const;
/** UUID-shaped, because the games' intent schemas validate player ids as UUIDs. */
export const devUserId = (index: number) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
export const DEV_HOST_ID = devUserId(0);
const FINISHED_PHASES = new Set(["finished", "GAME_OVER"]);

export interface AdapterSandbox {
  game: OnlineGameServer;
  members: Array<{ userId: string; displayName: string }>;
  settings: unknown;
  publicState: NonNullable<ReturnType<OnlineGameServer["advance"]>>["publicState"];
  secretState: unknown;
  version: number;
  /** Milliseconds added to the real clock, so time-based phases can be fast-forwarded. */
  clockOffset: number;
}

export interface DevError { status: number; code: string; message: string }

const asError = (cause: unknown): DevError => cause instanceof OnlineGameError
  ? { status: cause.status, code: cause.code, message: cause.message }
  : { status: 500, code: "dev_error", message: cause instanceof Error ? cause.message : "Aksi gagal." };

export function createAdapterSandbox(game: OnlineGameServer, playerCount: number, settingsInput?: unknown): AdapterSandbox | DevError {
  const count = Math.max(game.minPlayers, Math.min(game.maxPlayers, Math.round(playerCount)));
  const members = Array.from({ length: count }, (_, index) => ({ userId: devUserId(index), displayName: DEV_NAMES[index]! }));
  try {
    const settings = game.parseSettings(settingsInput ?? game.defaultSettings?.() ?? {});
    const round = game.createRound(members, settings);
    return { game, members, settings, publicState: round.publicState, secretState: round.secretState, version: 1, clockOffset: 0 };
  } catch (cause) {
    return asError(cause);
  }
}

export const isDevError = (value: object): value is DevError => "code" in value;

const nowOf = (sandbox: AdapterSandbox) => Date.now() + sandbox.clockOffset;
const stored = (sandbox: AdapterSandbox): StoredSession => ({ publicState: sandbox.publicState, secretState: sandbox.secretState, settings: sandbox.settings });
const viewerOf = (userId: string) => ({ userId, isHost: userId === DEV_HOST_ID });
export const isFinished = (sandbox: AdapterSandbox) => FINISHED_PHASES.has(sandbox.publicState.phase);

/** Server-time housekeeping, as the real view route does before it answers. Returns the same value when nothing is due. */
export function advanceTime(sandbox: AdapterSandbox): AdapterSandbox {
  if (isFinished(sandbox)) return sandbox;
  // Every sandbox member counts as seen right now (the bench has no offline players).
  const now = nowOf(sandbox);
  const next = sandbox.game.advance(stored(sandbox), now, { lastSeenAt: Object.fromEntries(sandbox.members.map((member) => [member.userId, now])) });
  return next ? { ...sandbox, publicState: next.publicState, secretState: next.secretState ?? sandbox.secretState, version: sandbox.version + 1 } : sandbox;
}

/** Moves the sandbox clock forward and lets deadlines that pass fire (several phases may pass at once). */
export function skipTime(sandbox: AdapterSandbox, seconds: number): AdapterSandbox {
  let current: AdapterSandbox = { ...sandbox, clockOffset: sandbox.clockOffset + seconds * 1000 };
  for (let index = 0; index < 20; index += 1) {
    const next = advanceTime(current);
    if (next === current) break;
    current = next;
  }
  return current;
}

/** What the session view route would answer for this viewer (the platform fields plus the game's own view). */
export function sessionView(sandbox: AdapterSandbox, viewerId: string, options: { tvConnected?: boolean } = {}): { data: Record<string, unknown> } | { error: DevError } {
  const view = sandbox.game.view(stored(sandbox), viewerOf(viewerId));
  if (!view) return { error: { status: 403, code: "not_a_player", message: "Kamu tidak memiliki kursi di permainan ini." } };
  return { data: { sessionId: "dev", roomId: "dev", roomCode: "DEV", gameKey: sandbox.game.key, stateVersion: sandbox.version, status: isFinished(sandbox) ? "finished" : "in_progress", serverNow: nowOf(sandbox), tvConnected: options.tvConnected ?? false, ...view } };
}

/** Applies an intent the way the actions route does. */
export function act(sandbox: AdapterSandbox, viewerId: string, intent: Record<string, unknown>, expectedVersion?: number): { sandbox: AdapterSandbox; data?: Record<string, unknown>; error?: DevError } {
  if (isFinished(sandbox)) return { sandbox, error: { status: 409, code: "session_finished", message: "Permainan ini sudah selesai." } };
  const retryable = sandbox.game.retryOnConflict?.(intent) ?? false;
  if (!retryable && expectedVersion !== undefined && expectedVersion !== sandbox.version) return { sandbox, error: { status: 409, code: "version_conflict", message: "State permainan sudah berubah. Segarkan permainan." } };
  try {
    const next = sandbox.game.applyIntent(stored(sandbox), intent, { ...viewerOf(viewerId), now: nowOf(sandbox), onlineUserIds: sandbox.members.map((member) => member.userId) });
    const updated: AdapterSandbox = { ...sandbox, publicState: next.publicState, secretState: next.secretState ?? sandbox.secretState, version: sandbox.version + 1 };
    return { sandbox: updated, data: { stateVersion: updated.version, ...(updated.game.view(stored(updated), viewerOf(viewerId)) ?? {}) } };
  } catch (cause) {
    return { sandbox, error: asError(cause) };
  }
}

/** The shared-screen data the TV route would answer (only for games that have a public view). */
export function tvPayload(sandbox: AdapterSandbox) {
  const publicView = sandbox.game.publicView;
  const status = isFinished(sandbox) ? "finished" : "in_progress";
  return {
    room: { code: "DEV", status, gameKey: sandbox.game.key, minPlayers: sandbox.game.minPlayers, maxPlayers: sandbox.members.length },
    members: sandbox.members.map((member, index) => ({ name: member.displayName, online: true, ready: false, color: null, isHost: index === 0 })),
    session: publicView ? { sessionId: "dev", stateVersion: sandbox.version, status, view: publicView(stored(sandbox)) } : null,
    serverNow: nowOf(sandbox),
  };
}

// ---------- scenarios ----------

/** A game's ready-made situation for testers: it starts from a fresh round and returns it rigged. */
export interface DevScenario {
  name: string;
  /** Heading it is listed under in the sidebar. */
  group?: string;
  /** Player count and settings (merged over the bench's) the situation needs; otherwise the bench's own are used. */
  players?: number;
  settings?: Record<string, unknown>;
  build: (fresh: AdapterSandbox) => { sandbox: AdapterSandbox; viewerId: string };
}

export function playScenario(game: OnlineGameServer, playerCount: number, settings: unknown, scenario: DevScenario): { sandbox: AdapterSandbox; viewerId: string } | DevError {
  const fresh = createAdapterSandbox(game, scenario.players ?? playerCount, { ...(settings as object), ...scenario.settings });
  if (isDevError(fresh)) return fresh;
  try {
    return scenario.build(fresh);
  } catch (cause) {
    return asError(cause);
  }
}

/** `act` for scenario steps: a refused move means the scenario is wrong, so it throws. */
export function mustAct(sandbox: AdapterSandbox, viewerId: string, intent: Record<string, unknown>): AdapterSandbox {
  const result = act(sandbox, viewerId, intent);
  if (result.error) throw new OnlineGameError(result.error.status, result.error.code, result.error.message);
  return result.sandbox;
}

// ---------- bots ----------

export interface DevBotMove { userId: string; intent: Record<string, unknown> }

/** A game's stand-in players: what the other members would do right now. Moves the rules refuse are simply ignored. */
export type DevBots = (sandbox: AdapterSandbox, options: { exceptId: string | null }) => DevBotMove[];

/** Plays every move the bots offer; returns the sandbox after the ones the rules accepted. */
export function runBots(sandbox: AdapterSandbox, bots: DevBots, exceptId: string | null): AdapterSandbox {
  let current = sandbox;
  for (const move of bots(sandbox, { exceptId })) current = act(current, move.userId, move.intent).sandbox;
  return current;
}

/**
 * One run-through step: the bots play (the viewer too unless `exceptId` is set); when that changes nothing, time
 * moves on so deadline-driven phases (clue windows, timers) end by themselves.
 */
export function stepBots(sandbox: AdapterSandbox, bots: DevBots, exceptId: string | null, skipSeconds = 30): AdapterSandbox {
  if (isFinished(sandbox)) return sandbox;
  const offered = bots(sandbox, { exceptId }).length > 0;
  const played = runBots(sandbox, bots, exceptId);
  // Moves that were offered and refused are waiting on a short hold (Nine Lives REVERSE): step over it, not 30 s.
  return played.version === sandbox.version ? skipTime(sandbox, offered ? Math.min(skipSeconds, 3) : skipSeconds) : played;
}
