import { z } from "zod";
import { isAway, OnlineGameError, type ActionContext, type MemberPresence, type OnlineGameServer, type StoredSession, type Viewer } from "@/games/online-game";
import { BOT_THINK_MS, chooseBotMove } from "@/games/exploding-cat/bot";
import { CARD_TYPES, PROFILE_IDS, type CardType } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatIntent, type ExplodingCatLeaveMove, type ExplodingCatMove, type ExplodingCatSettings, type ExplodingCatTvView, type ExplodingCatView } from "@/games/exploding-cat/contract";
import {
  advance as expire,
  answerDuel,
  blindId,
  buryCard,
  chooseTarget,
  collectGarbage,
  createGame,
  defuse,
  digDeeper,
  autoDrawAt,
  drawCard,
  giveCard,
  closeIfAnswered,
  giveUp,
  hasPassed,
  passNope,
  pickCard,
  placeCharms,
  placeHeld,
  playCard,
  playCombo,
  playNope,
  reinsertBomb,
  reorderTop,
  revivePlayer,
  waitingOn,
  type GameState,
  type PublicState,
} from "@/games/exploding-cat/engine/engine";
import { CUSTOM_CARDS, CUSTOM_MAX_HAND, RECIPE_BOX, RECIPE_IDS } from "@/games/exploding-cat/recipes";
import { barkingProblem, implodingProblem, inDeck, NOPE_GRACE_MS, NOPE_SECONDS, PROFILES, refusalsToCancel, RuleError, streakingProblem, windowMs, zombieProblem, type RandomInt } from "@/games/exploding-cat/rules";

/**
 * Exploding Cat adapter for Online Room and `/dev`. The whole engine state stays in the secret state; a phone only
 * gets what `view` picks out of it. `publicView` (the TV) carries no hand at all.
 */

/** A player is timed out early this long after their last heartbeat, on their own decision. */
export const OFFLINE_MS = 45_000;

/** How long a vote to go back to the lobby stays open, and the wait after one that failed. */
export const LEAVE_VOTE_MS = 30_000;
export const LEAVE_COOLDOWN_MS = 20_000;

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

/** A host's own deck: only cards of the box, no more of each than it holds. Zeros are dropped. */
const customSchema = z.strictObject({
  hand: z.number().int().min(1).max(CUSTOM_MAX_HAND),
  defuse: z.boolean(),
  spareDefuses: z.number().int().min(0).max(RECIPE_BOX.defuse),
  implodingCats: z.number().int().min(0).max(RECIPE_BOX.imploding),
  cards: z.strictObject(Object.fromEntries(CUSTOM_CARDS.map((type) => [type, z.number().int().min(0).max(RECIPE_BOX[type]).optional()])))
    // The two Barking Kittens answer each other.
    .refine((cards) => cards.barking !== 1)
    .transform((cards) => Object.fromEntries(Object.entries(cards).filter((entry): entry is [string, number] => !!entry[1]))),
});

const settingsSchema = z
  .object({
    profile: z.enum(PROFILE_IDS),
    recipe: z.enum([...RECIPE_IDS, "custom"]).optional(),
    custom: customSchema.optional(),
    nopeSeconds: z.number().refine((value) => (NOPE_SECONDS as readonly number[]).includes(value)),
    turnSeconds: z.number().int().max(120).refine((value) => value === 0 || value >= 10),
    imploding: z.boolean().default(false),
    streaking: z.boolean().default(false),
    barking: z.boolean().default(false),
    zombie: z.boolean().default(false),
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
  move("nope-pass", { playId: z.number().int(), nopes: z.number().int().nonnegative() }),
  move("pick-card", { index: z.number().int().nonnegative() }),
  move("give", { cardId: id }),
  move("reorder", { cardIds: z.array(id).min(1).max(5) }),
  move("place-held", { choice: z.enum(["keep", "top"]) }),
  move("place-charms", { keep: z.enum(["gold-charm", "burnt-charm"]) }),
  move("answer-duel", { swap: z.boolean() }),
  move("defuse", { cardId: id }),
  move("give-up", {}),
  move("revive", { targetId: id }),
  move("dig", { choice: z.enum(["keep", "deeper"]) }),
  move("bury", { position: z.number().int().nonnegative() }),
  move("reinsert", { position: z.number().int().nonnegative() }),
  move("garbage", { cardId: id, playId: z.number().int() }),
  move("leave-propose", {}),
  move("leave-vote", { proposal: z.number().int(), agree: z.boolean() }),
]);

