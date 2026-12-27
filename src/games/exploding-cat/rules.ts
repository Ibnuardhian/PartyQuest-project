/** Profiles, player limits, and setup (docs/research A.2, B.2, goodevil 1.2). Randomness is always injected. */

import { CARDS, CARD_TYPES, copiesIn, packCopies, ZOMBIE_PACK, type Card, type CardType, type ProfileId } from "./cards";

/** Uniform integer in [0, maxExclusive). The server passes `crypto.randomInt`. */
export type RandomInt = (maxExclusive: number) => number;

export const HAND_SIZE = 7;
export const PEEK_SIZE = 3;
/** How many cards a "See" or "Alter the Future" shows. */
export const peekSize = (type: CardType) => (type === "see-5" || type === "alter-5" ? 5 : PEEK_SIZE);
/** Spare Defuses shuffled back in with the Streaking pack. */
export const STREAKING_SPARE_DEFUSES = 2;
/** Cards set aside under the crown of "Tower of Power". */
export const STASH_SIZE = 6;

/** Refusals that close a vote to go back to the lobby early (it still needs a strict majority to pass). */
export const refusalsToCancel = (humans: number) => (humans <= 4 ? 1 : 2);

export const PROFILES: Record<ProfileId, { minPlayers: number; maxPlayers: number; maxSpareDefuses: number }> = {
  original: { minPlayers: 2, maxPlayers: 5, maxSpareDefuses: 2 },
  "party-pack": { minPlayers: 2, maxPlayers: 10, maxSpareDefuses: Infinity },
  "good-vs-evil": { minPlayers: 2, maxPlayers: 5, maxSpareDefuses: 2 },
};

export class RuleError extends Error {}

/** The research supports the Imploding pack with the basic deck and Party Pack; Good vs Evil is not listed. */
export function implodingProblem(profile: ProfileId): string | null {
  return profile === "good-vs-evil" ? "Paket Imploding belum bisa dipakai dengan edisi Good vs Evil. Matikan Imploding atau pilih Original atau Party Pack." : null;
}

export function streakingProblem(profile: ProfileId): string | null {
  return profile === "good-vs-evil" ? "Paket Streaking belum bisa dipakai dengan edisi Good vs Evil. Matikan Streaking atau pilih Original atau Party Pack." : null;
}

export function barkingProblem(profile: ProfileId): string | null {
  return profile === "good-vs-evil" ? "Paket Barking belum bisa dipakai dengan edisi Good vs Evil. Matikan Barking atau pilih Original atau Party Pack." : null;
}

/** Zombie Kittens: how long the next turn waits after the Cats are slipped back ("Clairvoyance Now"). */
export const CLAIRVOYANCE_HOLD_MS = 5000;

/** The Zombie expansion goes on top of a base deck: Original or Party Pack. */
export function zombieProblem(profile: ProfileId): string | null {
  return profile === "original" || profile === "party-pack" ? null : "Paket Zombie hanya bisa dipakai dengan edisi Original atau Party Pack.";
}

/** Imploding lets the basic deck seat a sixth player; the Zombie expansion seats five at most (bigger tables are another product). */
export function maxPlayersFor(profile: ProfileId, imploding = false, zombie = false): number {
  const max = imploding && profile === "original" ? 6 : PROFILES[profile].maxPlayers;
  return zombie ? Math.min(max, 5) : max;
}

/**
 * Exploding Cats in a game: one per seat but one, or one per seat with the Streaking pack. The Imploding Cat takes one
 * of those places (without Streaking not at two players, who use one of each).
 */
export function explodingInGame(players: number, imploding = false, streaking = false): number {
  if (streaking) return players - (imploding ? 1 : 0);
  return imploding ? Math.max(1, players - 2) : players - 1;
}

interface BombFacts {
  imploding?: boolean;
  streaking?: boolean;
  players: ReadonlyArray<{ bomb: Card | null }>;
  danger: { source: "bomb"; bomb: Card; also?: Card[] } | { source: "burnt-charm" } | { source: "barking" } | null;
}

/**
 * Exploding Cats left in the draw pile as far as the table can tell: those in the game, less the ones that took a
 * player out, the one being defused or put back, and `seen` (the ones this viewer knows are in a hand). A Cat hidden in a hand by the Streaking Cat still counts, so nothing tells who holds it.
 */
