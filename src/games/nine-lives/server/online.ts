import { z } from "zod";
import { isAway, OnlineGameError, type MemberPresence, type NewRound, type OnlineGameServer, type StoredSession } from "@/games/online-game";
import { botTurnAt, isBotTurn, playBotTurn } from "@/games/nine-lives/bot";
import {
  DEFAULT_PLAYER_SECONDS, UNTIMED_PLAYER_SECONDS, MAX_PLAYER_SECONDS, MAX_PLAYERS, MIN_PLAYER_SECONDS, MIN_PLAYERS, NineLivesRuleError,
  type Card, type NineLivesAction, type NineLivesPublicState, type NineLivesSecretState, type NineLivesSettings, type NineLivesState,
} from "@/games/nine-lives/contract";
import { advanceNineLives, applyNineLivesAction, autoPlayCurrentTurn, createNineLivesGame, randomSeatOrder, standings, validateNineLivesSettings } from "@/games/nine-lives/engine/engine";
import { PLAYER_COLORS } from "@/games/nine-lives/theme";

/** Nine Lives adapter for Online Room (docs/04 §4). Pure functions: no database, no HTTP; time comes from the caller. */

/** K6: a player who is offline this long into their own turn gets the automatic lowest safe card. */
export const OFFLINE_TURN_MS = 45_000;
export const NINE_LIVES_COLOR_KEYS: readonly string[] = PLAYER_COLORS.map((color) => color.key);

/** NATO spelling alphabet: the next free letter names the next bot. */
const BOT_NAMES = ["Alfa", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliett", "Kilo", "Lima", "Mike", "November", "Oscar", "Papa", "Quebec", "Romeo", "Sierra", "Tango", "Uniform", "Victor", "Whiskey", "X-ray", "Yankee", "Zulu"].map((word) => `Bot ${word}`);

export const nineLivesSettingsSchema = z.object({
  playerSeconds: z.number().int().refine((seconds) => seconds === UNTIMED_PLAYER_SECONDS || (seconds >= MIN_PLAYER_SECONDS && seconds <= MAX_PLAYER_SECONDS)),
}).strict();

export const nineLivesActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("play-card"), cardId: z.string().regex(/^card_\d{2}$/) }).strict(),
  z.object({ type: z.literal("pick-steal-target"), targetPlayerId: z.string().uuid() }).strict(),
  z.object({ type: z.literal("restart-game") }).strict(),
]);
export type NineLivesIntent = z.infer<typeof nineLivesActionSchema>;

/** What a phone receives: the public table plus only this player's own hand. */
export interface NineLivesPlayerView extends Record<string, unknown> {
  isHost: boolean;
  playerId: string;
  public: NineLivesPublicState;
  hand: Card[];
  /** Final standings (score counts are public anyway); null until GAME_OVER. */
  standings: ReturnType<typeof standings> | null;
}

/** What the shared TV screen receives: public state only, never a card from a hand or a pile. */
export interface NineLivesTvView extends Record<string, unknown> {
  public: NineLivesPublicState;
}

/** Stored JSON was written by this server after engine validation. */
export function restoreState(session: StoredSession): NineLivesState {
  const pub = session.publicState as NineLivesPublicState;
  return {
    public: { ...pub, players: pub.players.map((player) => ({ ...player, color: player.color ?? null })) },
    secret: session.secretState as NineLivesSecretState,
    settings: session.settings as NineLivesSettings,
  };
}

/** The platform keeps `room_members.is_alive` in sync from `players[].alive`; nobody is knocked out in Nine Lives. */
function toStored(state: NineLivesState): { publicState: NewRound["publicState"]; secretState: NineLivesSecretState } {
  const publicState = { ...state.public, players: state.public.players.map((player) => ({ ...player, alive: true })) };
  return { publicState: publicState as unknown as NewRound["publicState"], secretState: state.secret };
}

/** Lobby colors become the seat colors; a missing, unknown, or doubled color gets the first free palette color. */
export function seatColors(members: ReadonlyArray<{ userId: string; color?: string | null }>): Record<string, string> {
  const taken = new Set<string>();
  const result: Record<string, string> = {};
  for (const member of members) {
    if (member.color && NINE_LIVES_COLOR_KEYS.includes(member.color) && !taken.has(member.color)) {
      result[member.userId] = member.color;
      taken.add(member.color);
    }
  }
  for (const member of members) {
    if (result[member.userId]) continue;
    const free = NINE_LIVES_COLOR_KEYS.find((key) => !taken.has(key));
    if (free) { result[member.userId] = free; taken.add(free); }
  }
  return result;
}

function toAction(intent: NineLivesIntent, userId: string): NineLivesAction {
  if (intent.type === "play-card") return { type: "play-card", playerId: userId, cardId: intent.cardId };
  if (intent.type === "restart-game") return { type: "restart-game", playerId: userId };
  return { type: "pick-steal-target", playerId: userId, targetPlayerId: intent.targetPlayerId };
}

const flagSeats = (state: NineLivesState, ids: ReadonlySet<string>, bot: boolean): NineLivesState => (ids.size === 0 ? state : {
  ...state,
  public: {
    ...state.public,
    players: state.public.players.map((player) => {
      if (!ids.has(player.id)) return player;
      const seat = { ...player };
      if (bot) seat.bot = true;
      else delete seat.bot;
      return seat;
    }),
  },
});
const standIns = (state: NineLivesState, away: ReadonlySet<string>) => flagSeats(state, away, true);
const handBack = (state: NineLivesState, away: ReadonlySet<string>) => flagSeats(state, away, false);