interface Stored {
  game: GameState;
  names: Record<string, string>;
  bots: string[];
  /** Keeps the bots' chance choices unguessable from public information. */
  botSeed: string;
  /** Bots that have given up this round: the public log is too short to remember it. Absent in older rounds. */
  playedDead?: string[];
  /** `userId:actionId` of the latest accepted moves. */
  done: string[];
  /** Who the game is waiting on and since when, for the offline rule. */
  actorId: string | null;
  actorSince: number;
  /** The open vote to go back to the lobby: answers by user id. Absent in older rounds, like the two below. */
  leave?: { id: number; deadline: number; votes: Record<string, boolean> } | null;
  leaveSeq?: number;
  leaveReadyAt?: number;
}

const restore = (session: StoredSession) => session.secretState as Stored;
/** Nobody in particular during the Nope window, "Garbage Collection" (everyone at once), and at the end. */
const actorOf = (game: GameState) => (["pending", "garbage", "game-over"].includes(game.public.phase) ? null : waitingOn(game));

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

function perform(game: GameState, userId: string, intent: ExplodingCatMove, now: number, randomInt: RandomInt): GameState {
  switch (intent.type) {
    case "garbage":
      // For the Garbage Collection the player saw, not a later one.
      if (game.public.pending?.id !== intent.playId) throw new RuleError("Sudah terlambat: setoran sudah selesai.");
      return collectGarbage(game, userId, intent.cardId, randomInt, now);
    case "draw":
      return drawCard(game, userId, now);
    case "play":
      return playCard(game, userId, intent.cardId, { ...picked(intent), ...(intent.as && { as: intent.as }) }, now);
    case "combo":
      return playCombo(game, userId, intent.cardIds, picked(intent), now);
    case "choose-target":
      return chooseTarget(game, userId, picked(intent), now);
    case "nope":
    case "nope-pass": {
      const { phase, pending, deadline } = game.public;
      // An answer is for what the player saw: after someone else's Nope it would undo the opposite thing.
      if (phase !== "pending" || pending?.id !== intent.playId || pending.nopes !== intent.nopes) throw new RuleError("Sudah terlambat: sudah ada yang membalas atau aksinya selesai.");
      // Sent in time but a little late on arrival: the window has not run yet, so it still counts.
      const open = now >= deadline! && now < deadline! + NOPE_GRACE_MS ? { ...game, public: { ...game.public, deadline: now + 1 } } : game;
      const next = intent.type === "nope" ? closeIfAnswered(playNope(open, userId, intent.cardId, now), now, randomInt) : passNope(open, userId, now, randomInt);
      // The same window still waits (a "Tidak", or a dead player's wrong guess): the grace must not be counted again from a later deadline.
      return next.public.phase === "pending" && next.public.deadline === open.public.deadline ? { ...next, public: { ...next.public, deadline } } : next;
    }
    case "pick-card":
      return pickCard(game, userId, intent.index, now);
    case "give":
      return giveCard(game, userId, intent.cardId, now, randomInt);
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
    case "revive":
      return revivePlayer(game, userId, intent.targetId, now);
    case "dig":
      return digDeeper(game, userId, intent.choice, now);
    case "bury":
      return buryCard(game, userId, intent.position, now);
    case "reinsert":
      return reinsertBomb(game, userId, intent.position, now);
  }
}

