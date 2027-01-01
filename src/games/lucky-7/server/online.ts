import { z } from "zod";
import { isAway, OnlineGameError, type ActionContext, type MemberPresence, type NewRound, type OnlineGameServer, type StoredSession, type Viewer } from "@/games/online-game";
import { BOT_STYLES, DEFAULT_BRUTAL_MODE, DEFAULT_TARGET_SCORE, MAX_PLAYERS, MIN_PLAYERS, type Lucky7PublicState, type Lucky7Settings, type NumberCard } from "@/games/lucky-7/contract";
import {
  Lucky7RuleError,
  chooseLucky7Bonus,
  createGame,
  hit,
  pickTargetCard,
  pickTargetPlayer,
  randomSeatOrder,
  restartGame,
  stay,
  startNextRound,
  type Lucky7EngineState,
} from "@/games/lucky-7/engine/engine";
import { playBotTurn } from "@/games/lucky-7/bot";
import { LEAD_MS, autoHitAt, botTurnAt } from "@/games/lucky-7/motion";
import { canStay, rowCards, validActionTargets, validModifierTargets } from "@/games/lucky-7/rules";

/**
 * Lucky 7 adapter for both `/dev` and Online Room (docs/05 Fase 2 task 2.1). Every card on the table is
 * face-up, so unlike Undercover/Werewolf/Nine Lives there is no per-player privacy to enforce: `view` and
 * `publicView` both return the same public state. Only the draw pile's order stays in the secret state. Turn/target locking (only the active
 * player may `hit`/`stay`; only `pendingAction.actorId` may answer a pending pick) is already enforced inside the
 * engine (`requireTurn`, `pickTargetPlayer`, `pickTargetCard`, `chooseLucky7Bonus`), so the adapter only needs to
 * route each intent to the matching engine function and translate `Lucky7RuleError` into an `OnlineGameError`.
 */

/** Greek figures, A to M: the next free name names the next bot. */
const BOT_NAMES = ["Apollo", "Boreas", "Chronos", "Demeter", "Eros", "Fates", "Gaia", "Hades", "Iris", "Kharon", "Leto", "Morpheus"].map((name) => `Bot ${name}`);

export const lucky7SettingsSchema = z
  .object({
    targetScore: z.union([z.literal(150), z.literal(200), z.literal(250)]),
    brutalMode: z.boolean(),
    // The only play mode so far. A room saved without one is a Vengeance room, also after Klasik arrives.
    mode: z.literal("vengeance").default("vengeance"),
  })
  .strict();

export const lucky7IntentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hit") }).strict(),
  z.object({ type: z.literal("stay") }).strict(),
  z.object({ type: z.literal("next-round") }).strict(),
  z.object({ type: z.literal("pick-target-player"), targetPlayerId: z.string().min(1) }).strict(),
  z.object({ type: z.literal("pick-target-card"), targetPlayerId: z.string().min(1), cardId: z.string().min(1) }).strict(),
  // The whole choice in one operation, in pick order (Swap has two); see `applyPicks`.
  z.object({ type: z.literal("pick-targets"), picks: z.array(z.object({ targetPlayerId: z.string().min(1), cardId: z.string().min(1).optional() }).strict()).min(1).max(2) }).strict(),
  z.object({ type: z.literal("choose-lucky7-bonus"), mode: z.union([z.literal("self"), z.literal("opponent")]), targetPlayerId: z.string().min(1).optional() }).strict(),
  z.object({ type: z.literal("restart-game") }).strict(),
]);
export type Lucky7Intent = z.infer<typeof lucky7IntentSchema>;

export interface Lucky7View extends Record<string, unknown> {
  public: Lucky7PublicState;
  /** Which seated player this viewer is, so the phone knows which row is "you"; null for a spectator (e.g. the TV). */
  meId: string | null;
  /** So the phone can show the host-only "Ulang game" control (docs/05 task 2.2). */
  isHost: boolean;
}

function restoreState(session: StoredSession): Lucky7EngineState {
  return session.secretState as Lucky7EngineState;
}

/** The platform keeps `room_members.is_alive` in sync from `players[].alive`; nobody is knocked out in Lucky 7 (everyone stays seated after a BUST/STAY). */
function toStored(state: Lucky7EngineState): { publicState: NewRound["publicState"]; secretState: Lucky7EngineState } {
  const publicState = { ...state.public, players: state.public.players.map((player) => ({ ...player, alive: true })) };
  return { publicState: publicState as unknown as NewRound["publicState"], secretState: state };
}

/** A player is skipped this far into being offline on their own turn/pending choice (same threshold as Nine Lives). */
export const OFFLINE_TURN_MS = 45_000;

