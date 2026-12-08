import { CLASSIC_ROLES, NIGHT_ORDER, type ClassicAction, type ClassicGameState, type ClassicPhase, type ClassicRole, type NightRole } from "@/games/werewolf/contract";
import { activeNightRole, advanceClassic, applyClassicAction, createClassicGame, turnRoles } from "@/games/werewolf/engine/classic/engine";
import { validateClassicSettings } from "@/games/werewolf/engine/classic/settings";
import { isDoubleAttackNight, isHuntingNight, isPackRole } from "@/games/werewolf/engine/classic/resolve";
import { CLASSIC_ROLE_INFO, recommendedAdvancedComposition, recommendedComposition } from "@/games/werewolf/roles";
import { buildPlayerView, buildPublicView } from "@/games/werewolf/server/view";
import { roleName, type WerewolfSnapshot } from "@/games/werewolf/ui/labels";

/**
 * Dev sandbox for hands-on testing (docs: /dev/werewolf). It runs the real Classic engine in the browser with
 * bots standing in for the other players, so every screen and the whole game flow can be tried without a room,
 * a database, or several phones. Pure functions over a state value; nothing here talks to the server.
 */

export const SANDBOX_NAMES = ["Ayu", "Budi", "Citra", "Dimas", "Eka", "Fajar", "Gita", "Hadi", "Indah", "Joko", "Kiki", "Lina", "Maya", "Nando", "Okta", "Putri"] as const;
export const HOST_ID = "p1";

export interface SandboxOptions {
  playerCount: number;
  advanced: boolean;
  /** Werewolves attack on the first night (off by default, like a real room). */
  firstNightKill?: boolean;
  /** Role dealt to the viewer (p1); "RANDOM" leaves the shuffle alone. */
  viewerRole: ClassicRole | "RANDOM";
  /** Seed for a repeatable shuffle and bot choices. */
  seed: number;
}

export interface Sandbox {
  state: ClassicGameState;
  /** Bumped on every change, so screens can tell snapshots apart (like the server's stateVersion). */
  version: number;
  seed: number;
  /** Random stream for bot choices; advances as bots act. */
  cursor: number;
}

function mulberry32(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const playerIdOf = (index: number) => `p${index + 1}`;

export function createSandbox(options: SandboxOptions, now = Date.now()): Sandbox {
  const count = Math.max(5, Math.min(16, Math.round(options.playerCount)));
  const players = Array.from({ length: count }, (_, index) => ({ id: playerIdOf(index), name: SANDBOX_NAMES[index]! }));
  const roles = options.advanced ? recommendedAdvancedComposition(count) : recommendedComposition(count);
  const state = createClassicGame(players, { roles, deadRevealMode: "SPECTATOR_REVEAL", nightTurnSeconds: 15, dayDiscussionSeconds: 180, advanced: options.advanced, firstNightKill: options.firstNightKill ?? false }, { now, random: mulberry32(options.seed) });
  if (options.viewerRole !== "RANDOM") giveRole(state, HOST_ID, options.viewerRole);
  return { state, version: 1, seed: options.seed, cursor: 0 };
}

/**
 * Dev only: deals exactly the roles in `assignments` (player id -> role), so a situation can be set up on purpose.
 * The deck is rebuilt from the plot and checked with the real settings rules (copies per role, at least one hunting
 * wolf, the pack smaller than the rest), so an impossible table comes back as an error message instead of a broken game.
 */
export function plotSandbox(options: Omit<SandboxOptions, "viewerRole">, assignments: Record<string, ClassicRole>, now = Date.now()): { sandbox: Sandbox } | { error: string } {
  const base = createSandbox({ ...options, viewerRole: "RANDOM" }, now);
  const counts: Partial<Record<ClassicRole, number>> = {};
  for (const player of base.state.public.players) {
    const role = assignments[player.id];
    if (!role) return { error: `${player.name} belum diberi role.` };
    counts[role] = (counts[role] ?? 0) + 1;
  }
  try {
    const settings = validateClassicSettings({ ...base.state.settings, roles: counts, advanced: true }, base.state.public.players.length);
    base.state.settings = { ...base.state.settings, roles: settings.roles, advanced: true };
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : "Susunan role tidak valid." };
  }
  for (const player of base.state.public.players) {
    base.state.secret.roles[player.id] = assignments[player.id]!;
    base.state.secret.originalRoles[player.id] = assignments[player.id]!;
  }
  return { sandbox: base };
}

/**
 * Dev only: one change in the plot table. Picking a role that is already at its copy limit (Seer, Guardian Angel,
 * a fourth Werewolf...) swaps it: one current holder takes over this player's old role, so the table stays legal
 * instead of being rejected later with "maksimal 1".
 */
