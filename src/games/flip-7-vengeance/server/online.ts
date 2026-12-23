import { z } from "zod";
import { OnlineGameError, type ActionContext, type NewRound, type OnlineGameServer, type StoredSession, type Viewer } from "@/games/online-game";
import { DEFAULT_BRUTAL_MODE, DEFAULT_TARGET_SCORE, MAX_PLAYERS, MIN_PLAYERS, type Flip7PublicState, type Flip7Settings } from "@/games/flip-7-vengeance/contract";
import {
  Flip7RuleError,
  chooseFlip7Bonus,
  createGame,
  hit,
  pickTargetCard,
  pickTargetPlayer,
  randomSeatOrder,
  restartGame,
  stay,
  startNextRound,
  type Flip7EngineState,
} from "@/games/flip-7-vengeance/engine/engine";

/**
 * Flip 7: Vengeance adapter for both `/dev` and Online Room (docs/05 Fase 2 task 2.1). Every card sits face-up on
 * the table, so unlike Undercover/Werewolf/Nine Lives there is no secret state and no per-player privacy to
 * enforce: `view` and `publicView` both return the same public state. Turn/target locking (only the active
 * player may `hit`/`stay`; only `pendingAction.actorId` may answer a pending pick) is already enforced inside the
 * engine (`requireTurn`, `pickTargetPlayer`, `pickTargetCard`, `chooseFlip7Bonus`), so the adapter only needs to
 * route each intent to the matching engine function and translate `Flip7RuleError` into an `OnlineGameError`.
 */

export const flip7SettingsSchema = z
  .object({
    targetScore: z.union([z.literal(150), z.literal(200), z.literal(250)]),
    brutalMode: z.boolean(),
  })
  .strict();

export const flip7IntentSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hit") }).strict(),
  z.object({ type: z.literal("stay") }).strict(),
  z.object({ type: z.literal("next-round") }).strict(),
  z.object({ type: z.literal("pick-target-player"), targetPlayerId: z.string().min(1) }).strict(),
  z.object({ type: z.literal("pick-target-card"), targetPlayerId: z.string().min(1), cardId: z.string().min(1) }).strict(),
  z.object({ type: z.literal("choose-flip7-bonus"), mode: z.union([z.literal("self"), z.literal("opponent")]), targetPlayerId: z.string().min(1).optional() }).strict(),
  z.object({ type: z.literal("restart-game") }).strict(),
]);
export type Flip7Intent = z.infer<typeof flip7IntentSchema>;

export interface Flip7View extends Record<string, unknown> {
  public: Flip7PublicState;
  /** Which seated player this viewer is, so the phone knows which row is "you"; null for a spectator (e.g. the TV). */
  meId: string | null;
  /** So the phone can show the host-only "Ulang game" control (docs/05 task 2.2). */
  isHost: boolean;
}

function restoreState(session: StoredSession): Flip7EngineState {
  return session.secretState as Flip7EngineState;
}

/** The platform keeps `room_members.is_alive` in sync from `players[].alive`; nobody is knocked out in Flip 7 (everyone stays seated after a BUST/STAY). */
function toStored(state: Flip7EngineState): { publicState: NewRound["publicState"]; secretState: Flip7EngineState } {
  const publicState = { ...state.public, players: state.public.players.map((player) => ({ ...player, alive: true })) };
  return { publicState: publicState as unknown as NewRound["publicState"], secretState: state };
}

export const flip7VengeanceOnline: OnlineGameServer = {
  key: "flip-7-vengeance",
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,

  parseSettings(input: unknown): Flip7Settings {
    const parsed = flip7SettingsSchema.safeParse(input ?? { targetScore: DEFAULT_TARGET_SCORE, brutalMode: DEFAULT_BRUTAL_MODE });
    if (!parsed.success) throw new OnlineGameError(400, "invalid_settings", "Pengaturan Flip 7: Vengeance tidak valid.");
    return parsed.data;
  },

  defaultSettings(): Flip7Settings {
    return { targetScore: DEFAULT_TARGET_SCORE, brutalMode: DEFAULT_BRUTAL_MODE };
  },

  createRound(members, settings) {
    const seats = randomSeatOrder(members.map((member) => ({ id: member.userId, name: member.displayName })));
    const state = createGame(seats, settings as Flip7Settings);
    const stored = toStored(state);
    return { publicState: stored.publicState, secretState: stored.secretState, playerPrivate: members.map((member) => ({ playerId: member.userId })) };
  },

  applyIntent(session, intent, ctx: ActionContext) {
    const parsed = flip7IntentSchema.safeParse(intent);
    if (!parsed.success) throw new OnlineGameError(400, "invalid_intent", "Aksi tidak dikenal.");
    if (parsed.data.type === "restart-game" && !ctx.isHost) throw new OnlineGameError(403, "host_required", "Hanya host yang dapat mengulang permainan.");
    const state = restoreState(session);
    try {
      if (parsed.data.type === "hit") return toStored(hit(state, ctx.userId));
      if (parsed.data.type === "stay") return toStored(stay(state, ctx.userId));
      if (parsed.data.type === "pick-target-player") return toStored(pickTargetPlayer(state, ctx.userId, parsed.data.targetPlayerId));
      if (parsed.data.type === "pick-target-card") return toStored(pickTargetCard(state, ctx.userId, parsed.data.targetPlayerId, parsed.data.cardId));
      if (parsed.data.type === "choose-flip7-bonus") return toStored(chooseFlip7Bonus(state, ctx.userId, parsed.data.mode, parsed.data.targetPlayerId));
      if (parsed.data.type === "restart-game") return toStored(restartGame(state));
      // next-round is retryable (anyone may advance once the round is over), so a retry that lands after
      // another player's call already started the next round must not surface "Ronde belum selesai" to the
      // second phone: the round has already moved on, so treat it as the no-op success it effectively is.
      if (state.public.phase !== "ROUND_OVER") return toStored(state);
      return toStored(startNextRound(state));
    } catch (error) {
      if (error instanceof Flip7RuleError) throw new OnlineGameError(409, "invalid_action", error.message);
      throw error;
    }
  },

  // hit/stay/the target pickers/the Flip 7 bonus choice all depend on exact turn order and pending state, so a
  // stale version must be rejected, not silently retried; only `next-round` (anyone may advance once the round
  // is over) is commutative. `restart-game` ends the game outright regardless of version, so it is also safe to
  // retry (mirrors Nine Lives' restart-game).
  retryOnConflict(intent) {
    const parsed = flip7IntentSchema.safeParse(intent);
    return parsed.success && (parsed.data.type === "next-round" || parsed.data.type === "restart-game");
  },

  advance() {
    // v1 has no timers or deferred queues to advance server-side; rounds move forward only on player intents.
    return null;
  },

  view(session: StoredSession, viewer: Viewer): Flip7View {
    const state = restoreState(session);
    const seated = state.public.players.some((player) => player.id === viewer.userId);
    return { public: state.public, meId: seated ? viewer.userId : null, isHost: viewer.isHost };
  },

  publicView(session: StoredSession): Flip7View {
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