/** Only the choices that were made: the engine rejects a key that is present but unused. */
function picked({ targetId, named, discardId }: { targetId?: string; named?: CardType; discardId?: string }) {
  return { ...(targetId && { targetId }), ...(named && { named }), ...(discardId && { discardId }) };
}

/** Bots have no say; eliminated players still do. */
const humansOf = ({ game, bots }: Stored) => game.public.players.map((player) => player.id).filter((userId) => !bots.includes(userId));

/**
 * Proposes or answers the vote to stop the round. More than half of the human players ends it with no winner and no
 * points; enough refusals (`refusalsToCancel`) close it early, and the host has to wait a moment.
 */
function voteLeave(state: Stored, move: ExplodingCatLeaveMove, { userId, isHost, now }: ActionContext): Stored {
  const table = state.game.public;
  const humans = humansOf(state);
  if (table.phase === "game-over") throw new RuleError("Permainan sudah selesai.");
  if (!humans.includes(userId)) throw new RuleError("Kamu tidak ikut di permainan ini.");
  const open = state.leave && now < state.leave.deadline ? state.leave : null;
  let leave: NonNullable<Stored["leave"]>;
  let leaveSeq = state.leaveSeq ?? 0;
  if (move.type === "leave-propose") {
    if (!isHost) throw new OnlineGameError(403, "host_required", "Hanya host yang dapat mengajukan kembali ke lobi.");
    if (open) throw new RuleError("Ajakan kembali ke lobi masih berjalan.");
    if (now < (state.leaveReadyAt ?? 0)) throw new RuleError("Tunggu sebentar sebelum mengajukan lagi.");
    leaveSeq += 1;
    leave = { id: leaveSeq, deadline: now + LEAVE_VOTE_MS, votes: { [userId]: true } };
  } else {
    if (!open || open.id !== move.proposal) throw new RuleError("Ajakan kembali ke lobi sudah ditutup.");
    if (userId in open.votes) throw new RuleError("Kamu sudah menjawab.");
    leave = { ...open, votes: { ...open.votes, [userId]: move.agree } };
  }
  const answers = humans.flatMap((human) => (human in leave.votes ? [leave.votes[human]!] : []));
  const yes = answers.filter(Boolean).length;
  if (yes * 2 > humans.length) {
    const ended: PublicState = { ...table, phase: "game-over", winnerId: null, pending: null, danger: null, deadline: null };
    return { ...state, game: { ...state.game, public: ended }, actorId: null, actorSince: now, leave: null, leaveSeq };
  }
  const lost = answers.length - yes >= refusalsToCancel(humans.length);
  return { ...state, leave: lost ? null : leave, leaveSeq, ...(lost && { leaveReadyAt: now + LEAVE_COOLDOWN_MS }) };
}