export function plotPick(assignments: Readonly<Record<string, ClassicRole>>, playerId: string, role: ClassicRole): Record<string, ClassicRole> {
  const next = { ...assignments };
  const previous = next[playerId];
  if (!previous || previous === role) return next;
  const holders = Object.keys(next).filter((id) => id !== playerId && next[id] === role);
  next[playerId] = role;
  if (holders.length >= CLASSIC_ROLE_INFO[role].max) next[holders[holders.length - 1]!] = previous;
  return next;
}

/** Dev only: hands `role` to a player by swapping with its holder, or by overwriting when nobody holds it. */
function giveRole(state: ClassicGameState, playerId: string, role: ClassicRole) {
  const secret = state.secret;
  const current = secret.roles[playerId]!;
  if (current === role) return;
  const holder = Object.entries(secret.roles).find(([id, value]) => id !== playerId && value === role)?.[0];
  if (holder) {
    secret.roles[holder] = current;
    secret.originalRoles[holder] = current;
  } else {
    // The deck changes: keep the public composition and the night queue in step with what was dealt.
    const counts = state.settings.roles;
    counts[current] = (counts[current] ?? 1) - 1;
    if (counts[current] === 0) delete counts[current];
    counts[role] = (counts[role] ?? 0) + 1;
  }
  secret.roles[playerId] = role;
  secret.originalRoles[playerId] = role;
}

const live = (state: ClassicGameState) => state.public.players.filter((player) => player.alive);

export type BotStyle = "random" | "tie";

/** What the other players would do right now (one action per player who still has something to do). */
export function botMoves(sandbox: Sandbox, options: { exceptId?: string | null; style?: BotStyle } = {}): Array<[string, ClassicAction]> {
  const { state } = sandbox;
  const random = mulberry32(sandbox.seed + sandbox.cursor * 7919);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const pub = state.public;
  const moves: Array<[string, ClassicAction]> = [];
  const skip = (id: string) => options.exceptId === id;
  // The pack agrees on its victim: every wolf draws from the same stream this night.
  const shared = <T,>(items: readonly T[], offset = 0) => items[Math.floor(mulberry32(sandbox.seed * 31 + state.public.nightNumber * 977 + offset)() * items.length)];

  switch (pub.phase) {
    case "ROLE_REVEAL":
      for (const player of live(state)) if (!pub.readyPlayerIds.includes(player.id) && !skip(player.id)) moves.push([player.id, { type: "ready" }]);
      break;
    case "NIGHT_TURN": {
      const turn = activeNightRole(state);
      if (!turn) break;
      const acted = new Set(state.secret.night.actedPlayerIds);
      const holders = live(state).filter((player) => turnRoles(turn).includes(state.secret.roles[player.id]!) && !acted.has(player.id) && !skip(player.id));
      for (const holder of holders) {
        const move = nightMove(state, turn, holder.id, pick, shared);
        if (move) moves.push([holder.id, move]);
      }
      break;
    }
    case "OPEN_VOTING":
    case "TIE_REVOTE": {
      const voters = live(state).filter((player) => player.canVote && !pub.votedPlayerIds.includes(player.id) && !skip(player.id));
      const targets = live(state).filter((player) => pub.phase === "OPEN_VOTING" || pub.tiedPlayerIds.includes(player.id));
      if (options.style === "tie" && pub.phase === "OPEN_VOTING") {
        // Two players receive the same number of votes, so the vote ends in a tie.
        const [a, b] = targets;
        let flip = 0;
        const crowd = voters.filter((voter) => voter.id !== a?.id && voter.id !== b?.id);
        const even = crowd.length % 2 === 0;
        for (const voter of voters) {
          if (!a || !b) break;
          if (voter.id === a.id) moves.push([voter.id, { type: "vote", targetId: b.id }]);
          else if (voter.id === b.id) moves.push([voter.id, { type: "vote", targetId: a.id }]);
          else if (!even && voter.id === crowd.at(-1)?.id) moves.push([voter.id, { type: "vote", targetId: null }]);
          else moves.push([voter.id, { type: "vote", targetId: (flip++ % 2 === 0 ? a : b).id }]);
        }
        break;
      }
      for (const voter of voters) {
        const choices = targets.filter((target) => target.id !== voter.id);
        moves.push([voter.id, { type: "vote", targetId: choices.length === 0 || random() < 0.08 ? null : pick(choices)!.id }]);
      }
      break;
    }
    case "HUNTER_REVENGE": {
      const hunter = pub.hunterQueue[0];
      if (hunter && !skip(hunter)) {
        const choices = live(state).filter((player) => player.id !== hunter);
        if (choices.length > 0) moves.push([hunter, { type: "hunter-shot", targetId: pick(choices)!.id }]);
      }
      break;
    }
    default:
      break;
  }
  return moves;
}