/**
 * K6 offline rule: the current player has not been seen for OFFLINE_TURN_MS of their own turn, measured from the
 * later of the turn start and their last heartbeat (a player who was online until a moment ago gets the full 45 s).
 */
export function offlineTurnDue(state: NineLivesState, now: number, presence: MemberPresence) {
  const pub = state.public;
  if (pub.phase !== "PLAYING" || !pub.clockPlayerId || !pub.clockStartedAt) return false;
  const since = Math.max(Date.parse(pub.clockStartedAt), presence.lastSeenAt[pub.clockPlayerId] ?? 0);
  return now - since >= OFFLINE_TURN_MS;
}

export const nineLivesOnline: OnlineGameServer = {
  key: "nine-lives",
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  memberColors: NINE_LIVES_COLOR_KEYS,
  usesPresence: true,
  supportsBots: true,
  botNames: BOT_NAMES,
  defaultSettings: () => ({ playerSeconds: DEFAULT_PLAYER_SECONDS }),
  parseSettings(input) {
    const parsed = nineLivesSettingsSchema.safeParse(input ?? { playerSeconds: DEFAULT_PLAYER_SECONDS });
    if (!parsed.success) throw new OnlineGameError(400, "invalid_input", `Waktu per pemain harus ${MIN_PLAYER_SECONDS}–${MAX_PLAYER_SECONDS} detik, atau 0 untuk mode Santai.`);
    return validateNineLivesSettings(parsed.data);
  },
  createRound(members, rawSettings) {
    const colors = seatColors(members);
    let state: NineLivesState;
    try {
      // A fresh random seating every game (R3): the first turn and the turn order are not the lobby order.
      const seats = randomSeatOrder(members.map((member) => ({ id: member.userId, name: member.displayName, color: colors[member.userId] ?? null })));
      state = createNineLivesGame(seats, rawSettings, { now: Date.now() });
      const bots = new Set(members.filter((member) => member.isBot).map((member) => member.userId));
      state.public.players = state.public.players.map((player) => (bots.has(player.id) ? { ...player, bot: true as const } : player));
    } catch (cause) {
      throw new OnlineGameError(409, "invalid_settings", cause instanceof Error ? cause.message : "Permainan belum dapat dimulai.");
    }
    return { ...toStored(state), playerPrivate: members.map((member) => ({ playerId: member.userId })) };
  },
  applyIntent(session, rawIntent, ctx) {
    const intent = nineLivesActionSchema.safeParse(rawIntent);
    if (!intent.success) throw new OnlineGameError(400, "invalid_input", "Aksi permainan tidak valid.");
    const state = restoreState(session);
    if (!state.public.players.some((player) => player.id === ctx.userId)) throw new OnlineGameError(403, "not_a_player", "Kamu tidak memiliki kursi di permainan ini.");
    if (intent.data.type === "restart-game" && !ctx.isHost) throw new OnlineGameError(403, "host_required", "Hanya host yang dapat mengulang permainan.");
    try {
      return toStored(applyNineLivesAction(state, toAction(intent.data, ctx.userId), { now: ctx.now }));
    } catch (cause) {
      if (cause instanceof NineLivesRuleError) throw new OnlineGameError(400, "invalid_action", cause.message);
      throw cause;
    }
  },
  // play-card order matters (each card changes the total), so no intent is retried after a version conflict.
  advance(session, now, presence) {
    let state = restoreState(session);
    let changed = false;
    const due = advanceNineLives(state, { now });
    if (due) { state = due; changed = true; }
    // Absent players are flagged as bots for this one step only, so they have their seat back the moment they return.
    const away = new Set(state.public.players.filter((player) => !player.bot && isAway(presence, player.id, now)).map((player) => player.id));
    // One bot step per request, so people see each bot's card before the next one.
    const botAt = botTurnAt(standIns(state, away).public);
    if (botAt !== null && now >= botAt) {
      // A rule error here must never break the view route every phone polls; the clock still moves the bot on.
      try {
        const played = playBotTurn(standIns(state, away), now);
        if (played) { state = handBack(played, away); changed = true; }
      } catch (cause) {
        if (!(cause instanceof NineLivesRuleError)) throw cause;
      }
    }
    // A bot is never "offline": it plays at its own pace, or not yet.
    if (presence && !isBotTurn(standIns(state, away).public) && offlineTurnDue(state, now, presence)) {
      const played = autoPlayCurrentTurn(state, { now });
      if (played) { state = played; changed = true; }
    }
    return changed ? toStored(state) : null;
  },
  view(session, { userId, isHost }) {
    const state = restoreState(session);
    if (!state.public.players.some((player) => player.id === userId)) return null;
    const view: NineLivesPlayerView = {
      isHost,
      playerId: userId,
      public: state.public,
      hand: state.secret.hands[userId] ?? [],
      standings: state.public.phase === "GAME_OVER" ? standings(state) : null,
    };
    return view;
  },
  publicView(session) {
    const view: NineLivesTvView = { public: restoreState(session).public };
    return view;
  },
  /** K8: every winner (joint champions included) scores +1. */
  roundPoints(session) {
    const state = restoreState(session);
    if (state.public.phase !== "GAME_OVER") return null;
    return Object.fromEntries(state.public.winnerIds.map((id) => [id, 1]));
  },
};