export function bombsInPile(table: BombFacts, seen = 0): number {
  const { players, danger } = table;
  const gone = players.filter((player) => player.bomb && player.bomb.type !== "imploding").length;
  // A revived player's cards (`also`) wait to be put back too.
  const held = danger?.source === "bomb" ? [danger.bomb, ...(danger.also ?? [])].filter((card) => card?.type === "bomb").length : 0;
  return Math.max(0, explodingInGame(players.length, table.imploding, table.streaking) - gone - held - seen);
}

/** The chance that the next draw is an Exploding Cat, in whole percent. */
export function dangerPercent(bombs: number, cards: number): number {
  return cards <= 0 ? 0 : Math.min(100, Math.round((bombs / cards) * 100));
}

/**
 * The chance that drawing the top card is deadly. A face-up Imploding Cat on top is certain death and is seen by
 * all; face up elsewhere, the top card is known not to be it; face down, drawing it does no harm yet.
 */
export function drawRisk(table: BombFacts & { drawPileCount: number; implodingFaceUp?: boolean; implodingOnTop?: boolean; revealed?: readonly Card[] }, seen = 0): number {
  // Everyone knows the top card: the face-up Imploding Cat, or an Exploding Cat shown there ("Catomic Bomb").
  if (table.implodingOnTop || table.revealed?.[0]?.type === "bomb") return 100;
  // A top card everyone has seen, and it is no Cat.
  if (table.revealed?.[0] && table.revealed[0].type !== "imploding") return 0;
  return dangerPercent(bombsInPile(table, seen), table.drawPileCount - (table.implodingFaceUp ? 1 : 0));
}

/** A Nope sent in the last moment still counts when it reaches the server this much after the window's end. */
export const NOPE_GRACE_MS = 1500;

export const NOPE_SECONDS = [2, 3, 5, 7, 10] as const;

/**
 * The "no turn limit" choice (`turnSeconds` 0), for beginners: a day, longer than a room lives, so no decision runs
 * out. The Nope window stays timed, and an offline player is still moved on.
 */
export const UNTIMED_MS = 86_400_000;

export interface Settings {
  nopeSeconds?: number;
  turnSeconds?: number;
  /** The Imploding pack; absent means off. */
  imploding?: boolean;
  /** The Streaking pack; absent means off. */
  streaking?: boolean;
  /** The Barking pack; absent means off. */
  barking?: boolean;
  /** The Zombie expansion; absent means off. */
  zombie?: boolean;
}

export function timers({ nopeSeconds = 5, turnSeconds = 30 }: Settings): { nopeMs: number; turnMs: number } {
  if (!(NOPE_SECONDS as readonly number[]).includes(nopeSeconds)) throw new RuleError("Jendela Nope harus 2, 3, 5, 7, atau 10 detik.");
  if (turnSeconds !== 0 && (!Number.isInteger(turnSeconds) || turnSeconds < 10 || turnSeconds > 120)) throw new RuleError("Waktu giliran harus 10-120 detik, atau tanpa batas.");
  return { nopeMs: nopeSeconds * 1000, turnMs: turnSeconds === 0 ? UNTIMED_MS : turnSeconds * 1000 };
}

export type Combo = "pair" | "triple" | "five";

/** "Targeted Attack" may name its own player, except in Good vs Evil, whose rulebook says "another player". */
export const mayTargetSelf = (type: CardType | null | undefined, profile: ProfileId) => type === "targeted-attack" && profile !== "good-vs-evil";

/**
 * Which combo these titles make, if any. Three of a kind and five different take cat cards only; a pair may be any
 * title. "Feral Cat" stands for a cat card only; the gold charm for any title but Nope. In "five different", wild cards
 * fill cat titles that are not used yet. A "Clone" laid on a cat card of one's own copies it, making a pair.
 */
export function comboOf(types: readonly CardType[]): Combo | null {
  if (types.length === 2 && types.includes("clone") && types.some((type) => CARDS[type].timing === "combo")) return "pair";
  const real = types.filter((type) => type !== "gold-charm" && type !== "cat-feral");
  const titles = new Set(real);
  const cats = real.every((type) => CARDS[type].timing === "combo");
  if (types.length === 5) return cats && titles.size === real.length ? "five" : null;
  if ((types.length !== 2 && types.length !== 3) || titles.size > 1) return null;
  if (!cats && (types.length === 3 || types.includes("cat-feral"))) return null;
  if (types.includes("gold-charm") && real.includes("nope")) return null;
  // Two Barking Kittens are one play of their own, never a pair steal.
  if (real.includes("barking") && types.length === 2) return null;
  return types.length === 2 ? "pair" : "triple";
}

export function shuffle<T>(items: readonly T[], randomInt: RandomInt): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Expansion cards that two players leave in the box. */
const NOT_FOR_TWO: readonly CardType[] = ["attack-dead", "grave-robber", "feed-dead", "super-skip"];