function nightMove(state: ClassicGameState, turn: NightRole, actorId: string, pick: <T>(items: readonly T[]) => T | undefined, shared: <T>(items: readonly T[], offset?: number) => T | undefined): ClassicAction | null {
  const roles = state.secret.roles;
  const others = live(state).filter((player) => player.id !== actorId);
  const target = (items = others) => pick(items)?.id;
  const night = (actionType: Extract<ClassicAction, { type: "night-action" }>["actionType"], targetId?: string): ClassicAction => ({ type: "night-action", actionType, targetId });
  switch (turn) {
    case "WEREWOLF": {
      if (state.secret.werewolvesDiseased || !isHuntingNight(state)) return null;
      const prey = others.filter((player) => !isPackRole(roles[player.id]!));
      const first = shared(prey)?.id ?? null;
      const second = isDoubleAttackNight(state) ? shared(prey.filter((player) => player.id !== first), 1)?.id ?? null : undefined;
      return { type: "wolf-target", targetId: first, ...(second !== undefined ? { secondTargetId: second } : {}) };
    }
    case "DOCTOR": return night("DOCTOR_PROTECT", target(live(state).filter((player) => player.id !== state.secret.doctorLastTarget)));
    case "SEER": return night("SEER_INSPECT", target());
    case "SORCERER": return night("SORCERER_INSPECT", target());
    case "SPELLCASTER": return night("SPELLCASTER_SILENCE", target());
    case "VAMPIRE": return night("VAMPIRE_BITE", target());
    case "DIRE_WOLF": return state.secret.direBond ? null : night("DIRE_PARTNER", target());
    case "CUPID": {
      const [first, second] = [target(), target()];
      const two = live(state).slice(0, 2);
      return { type: "night-action", actionType: "CUPID_LINK", targetId: first === second ? two[0]?.id : first, secondaryTargetId: first === second ? two[1]?.id : second };
    }
    case "WITCH": return { type: "night-action", actionType: "SKIP" };
    case "MASON": return null;
  }
}

function withVersion(sandbox: Sandbox, state: ClassicGameState): Sandbox {
  return { ...sandbox, state, version: sandbox.version + 1, cursor: sandbox.cursor + 1 };
}

/** Plays a player's action; returns the new sandbox, or the rule error the engine raised. */
export function perform(sandbox: Sandbox, playerId: string, action: ClassicAction, now = Date.now()): { sandbox: Sandbox; error: string | null } {
  try {
    const state = applyClassicAction(sandbox.state, { playerId, isHost: playerId === HOST_ID }, action, { now });
    return { sandbox: withVersion(sandbox, state), error: null };
  } catch (cause) {
    return { sandbox, error: cause instanceof Error ? cause.message : "Aksi ditolak." };
  }
}

/**
 * Pauses time by pushing every running deadline forward: calling this each moment while paused keeps the
 * countdowns on the screens frozen, and the game continues from the same point when it resumes.
 */
export function shiftClock(sandbox: Sandbox, ms: number): Sandbox {
  const pub = sandbox.state.public;
  const move = (iso: string | null) => (iso ? new Date(Date.parse(iso) + ms).toISOString() : iso);
  return { ...sandbox, state: { ...sandbox.state, public: { ...pub, phaseDeadlineAt: move(pub.phaseDeadlineAt), actionStartsAt: move(pub.actionStartsAt), overtimeEndsAt: move(pub.overtimeEndsAt) } } };
}

/** Server-time housekeeping: moves on when a phase deadline has passed (null when nothing is due). */
export function tick(sandbox: Sandbox, now = Date.now()): Sandbox | null {
  const next = advanceClassic(sandbox.state, now);
  return next ? withVersion(sandbox, next) : null;
}

/** Lets the bots act, ignoring moves the rules refuse. */
export function runBots(sandbox: Sandbox, options: { exceptId?: string | null; style?: BotStyle } = {}, now = Date.now()): Sandbox {
  let current = sandbox;
  for (const [playerId, action] of botMoves(sandbox, options)) current = perform(current, playerId, action, now).sandbox;
  return current;
}