function viewOf(state: Stored, viewer: Viewer): ExplodingCatView | null {
  const { game, names, bots, leave, leaveReadyAt } = state;
  const { public: table, secret } = game;
  const me = viewer.userId;
  if (!table.players.some((player) => player.id === me)) return null;
  const actor = table.pending?.actorId === me;
  const got = secret.received?.[me];
  const victim = table.phase === "pick" && actor ? table.pending!.targetId! : null;
  const charmAt = victim === null ? -1 : secret.hands[victim]!.findIndex((card) => card.type === "gold-charm");
  const cursed = !!table.players.find((player) => player.id === me)!.cursed;
  // Only while the card is still held: given away or played, it is no longer this view's to carry.
  const received = (got && secret.hands[me]!.some((card) => card.id === got.card.id) && got) || null;
  return {
    public: table,
    players: table.players.map((player) => ({ id: player.id, name: names[player.id] ?? "Pemain", bot: bots.includes(player.id) })),
    meId: me,
    isHost: viewer.isHost,
    waitingOnId: actorOf(game),
    // A cursed player is told how many cards they hold and which is marked, never what they are.
    hand: cursed ? [] : secret.hands[me]!,
    blind: cursed ? secret.hands[me]!.map((card, index) => ({ id: blindId(game, me, index), marked: !!card.marked })) : null,
    marked: table.players.flatMap((player) => (cursed && player.id === me ? [] : secret.hands[player.id]!.filter((card) => card.marked).map((card) => ({ playerId: player.id, card })))),
    peek: secret.peek && (secret.peek.playerId === me || secret.peek.sharedWith === me) ? secret.peek.cards : null,
    ...(secret.recall?.playerId === me && { recall: secret.recall.cards }),
    staged: secret.staged?.actorId === me ? { cardIds: cursed ? [] : secret.staged.cardIds, type: secret.staged.type, combo: secret.staged.combo, ...(secret.staged.aim && { aim: true }) } : null,
    pick: victim === null ? null : {
      targetId: victim,
      count: secret.hands[victim]!.length,
      charmAt: charmAt < 0 ? null : charmAt,
      marked: secret.hands[victim]!.flatMap((card, index) => (card.marked ? [{ index, type: card.type }] : [])),
    },
    held: (table.phase === "heck" || table.phase === "bury") && actor ? secret.held : null,
    duelKeep: table.phase === "duel-swap" && actor ? (secret.duel[0]!.type as ExplodingCatView["duelKeep"]) : null,
    // Nothing about received cards while cursed: whether one is still there would tell which card left.
    received: cursed ? null : received,
    lost: secret.lost?.[me] ?? null,
    passed: hasPassed(game, me),
    leave: leave && table.phase !== "game-over"
      ? { id: leave.id, deadline: leave.deadline, yes: Object.values(leave.votes).filter(Boolean).length, total: humansOf(state).length, mine: leave.votes[me] ?? null }
      : null,
    leaveReadyAt: leaveReadyAt ?? null,
    ...(table.zombie && { sight: secret.sight?.[me] ?? null, foreseeable: !!secret.buried && secret.buried.by !== me }),
  };
}