/**
 * Who must act next. Identified by `userId` alone (not by phase/step) so a player who stays the one responsible
 * across a multi-step pending action (Swap's four steps, a queued Flip Four/Just One More) is treated as one
 * continuous episode of being on the clock, not a fresh 45s grace period at every step.
 */
function responsibleActor(pub: Lucky7PublicState): { userId: string } | null {
  if (pub.phase === "DRAWING") {
    const player = pub.players[pub.currentPlayerIndex];
    return player ? { userId: player.id } : null;
  }
  if ((pub.phase === "PENDING_TARGET_PLAYER" || pub.phase === "PENDING_TARGET_CARD") && pub.pendingAction) {
    return { userId: pub.pendingAction.actorId };
  }
  if (pub.phase === "PENDING_BRUTAL_LUCKY7_CHOICE" && pub.pendingBrutalLucky7) {
    return { userId: pub.pendingBrutalLucky7.playerId };
  }
  return null; // ROUND_OVER / GAME_OVER: nobody is "on the clock".
}

/** Stamps `actorSince` to `now` whenever responsibility moved to a different player since `prevPublic`; clears it when nobody is on the clock. */
function stampActor(prevPublic: Lucky7PublicState | null, state: Lucky7EngineState, now: number): Lucky7EngineState {
  const prevUserId = prevPublic ? responsibleActor(prevPublic)?.userId ?? null : null;
  const next = responsibleActor(state.public);
  if (!next) return state.public.actorSince === null ? state : { ...state, public: { ...state.public, actorSince: null } };
  if (next.userId === prevUserId) return state;
  return { ...state, public: { ...state.public, actorSince: now } };
}

function flagSeats(state: Lucky7EngineState, ids: ReadonlySet<string>, bot: boolean): Lucky7EngineState {
  if (ids.size === 0) return state;
  const players = state.public.players.map((player) => {
    if (!ids.has(player.id)) return player;
    const seat = { ...player };
    if (bot) seat.bot = true;
    else delete seat.bot;
    return seat;
  });
  return { ...state, public: { ...state.public, players } };
}

/** Gives the new log entry its shared start time, a moment ahead so every screen has it by then. */
function stampMotion(state: Lucky7EngineState, now: number): Lucky7EngineState {
  const events = state.public.events;
  if (!events?.some((event) => event.startAt === null)) return state;
  return { ...state, public: { ...state.public, events: events.map((event) => (event.startAt === null ? { ...event, startAt: now + LEAD_MS } : event)) } };
}

/** The adapter's own bookkeeping on an engine result: who is on the clock, and when the screens start moving. */
const stamp = (previous: Lucky7PublicState, next: Lucky7EngineState, now: number) => stampMotion(stampActor(previous, next, now), now);

/**
 * Resolves the offline actor's pending decision the same safe way across a turn, a target pick, or the Lucky7
 * bonus. DRAWING must HIT instead of STAY while STAY is not allowed (`canStay`), or `stay()` throws and the
 * auto-resolve itself would crash `advance()`. A target pick prefers the actor's own id when the action allows
 * self-targeting (every type except STEAL, per `validActionTargets`), so the player who went offline bears their
 * own card's consequences instead of an online opponent bearing them; STEAL has no self-targeting option to prefer.
 */
function autoResolveOfflineActor(state: Lucky7EngineState, actor: { userId: string }): Lucky7EngineState | null {
  const pub = state.public;
  if (pub.phase === "DRAWING") {
    const current = pub.players[pub.currentPlayerIndex];
    const numberCards = current?.numberCards.filter((card): card is NumberCard => card.kind === "NUMBER") ?? [];
    return current && canStay(numberCards) ? stay(state, actor.userId) : hit(state, actor.userId);
  }
  if (pub.phase === "PENDING_BRUTAL_LUCKY7_CHOICE") return chooseLucky7Bonus(state, actor.userId, "self");
  const pending = pub.pendingAction;
  if (!pending) return null;
  if (pub.phase === "PENDING_TARGET_PLAYER") {
    const options = pending.type === "MODIFIER" ? validModifierTargets(pub.players, pub.brutalMode) : validActionTargets(pub.players, pending.type, pending.actorId);
    const eligible = options.filter((id) => pending.step !== "SECOND_PLAYER" || id !== pending.firstPlayerId);
    const targetId = eligible.includes(pending.actorId) ? pending.actorId : eligible[0];
    return targetId ? pickTargetPlayer(state, actor.userId, targetId) : null;
  }
  // PENDING_TARGET_CARD: the row being picked from is the first player for a CARD step, the second for SECOND_CARD.
  const rowPlayerId = pending.step === "CARD" ? pending.firstPlayerId : pending.secondPlayerId;
  const row = pub.players.find((player) => player.id === rowPlayerId);
  const card = row ? rowCards(row)[0] : undefined;
  return row && card ? pickTargetCard(state, actor.userId, row.id, card.id) : null;
}