/** One step: bots act, then the host skips ahead (what "Paksa lanjut" does). Returns the same sandbox once the game is over. */
export function step(sandbox: Sandbox, options: { exceptId?: string | null; style?: BotStyle } = {}, now = Date.now()): Sandbox {
  if (sandbox.state.public.phase === "GAME_OVER") return sandbox;
  const acted = runBots(sandbox, options, now);
  const phaseBefore = acted.state.public.phase;
  if (phaseBefore === "GAME_OVER") return acted;
  // Bots may already have moved the game on (everyone voted, everyone ready); only skip when it is still waiting.
  if (acted.version !== sandbox.version && phaseChanged(sandbox, acted)) return acted;
  return perform(acted, HOST_ID, { type: "force-advance" }, now).sandbox;
}

function phaseChanged(before: Sandbox, after: Sandbox) {
  const a = before.state.public;
  const b = after.state.public;
  return a.phase !== b.phase || a.nightTurnIndex !== b.nightTurnIndex || a.nightNumber !== b.nightNumber;
}

export type JumpTarget = { phase: ClassicPhase; role?: NightRole };

export const JUMP_PHASES: Array<{ label: string; target: JumpTarget }> = [
  { label: "Pembagian role", target: { phase: "ROLE_REVEAL" } },
  { label: "Intro malam", target: { phase: "NIGHT_INTRO" } },
  // Each night turn (only reached when that role is in the game).
  ...NIGHT_ORDER.map((role) => ({ label: `Giliran ${roleName(role)}`, target: { phase: "NIGHT_TURN", role } as JumpTarget })),
  { label: "Diskusi siang", target: { phase: "DAY_DISCUSSION" } },
  { label: "Voting", target: { phase: "OPEN_VOTING" } },
  { label: "Pembelaan seri", target: { phase: "TIE_DEFENSE" } },
  { label: "Voting ulang", target: { phase: "TIE_REVOTE" } },
  { label: "Tembakan Hunter", target: { phase: "HUNTER_REVENGE" } },
  { label: "Game selesai", target: { phase: "GAME_OVER" } },
];

const reached = (state: ClassicGameState, target: JumpTarget) => state.public.phase === target.phase && (!target.role || activeNightRole(state) === target.role);

/**
 * Runs the game forward (bots play for everyone, the viewer included) until `target` is reached, the game ends,
 * or `limit` steps pass. `reachedTarget` tells which of them happened. The tie target arranges the votes to tie.
 */
export function jumpTo(sandbox: Sandbox, target: JumpTarget, limit = 400, now = Date.now()): { sandbox: Sandbox; reachedTarget: boolean } {
  let current = sandbox;
  const style: BotStyle = target.phase === "TIE_DEFENSE" || target.phase === "TIE_REVOTE" ? "tie" : "random";
  for (let index = 0; index < limit; index += 1) {
    if (index > 0 && reached(current.state, target)) return { sandbox: current, reachedTarget: true };
    if (current.state.public.phase === "GAME_OVER") return { sandbox: current, reachedTarget: reached(current.state, target) };
    current = step(current, { style }, now);
  }
  return { sandbox: current, reachedTarget: reached(current.state, target) };
}

// ---------- screens ----------

export function playerSnapshot(sandbox: Sandbox, viewerId: string, options: { tvConnected: boolean }, now = Date.now()): WerewolfSnapshot | null {
  const view = buildPlayerView(sandbox.state, { userId: viewerId, isHost: viewerId === HOST_ID });
  if (!view) return null;
  return { ...view, sessionId: "dev", roomCode: "DEV", stateVersion: sandbox.version, status: sandbox.state.public.phase === "GAME_OVER" ? "finished" : "in_progress", serverNow: now, tvConnected: options.tvConnected, receivedAt: now };
}

export interface SandboxTvData {
  room: { code: string; status: string; gameKey: string };
  members: Array<{ name: string; online: boolean; ready: boolean }>;
  session: { sessionId: string; stateVersion: number; status: string; view: ReturnType<typeof buildPublicView> } | null;
  serverNow: number;
  receivedAt: number;
}

export function tvData(sandbox: Sandbox, now = Date.now()): SandboxTvData {
  const status = sandbox.state.public.phase === "GAME_OVER" ? "finished" : "in_progress";
  return {
    room: { code: "DEV", status, gameKey: "werewolf" },
    members: sandbox.state.public.players.map((player) => ({ name: player.name, online: true, ready: sandbox.state.public.readyPlayerIds.includes(player.id) })),
    session: { sessionId: "dev", stateVersion: sandbox.version, status, view: buildPublicView(sandbox.state) },
    serverNow: now,
    receivedAt: now,
  };
}

/** Every role for the "my role" picker, in display order. */
export const SANDBOX_ROLES: readonly ClassicRole[] = CLASSIC_ROLES;
