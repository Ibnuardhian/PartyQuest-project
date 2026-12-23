import { z } from "zod";
import { OnlineGameError, type ActionContext, type NewRound, type OnlineGameServer, type StoredSession, type Viewer } from "@/games/online-game";
import { DEFAULT_BRUTAL_MODE, DEFAULT_TARGET_SCORE, MAX_PLAYERS, MIN_PLAYERS, type Flip7PublicState, type Flip7Settings } from "@/games/flip-7-vengeance/contract";
import { Flip7RuleError, createGame, hit, stay, startNextRound, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";

/**
 * Flip 7: Vengeance v1 adapter for the `/dev` sandbox (docs/05 Fase 1 v1 step 3). Every card sits face-up on the
 * table, so unlike Undercover/Werewolf/Nine Lives there is no secret state and no per-player privacy to enforce:
 * `view` and `publicView` both return the same public state. Not yet registered in `online-registry.ts`
 * (no real Online Room game), so production rooms cannot be created with it until Fase 2/3 of the full tasklist.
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
]);
export type Flip7Intent = z.infer<typeof flip7IntentSchema>;

export interface Flip7View extends Record<string, unknown> {
  public: Flip7PublicState;
  /** Which seated player this viewer is, so the phone knows which row is "you"; null for a spectator (e.g. the TV). */
  meId: string | null;
}

function restoreState(session: StoredSession): Flip7EngineState {
  return session.secretState as Flip7EngineState;
}

function toStored(state: Flip7EngineState): { publicState: NewRound["publicState"]; secretState: Flip7EngineState } {
  return { publicState: state.public as unknown as NewRound["publicState"], secretState: state };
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
    const state = createGame(members.map((member) => ({ id: member.userId, name: member.displayName })), settings as Flip7Settings);
    const stored = toStored(state);
    return { publicState: stored.publicState, secretState: stored.secretState, playerPrivate: members.map((member) => ({ playerId: member.userId })) };
  },

  applyIntent(session, intent, ctx: ActionContext) {
    const parsed = flip7IntentSchema.safeParse(intent);
    if (!parsed.success) throw new OnlineGameError(400, "invalid_intent", "Aksi tidak dikenal.");
    const state = restoreState(session);
    try {
      if (parsed.data.type === "hit") return toStored(hit(state, ctx.userId));
      if (parsed.data.type === "stay") return toStored(stay(state, ctx.userId));
      return toStored(startNextRound(state));
    } catch (error) {
      if (error instanceof Flip7RuleError) throw new OnlineGameError(409, "invalid_action", error.message);
      throw error;
    }
  },

  retryOnConflict(intent) {
    const parsed = flip7IntentSchema.safeParse(intent);
    return parsed.success && parsed.data.type === "next-round";
  },

  advance() {
    // v1 has no timers or deferred queues to advance server-side; rounds move forward only on player intents.
    return null;
  },

  view(session: StoredSession, viewer: Viewer): Flip7View {
    const state = restoreState(session);
    const seated = state.public.players.some((player) => player.id === viewer.userId);
    return { public: state.public, meId: seated ? viewer.userId : null };
  },

  publicView(session: StoredSession): Flip7View {
    return { public: restoreState(session).public, meId: null };
  },

  roundPoints(session: StoredSession) {
    const state = restoreState(session);
    if (state.public.phase !== "GAME_OVER") return null;
    const points: Record<string, number> = {};
    for (const player of state.public.players) points[player.id] = player.id === state.public.winnerId ? 1 : 0;
    return points;
  },
};