/**
 * Applies everything left to pick for the pending action, or nothing: a rejected or incomplete list throws, so the
 * stored session never holds half a choice. The list starts at the server's current step, so it also finishes a
 * pick the engine began by auto-picking the only legal player (or one started with the single-step intents).
 */
function applyPicks(state: Lucky7EngineState, actorId: string, picks: Extract<Lucky7Intent, { type: "pick-targets" }>["picks"]): Lucky7EngineState {
  const actionId = state.public.pendingAction?.card.id;
  // Still waiting on this same card (a later queued card is a different decision).
  const waiting = (at: Lucky7EngineState) => (actionId !== undefined && at.public.pendingAction?.card.id === actionId ? at.public.pendingAction : null);
  let working = state;
  for (const pick of picks) {
    const pending = waiting(working);
    if (!pending) throw new Lucky7RuleError("Tidak ada aksi yang menunggu pilihan ini.");
    if (pending.step === "PLAYER" || pending.step === "SECOND_PLAYER") working = pickTargetPlayer(working, actorId, pick.targetPlayerId);
    if (pick.cardId === undefined) continue;
    if (!waiting(working)) throw new Lucky7RuleError("Aksi ini tidak memilih kartu.");
    working = pickTargetCard(working, actorId, pick.targetPlayerId, pick.cardId);
  }
  if (waiting(working)) throw new Lucky7RuleError("Pilihan belum lengkap.");
  return asOneEvent(state.public, working);
}

/** Each engine step opens its own log entry; screens get one for the whole operation, and older entries survive. */
function asOneEvent(before: Lucky7PublicState, next: Lucky7EngineState): Lucky7EngineState {
  const old = before.events ?? [];
  const seq = (old.at(-1)?.seq ?? 0) + 1;
  const moves = (next.public.events ?? []).filter((event) => event.seq >= seq).flatMap((event) => event.moves);
  return { ...next, public: { ...next.public, events: [...old.slice(-3), { seq, startAt: null, moves }] } };
}

