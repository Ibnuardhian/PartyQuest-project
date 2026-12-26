import { z } from "zod";
import { OnlineGameError, type ActionContext, type MemberPresence, type OnlineGameServer, type StoredSession, type Viewer } from "@/games/online-game";
import { BOT_THINK_MS, chooseBotMove } from "@/games/exploding-cat/bot";
import { CARD_TYPES, PROFILE_IDS, type CardType } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatIntent, type ExplodingCatMove, type ExplodingCatSettings, type ExplodingCatView } from "@/games/exploding-cat/contract";
import {
  advance as expire,
  answerDuel,
  chooseTarget,
  createGame,
  defuse,
  drawCard,
  giveCard,
  giveUp,
  pickCard,
  placeCharms,
  placeHeld,
  playCard,
  playCombo,
  playNope,
  reinsertBomb,
  reorderTop,
  waitingOn,
  type GameState,
  type PublicState,
} from "@/games/exploding-cat/engine/engine";
import { implodingProblem, NOPE_SECONDS, PROFILES, RuleError, type RandomInt } from "@/games/exploding-cat/rules";

/**
 * Exploding Cat adapter for Online Room and `/dev`. The whole engine state stays in the secret state; a phone only
 * gets what `view` picks out of it. There is no `publicView`: the game has no shared screen.
 */

/** A player is timed out early this long after their last heartbeat, on their own decision. */
export const OFFLINE_MS = 45_000;

/** Scientists from A to Z; the lobby gives the next free one. */
const BOT_NAMES = [
  "Arrhenius", "Bohr", "Curie", "Darwin", "Einstein", "Faraday", "Galileo", "Hawking", "Ibn", "Joule", "Kepler", "Lavoisier", "Maxwell",
  "Newton", "Oppenheimer", "Pasteur", "Quimby", "Rutherford", "Schrödinger", "Tesla", "Urey", "Volta", "Watson", "X-ray", "Yukawa", "Zeeman",
].map((name) => `Bot ${name}`);

/** Web Crypto rather than `node:crypto`, so the same adapter runs on the server and in the `/dev` bench. */
const cryptoRandomInt: RandomInt = (max) => {
  const limit = 2 ** 32 - (2 ** 32 % max);
  const word = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(word); while (word[0]! >= limit);
  return word[0]! % max;
};

const settingsSchema = z
  .object({
    profile: z.enum(PROFILE_IDS),
    nopeSeconds: z.number().refine((value) => (NOPE_SECONDS as readonly number[]).includes(value)),
    turnSeconds: z.number().int().min(10).max(120),
    imploding: z.boolean().default(false),
  })
  .strict();

const id = z.string().min(1).max(64);
const cardType = z.enum(CARD_TYPES);
const choice = { targetId: id.optional(), named: cardType.optional(), discardId: id.optional() };

function move<T extends string, S extends z.ZodRawShape>(type: T, shape: S) {
  return z.object({ type: z.literal(type), actionId: z.string().min(1).max(400), ...shape }).strict();
}

const intentSchema = z.discriminatedUnion("type", [
  move("draw", {}),
  move("play", { cardId: id, as: cardType.optional(), ...choice }),
  move("combo", { cardIds: z.array(id).min(2).max(5), ...choice }),
  move("choose-target", choice),
  move("nope", { cardId: id, playId: z.number().int(), nopes: z.number().int().nonnegative() }),
  move("pick-card", { index: z.number().int().nonnegative() }),
  move("give", { cardId: id }),
  move("reorder", { cardIds: z.array(id).min(1).max(5) }),
  move("place-held", { choice: z.enum(["keep", "top"]) }),
  move("place-charms", { keep: z.enum(["gold-charm", "burnt-charm"]) }),
  move("answer-duel", { swap: z.boolean() }),
  move("defuse", { cardId: id }),
  move("give-up", {}),
  move("reinsert", { position: z.number().int().nonnegative() }),
]);

interface Stored {
  game: GameState;
  names: Record<string, string>;
  bots: string[];
  /** Keeps the bots' chance choices unguessable from public information. */
  botSeed: string;
  /** `userId:actionId` of the latest accepted moves. */
  done: string[];
  /** Who the game is waiting on and since when, for the offline rule. */
  actorId: string | null;
  actorSince: number;
}

const restore = (session: StoredSession) => session.secretState as Stored;
const actorOf = (game: GameState) => (game.public.phase === "pending" || game.public.phase === "game-over" ? null : waitingOn(game));