/** Copies of each type that are in play for this table size, bombs and charms included. */
export function poolCounts(profile: ProfileId, playerCount: number, imploding = false, streaking = false, barking = false, zombie = false): Record<CardType, number> {
  return Object.fromEntries(
    CARD_TYPES.map((type) => {
      const left = zombie && playerCount === 2 && NOT_FOR_TWO.includes(type) ? (ZOMBIE_PACK[type] ?? 0) : 0;
      if (profile !== "party-pack" || type === "bomb") return [type, copiesIn(profile, type, imploding, streaking, barking, zombie) - left];
      if (zombie && type === "defuse") return [type, 0];
      const { partyPaw, partyPlain } = CARDS[type].counts;
      // The packs' cards all go in, whatever half of Party Pack is used.
      const added = packCopies(type, imploding, streaking, barking, zombie) - left;
      return [type, added + (playerCount <= 3 ? partyPaw : playerCount <= 7 ? partyPlain : partyPaw + partyPlain)];
    }),
  ) as Record<CardType, number>;
}

export interface Deal {
  hands: Card[][];
  drawPile: Card[];
  playmat: Card[];
  /** Cards of the box that take no part in this game. */
  removed: Card[];
  /** Barking pack: the cards under the crown. */
  stash: Card[];
}

export function deal(profile: ProfileId, playerCount: number, randomInt: RandomInt, imploding = false, streaking = false, barking = false, zombie = false): Deal {
  const limits = PROFILES[profile];
  if (!limits) throw new RuleError("Profil tidak dikenal.");
  const problem = (imploding ? implodingProblem(profile) : null) ?? (streaking ? streakingProblem(profile) : null) ?? (barking ? barkingProblem(profile) : null) ?? (zombie ? zombieProblem(profile) : null);
  if (problem) throw new RuleError(problem);
  const maxPlayers = maxPlayersFor(profile, imploding, zombie);
  if (!Number.isInteger(playerCount) || playerCount < limits.minPlayers || playerCount > maxPlayers) {
    throw new RuleError(`Jumlah pemain harus ${limits.minPlayers}-${maxPlayers}.`);
  }
  const types = CARD_TYPES.flatMap((type) => Array<CardType>(copiesIn(profile, type, imploding, streaking, barking, zombie)).fill(type));
  // Ids are random so that an id never tells which card it is.
  const numbers = shuffle(types.map((_, index) => index), randomInt);
  const unused: Card[] = types.map((type, index) => ({ id: `c${numbers[index]}`, type }));
  const pool = poolCounts(profile, playerCount, imploding, streaking, barking, zombie);
  const take = (type: CardType, count: number) => {
    const taken: Card[] = [];
    for (let i = unused.length - 1; i >= 0 && taken.length < count; i -= 1) if (unused[i]!.type === type) taken.push(...unused.splice(i, 1));
    return taken;
  };

  const playmat = [...take("gold-charm", pool["gold-charm"]), ...take("burnt-charm", pool["burnt-charm"])];
  const bombs = [...take("bomb", explodingInGame(playerCount, imploding, streaking)), ...take("imploding", pool.imploding)];
  const saver: CardType = zombie ? "zombie" : "defuse";
  const defuses = take(saver, pool[saver]);
  let deck = shuffle(
    CARD_TYPES.filter((type) => !["bomb", "imploding", saver, "gold-charm", "burnt-charm", "tower"].includes(type)).flatMap((type) => take(type, pool[type])),
    randomInt,
  );
  // The Stash is set aside before "Tower of Power" goes into the deck, so it never lies in it.
  const stash = barking ? deck.splice(0, STASH_SIZE) : [];
  if (barking) deck = shuffle([...deck, ...take("tower", pool.tower)], randomInt);
  const hands = Array.from({ length: playerCount }, () => [defuses.pop()!, ...deck.splice(0, HAND_SIZE)]);
  // Imploding changes nothing here: the edition's spares go back in. The Streaking sheet shuffles two back; the Barking sheet shuffles every spare back; the Streaking limit wins when both are in.
  // The Zombie expansion returns no spare: the Zombie Kittens left over are out of the game.
  const returned = defuses.splice(0, zombie ? 0 : streaking ? STREAKING_SPARE_DEFUSES : barking ? defuses.length : limits.maxSpareDefuses);
  return { hands, drawPile: shuffle([...deck, ...returned, ...bombs], randomInt), playmat, removed: [...unused, ...defuses], stash };
}