export const lucky7Online: OnlineGameServer = {
  key: "lucky-7",
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  usesPresence: true,
  supportsBots: true,
  botNames: BOT_NAMES,

  parseSettings(input: unknown): Lucky7Settings {
    const parsed = lucky7SettingsSchema.safeParse(input ?? this.defaultSettings!());
    if (!parsed.success) throw new OnlineGameError(400, "invalid_settings", "Pengaturan Lucky 7 tidak valid.");
    return parsed.data;
  },

  defaultSettings(): Lucky7Settings {
    return { targetScore: DEFAULT_TARGET_SCORE, brutalMode: DEFAULT_BRUTAL_MODE, mode: "vengeance" };
  },

  createRound(members, settings) {
    const seats = randomSeatOrder(members.map((member) => ({ id: member.userId, name: member.displayName })));
    const dealt = createGame(seats, settings as Lucky7Settings);
    const bots = new Set(members.filter((member) => member.isBot).map((member) => member.userId));
    // Styles are dealt from a shuffled set, so bots at one table differ until there are more bots than styles.
    const styles = randomSeatOrder(BOT_STYLES);
    let dealtBots = 0;
    const flagged = { ...dealt, public: { ...dealt.public, players: dealt.public.players.map((player) => (bots.has(player.id) ? { ...player, bot: true as const, botStyle: styles[dealtBots++ % styles.length]! } : player)) } };
    const state = stampActor(null, flagged, Date.now());
    const stored = toStored(state);
    return { publicState: stored.publicState, secretState: stored.secretState, playerPrivate: members.map((member) => ({ playerId: member.userId })) };
  },

  applyIntent(session, intent, ctx: ActionContext) {
    const parsed = lucky7IntentSchema.safeParse(intent);
    if (!parsed.success) throw new OnlineGameError(400, "invalid_intent", "Aksi tidak dikenal.");
    if (parsed.data.type === "restart-game" && !ctx.isHost) throw new OnlineGameError(403, "host_required", "Hanya host yang dapat mengulang permainan.");
    const state = restoreState(session);
    const done = (next: Lucky7EngineState) => toStored(stamp(state.public, next, ctx.now));
    try {
      if (parsed.data.type === "hit") return done(hit(state, ctx.userId));
      if (parsed.data.type === "stay") return done(stay(state, ctx.userId));
      if (parsed.data.type === "pick-target-player") return done(pickTargetPlayer(state, ctx.userId, parsed.data.targetPlayerId));
      if (parsed.data.type === "pick-target-card") return done(pickTargetCard(state, ctx.userId, parsed.data.targetPlayerId, parsed.data.cardId));
      if (parsed.data.type === "pick-targets") return done(applyPicks(state, ctx.userId, parsed.data.picks));
      if (parsed.data.type === "choose-lucky7-bonus") return done(chooseLucky7Bonus(state, ctx.userId, parsed.data.mode, parsed.data.targetPlayerId));
      if (parsed.data.type === "restart-game") return done(restartGame(state));
      // next-round is retryable (anyone may advance once the round is over), so a retry that lands after
      // another player's call already started the next round must not surface "Ronde belum selesai" to the
      // second phone: the round has already moved on, so treat it as the no-op success it effectively is.
      if (state.public.phase !== "ROUND_OVER") return toStored(state);
      return done(startNextRound(state));
    } catch (error) {
      if (error instanceof Lucky7RuleError) throw new OnlineGameError(409, "invalid_action", error.message);
      throw error;
    }
  },

  // hit/stay/the target pickers/the Lucky 7 bonus choice all depend on exact turn order and pending state, so a
  // stale version must be rejected, not silently retried; only `next-round` (anyone may advance once the round
  // is over) is commutative. `restart-game` ends the game outright regardless of version, so it is also safe to
  // retry (mirrors Nine Lives' restart-game).
  retryOnConflict(intent) {
    const parsed = lucky7IntentSchema.safeParse(intent);
    return parsed.success && (parsed.data.type === "next-round" || parsed.data.type === "restart-game");
  },

  // Two server-time rules. A turn where STAY is not allowed (no number card, or The Zero) HITs by itself (`autoHitAt`), online or not. And the K6-style
  // offline rule (mirrors Nine Lives): the player responsible for the next decision is skipped once they've gone
  // unseen for OFFLINE_TURN_MS of their own responsibility, counted from the later of `actorSince` and their last
  // heartbeat, so a stale heartbeat from before it was their turn doesn't instantly skip them.
  advance(session: StoredSession, now: number, presence?: MemberPresence) {
    const state = restoreState(session);
    const actor = responsibleActor(state.public);
    if (!actor) return null;
    const hitAt = autoHitAt(state.public);
    // Absent players are flagged as bots for this one step only, so they have their seat back the moment they return.
    const away = new Set(state.public.players.filter((player) => !player.bot && isAway(presence, player.id, now)).map((player) => player.id));
    const seated = flagSeats(state, away, true);
    const botAt = botTurnAt(seated.public);
    let resolve: () => Lucky7EngineState | null;
    // A bot is never "offline": it plays at its own pace, or not yet.
    if (botAt !== null) {
      if (now < botAt) return null;
      // Should the bot ever have no legal move, the safe offline rule plays it, so a room cannot stall on a bot.
      resolve = () => {
        const played = playBotTurn(seated) ?? autoResolveOfflineActor(seated, actor);
        return played && flagSeats(played, away, false);
      };
    } else if (hitAt !== null && now >= hitAt) resolve = () => hit(state, actor.userId);
    else {
      if (!presence) return null;
      const since = Math.max(state.public.actorSince ?? 0, presence.lastSeenAt[actor.userId] ?? 0);
      if (now - since < OFFLINE_TURN_MS) return null;
      resolve = () => autoResolveOfflineActor(state, actor);
    }
    // A safety net, not the fix: both calls are written to always be valid, but an engine rule error here must never
    // surface as a crashed view route (every phone polls it) for the whole room.
    let resolved: Lucky7EngineState | null;
    try {
      resolved = resolve();
    } catch (cause) {
      if (cause instanceof Lucky7RuleError) return null;
      throw cause;
    }
    return resolved ? toStored(stamp(state.public, resolved, now)) : null;
  },

  view(session: StoredSession, viewer: Viewer): Lucky7View {
    const state = restoreState(session);
    const seated = state.public.players.some((player) => player.id === viewer.userId);
    return { public: state.public, meId: seated ? viewer.userId : null, isHost: viewer.isHost };
  },

  publicView(session: StoredSession): Lucky7View {
    return { public: restoreState(session).public, meId: null, isHost: false };
  },

  // Lobby scoreboard only: the winner scores +1, separate from each player's internal running total-to-target
  // score (docs/05 task 2.4), the same convention as undercover/nine-lives' roundPoints.
  roundPoints(session: StoredSession) {
    const state = restoreState(session);
    if (state.public.phase !== "GAME_OVER" || !state.public.winnerId) return null;
    return { [state.public.winnerId]: 1 };
  },
};