/** The platform ends a session on the phase "finished"; players' `alive` keeps `room_members.is_alive` in step. */
function toStored(state: Stored) {
  const table = state.game.public;
  return {
    publicState: { ...table, phase: table.phase === "game-over" ? "finished" : table.phase, names: state.names },
    secretState: state,
  };
}

function withGame(state: Stored, game: GameState, now: number): Stored {
  const actorId = actorOf(game);
  return { ...state, game, actorId, actorSince: actorId === state.actorId ? state.actorSince : now };
}

function perform(game: GameState, userId: string, intent: ExplodingCatMove, now: number): GameState {
  switch (intent.type) {
    case "draw":
      return drawCard(game, userId, now);
    case "play":
      return playCard(game, userId, intent.cardId, { ...picked(intent), ...(intent.as && { as: intent.as }) }, now);
    case "combo":
      return playCombo(game, userId, intent.cardIds, picked(intent), now);
    case "choose-target":
      return chooseTarget(game, userId, picked(intent), now);
    case "nope": {
      const pending = game.public.pending;
      // An answer is for what the player saw: after someone else's Nope it would undo the opposite thing.
      if (game.public.phase !== "pending" || pending?.id !== intent.playId || pending.nopes !== intent.nopes) throw new RuleError("Sudah terlambat: sudah ada yang membalas atau aksinya selesai.");
      return playNope(game, userId, intent.cardId, now);
    }
    case "pick-card":
      return pickCard(game, userId, intent.index, now);
    case "give":
      return giveCard(game, userId, intent.cardId, now);
    case "reorder":
      return reorderTop(game, userId, intent.cardIds, now);
    case "place-held":
      return placeHeld(game, userId, intent.choice, now);
    case "place-charms":
      return placeCharms(game, userId, intent.keep, now);
    case "answer-duel":
      return answerDuel(game, userId, intent.swap, now);
    case "defuse":
      return defuse(game, userId, intent.cardId, now);
    case "give-up":
      return giveUp(game, userId, now);
    case "reinsert":
      return reinsertBomb(game, userId, intent.position, now);
  }
}

/** Only the choices that were made: the engine rejects a key that is present but unused. */
function picked({ targetId, named, discardId }: { targetId?: string; named?: CardType; discardId?: string }) {
  return { ...(targetId && { targetId }), ...(named && { named }), ...(discardId && { discardId }) };
}

function viewOf({ game, names, bots }: Stored, viewer: Viewer): ExplodingCatView | null {
  const { public: table, secret } = game;
  const me = viewer.userId;
  if (!table.players.some((player) => player.id === me)) return null;
  const actor = table.pending?.actorId === me;
  const got = secret.received?.[me];
  const victim = table.phase === "pick" && actor ? table.pending!.targetId! : null;
  const charmAt = victim === null ? -1 : secret.hands[victim]!.findIndex((card) => card.type === "gold-charm");
  return {
    public: table,
    players: table.players.map((player) => ({ id: player.id, name: names[player.id] ?? "Pemain", bot: bots.includes(player.id) })),
    meId: me,
    isHost: viewer.isHost,
    waitingOnId: actorOf(game),
    hand: secret.hands[me]!,
    peek: secret.peek?.playerId === me ? secret.peek.cards : null,
    staged: secret.staged?.actorId === me ? { cardIds: secret.staged.cardIds, type: secret.staged.type, combo: secret.staged.combo } : null,
    pick: victim === null ? null : { targetId: victim, count: secret.hands[victim]!.length, charmAt: charmAt < 0 ? null : charmAt },
    held: table.phase === "heck" && actor ? secret.held : null,
    duelKeep: table.phase === "duel-swap" && actor ? (secret.duel[0]!.type as ExplodingCatView["duelKeep"]) : null,
    // Only while the card is still held: given away or played, it is no longer this view's to carry.
    received: (got && secret.hands[me]!.some((card) => card.id === got.card.id) && got) || null,
    lost: secret.lost?.[me] ?? null,
  };
}

/** The first bot that is due and has something to do. */
function playBot(state: Stored, now: number): GameState | null {
  const table: PublicState = state.game.public;
  const thinkingSince = table.deadline! - (table.phase === "pending" ? table.settings.nopeMs : table.settings.turnMs);
  if (now < thinkingSince + BOT_THINK_MS) return null;
  for (const botId of state.bots) {
    if (!table.players.some((player) => player.id === botId && player.alive)) continue;
    const intent = chooseBotMove(viewOf(state, { userId: botId, isHost: false })!, state.botSeed);
    if (!intent) continue;
    try {
      return perform(state.game, botId, intent, now);
    } catch (cause) {
      // A refused move must not break the view route for the room; the clock takes over.
      if (!(cause instanceof RuleError)) throw cause;
    }
  }
  return null;
}