/** The first bot that is due and has something to do. `away` are absent players a bot stands in for. */
function playBot(state: Stored, now: number, randomInt: RandomInt, away: readonly string[]): GameState | null {
  let passed: GameState | null = null;
  const table: PublicState = state.game.public;
  const thinkingSince = table.deadline! - (table.phase === "pending" ? windowMs(table) : table.settings.turnMs);
  if (now < thinkingSince + BOT_THINK_MS) return null;
  for (const botId of [...state.bots, ...away]) {
    // With Zombie Kittens the eliminated still Nope, give cards, and play their NOW cards.
    if (!table.players.some((player) => player.id === botId && (player.alive || table.zombie))) continue;
    const game: GameState = passed ?? state.game;
    const intent = chooseBotMove(viewOf({ ...state, game }, { userId: botId, isHost: false })!, state.botSeed, away.includes(botId) || state.playedDead?.includes(botId));
    if (!intent) continue;
    try {
      const next = perform(game, botId, intent, now, randomInt);
      if (intent.type === "give-up") state.playedDead = [...(state.playedDead ?? []), botId];
      // Every bot says "Tidak" in one go; the window may close with the last of them.
      if (intent.type !== "nope-pass" || next.public.phase !== "pending") return next;
      passed = next;
    } catch (cause) {
      // A refused move must not break the view route for the room; the clock takes over.
      if (!(cause instanceof RuleError)) throw cause;
    }
  }
  return passed;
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
      const problem = (parsed.data.imploding ? implodingProblem(parsed.data.profile) : null) ?? (parsed.data.streaking ? streakingProblem(parsed.data.profile) : null)
        ?? (parsed.data.barking ? barkingProblem(parsed.data.profile) : null) ?? (parsed.data.zombie ? zombieProblem(parsed.data.profile) : null);
      if (problem) throw new OnlineGameError(400, "invalid_settings", problem);
      // Only the recipes edition keeps a recipe, and only a custom one its deck.
      const { recipe = "classic", custom, ...rest } = parsed.data;
      if (rest.profile !== "recipes") return rest;
      if (recipe !== "custom") return { ...rest, recipe };
      if (!custom) throw new OnlineGameError(400, "invalid_settings", "Dek buatan sendiri belum diisi.");
      return { ...rest, recipe, custom };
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
        const next = intent.type === "leave-propose" || intent.type === "leave-vote"
          ? voteLeave(state, intent, ctx)
          : withGame(state, perform(state.game, ctx.userId, intent, ctx.now, randomInt), ctx.now);
        return toStored({ ...next, done: [...state.done.slice(-99), key] });
      } catch (cause) {
        if (cause instanceof RuleError) throw new OnlineGameError(409, "invalid_action", cause.message);
        throw cause;
      }
    },

    // Reactions race each other and the window; the intent names the play and the Nope it answers, so re-applying
    // it on a newer state is safe. Garbage choices and leave votes are commutative and name what they answer. Every
    // other move needs the version the player saw.
    retryOnConflict: (intent) => ["nope", "nope-pass", "garbage", "leave-propose", "leave-vote"].includes(intentSchema.safeParse(intent).data?.type ?? ""),

    advance(session: StoredSession, now: number, presence?: MemberPresence) {
      const stored = restore(session);
      // An unanswered vote lapses, which counts as a failed one.
      const lapsed = !!stored.leave && now >= stored.leave.deadline;
      const state: Stored = lapsed ? { ...stored, leave: null, leaveReadyAt: now + LEAVE_COOLDOWN_MS } : stored;
      const table = state.game.public;
      if (table.deadline === null) return null;
      let game: GameState | null = null;
      // The window waits a moment past its end for an answer already on the way.
      if (now >= table.deadline + (table.phase === "pending" && inDeck(table, "nope") ? NOPE_GRACE_MS : 0)) game = expire(state.game, now, randomInt);
      else {
        const { actorId, actorSince, bots } = state;
        // Nobody gives up on an absent player's behalf, hence `away` counts as having bluffed already.
        const away = table.players.map((player) => player.id).filter((id) => !bots.includes(id) && isAway(presence, id, now));
        game = playBot(state, now, randomInt, away);
        const drawsAt = autoDrawAt(table, state.game.secret.peek?.playerId === actorId);
        if (!game && drawsAt !== null && now >= drawsAt) game = drawCard(state.game, actorId!, now);
        const gone = (userId: string) => !!presence && !bots.includes(userId) && now - Math.max(actorSince, presence.lastSeenAt[userId] ?? 0) >= OFFLINE_MS;
        // "Garbage Collection" waits for several players: it is cut short only once all of them are gone.
        const stalled = table.phase === "garbage" ? table.garbage!.waiting.every(gone) : !!actorId && gone(actorId);
        // Nobody is timed out of a turn that is still held.
        if (!game && stalled && now >= (table.holdUntil ?? 0)) game = expire({ ...state.game, public: { ...table, deadline: now } }, now, randomInt);
      }
      if (game) return toStored(withGame(state, game, now));
      return lapsed ? toStored(state) : null;
    },

    view: (session, viewer) => viewOf(restore(session), viewer),

    publicView(session) {
      const { game, names, bots } = restore(session);
      const { public: table, secret } = game;
      return {
        public: table,
        players: table.players.map((player) => ({ id: player.id, name: names[player.id] ?? "Pemain", bot: bots.includes(player.id) })),
        waitingOnId: actorOf(game),
        marked: table.players.flatMap((player) => (player.cursed ? [] : secret.hands[player.id]!.filter((card) => card.marked).map((card) => ({ playerId: player.id, card })))),
      } satisfies ExplodingCatTvView;
    },

    roundPoints(session) {
      const { winnerId } = restore(session).game.public;
      return winnerId ? { [winnerId]: 1 } : null;
    },
  };
}

export const explodingCatOnline = createExplodingCatOnline(cryptoRandomInt);