export function createExplodingCatOnline(randomInt: RandomInt): OnlineGameServer {
  return {
    key: "exploding-cat",
    minPlayers: 2,
    maxPlayers: PROFILES["party-pack"].maxPlayers,
    usesPresence: true,
    supportsBots: true,
    botNames: BOT_NAMES,

    parseSettings(input: unknown): ExplodingCatSettings {
      const parsed = settingsSchema.safeParse(input ?? DEFAULT_SETTINGS);
      if (!parsed.success) throw new OnlineGameError(400, "invalid_settings", "Pengaturan Exploding Cat tidak valid.");
      const problem = parsed.data.imploding ? implodingProblem(parsed.data.profile) : null;
      if (problem) throw new OnlineGameError(400, "invalid_settings", problem);
      return parsed.data;
    },

    defaultSettings: (): ExplodingCatSettings => DEFAULT_SETTINGS,

    createRound(members, settings) {
      const { profile, ...clock } = settings as ExplodingCatSettings;
      const now = Date.now();
      let game: GameState;
      try {
        game = createGame(profile, members.map((member) => member.userId), randomInt, now, clock);
      } catch (cause) {
        if (cause instanceof RuleError) throw new OnlineGameError(409, "invalid_player_count", `${cause.message} Ubah edisi di pengaturan room bila perlu.`);
        throw cause;
      }
      const stored = toStored({
        game,
        names: Object.fromEntries(members.map((member) => [member.userId, member.displayName])),
        bots: members.filter((member) => member.isBot).map((member) => member.userId),
        botSeed: `${randomInt(2 ** 31)}.${randomInt(2 ** 31)}`,
        done: [],
        actorId: actorOf(game),
        actorSince: now,
      });
      return { ...stored, playerPrivate: members.map((member) => ({ playerId: member.userId })) };
    },

    applyIntent(session, input, ctx: ActionContext) {
      const parsed = intentSchema.safeParse(input);
      if (!parsed.success) throw new OnlineGameError(400, "invalid_intent", "Aksi tidak dikenal.");
      const intent: ExplodingCatIntent = parsed.data;
      const state = restore(session);
      const key = `${ctx.userId}:${intent.actionId}`;
      // A repeat must be refused, not answered with the unchanged state: the platform would commit that as a new
      // version, so replaying one old move could keep staling everybody else's. Phones reload on this code.
      if (state.done.includes(key)) throw new OnlineGameError(409, "version_conflict", "Aksi ini sudah diterima.");
      try {
        const game = perform(state.game, ctx.userId, intent, ctx.now);
        return toStored({ ...withGame(state, game, ctx.now), done: [...state.done.slice(-99), key] });
      } catch (cause) {
        if (cause instanceof RuleError) throw new OnlineGameError(409, "invalid_action", cause.message);
        throw cause;
      }
    },

    // Reactions race each other and the window; the intent names the play and the Nope it answers, so re-applying
    // it on a newer state is safe. Every other move needs the version the player saw.
    retryOnConflict: (intent) => intentSchema.safeParse(intent).data?.type === "nope",

    advance(session: StoredSession, now: number, presence?: MemberPresence) {
      const state = restore(session);
      const table = state.game.public;
      if (table.deadline === null) return null;
      let game: GameState | null = null;
      if (now >= table.deadline) game = expire(state.game, now, randomInt);
      else {
        game = playBot(state, now);
        const { actorId } = state;
        if (!game && presence && actorId && !state.bots.includes(actorId) && now - Math.max(state.actorSince, presence.lastSeenAt[actorId] ?? 0) >= OFFLINE_MS) {
          game = expire({ ...state.game, public: { ...table, deadline: now } }, now, randomInt);
        }
      }
      return game ? toStored(withGame(state, game, now)) : null;
    },

    view: (session, viewer) => viewOf(restore(session), viewer),

    roundPoints(session) {
      const { winnerId } = restore(session).game.public;
      return winnerId ? { [winnerId]: 1 } : null;
    },
  };
}

export const explodingCatOnline = createExplodingCatOnline(cryptoRandomInt);
