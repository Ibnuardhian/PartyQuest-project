/** Profiles, player limits, and setup (docs/research A.2, B.2, goodevil 1.2). Randomness is always injected. */

import { CARDS, CARD_TYPES, copiesIn, IMPLODING_PACK, type Card, type CardType, type ProfileId } from "./cards";

/** Uniform integer in [0, maxExclusive). The server passes `crypto.randomInt`. */
export type RandomInt = (maxExclusive: number) => number;

export const HAND_SIZE = 7;
export const PEEK_SIZE = 3;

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

/** The pack lets the basic deck seat a sixth player. */
export function maxPlayersFor(profile: ProfileId, imploding = false): number {
  return imploding && profile === "original" ? 6 : PROFILES[profile].maxPlayers;
}

/** Exploding Cats in a game: one per seat but one. The Imploding Cat takes one of those places, except at two players. */
export function explodingInGame(players: number, imploding = false): number {
  return imploding ? Math.max(1, players - 2) : players - 1;
}

interface BombFacts {
  imploding?: boolean;
  players: ReadonlyArray<{ bomb: Card | null }>;
  danger: { source: "bomb"; bomb: Card } | { source: "burnt-charm" } | null;
}

/**
 * Exploding Cats left in the draw pile, from public facts alone: those in the game, less the ones that took a
 * player out and the one being defused or put back. The Imploding Cat is not one of them.
 */
export function bombsInPile(table: BombFacts): number {
  const { players, danger } = table;
  const gone = players.filter((player) => player.bomb && player.bomb.type !== "imploding").length;
  const held = danger?.source === "bomb" && danger.bomb?.type !== "imploding" ? 1 : 0;
  return explodingInGame(players.length, table.imploding) - gone - held;
}

/** The chance that the next draw is an Exploding Cat, in whole percent. */
export function dangerPercent(bombs: number, cards: number): number {
  return cards <= 0 ? 0 : Math.min(100, Math.round((bombs / cards) * 100));
}

/**
 * The chance that drawing the top card is deadly. A face-up Imploding Cat on top is certain death and is seen by
 * all; face up elsewhere, the top card is known not to be it; face down, drawing it does no harm yet.
 */
export function drawRisk(table: BombFacts & { drawPileCount: number; implodingFaceUp?: boolean; implodingOnTop?: boolean }): number {
  if (table.implodingOnTop) return 100;
  return dangerPercent(bombsInPile(table), table.drawPileCount - (table.implodingFaceUp ? 1 : 0));
}

export const NOPE_SECONDS = [3, 5, 7] as const;

export interface Settings {
  nopeSeconds?: number;
  turnSeconds?: number;
  /** The Imploding pack; absent means off. */
  imploding?: boolean;
}

export function timers({ nopeSeconds = 5, turnSeconds = 30 }: Settings): { nopeMs: number; turnMs: number } {
  if (!(NOPE_SECONDS as readonly number[]).includes(nopeSeconds)) throw new RuleError("Jendela Nope harus 3, 5, atau 7 detik.");
  if (!Number.isInteger(turnSeconds) || turnSeconds < 10 || turnSeconds > 120) throw new RuleError("Waktu giliran harus 10-120 detik.");
  return { nopeMs: nopeSeconds * 1000, turnMs: turnSeconds * 1000 };
}

export type Combo = "pair" | "triple" | "five";

/**
 * Which combo these titles make, if any. "Feral Cat" stands for a cat card only; the gold charm for any
 * title but Nope. In "five different", wild cards fill titles that are not used yet.
 */
/** "Targeted Attack" may name its own player, except in Good vs Evil, whose rulebook says "another player". */
export const mayTargetSelf = (type: CardType | null | undefined, profile: ProfileId) => type === "targeted-attack" && profile !== "good-vs-evil";

export function comboOf(types: readonly CardType[]): Combo | null {
  const real = types.filter((type) => type !== "gold-charm" && type !== "cat-feral");
  const titles = new Set(real);
  if (types.length === 5) return titles.size === real.length ? "five" : null;
  if ((types.length !== 2 && types.length !== 3) || titles.size > 1) return null;
  if (types.includes("cat-feral") && real.some((type) => !type.startsWith("cat-"))) return null;
  if (types.includes("gold-charm") && real.includes("nope")) return null;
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

/** Copies of each type that are in play for this table size, bombs and charms included. */
export function poolCounts(profile: ProfileId, playerCount: number, imploding = false): Record<CardType, number> {
  return Object.fromEntries(
    CARD_TYPES.map((type) => {
      if (profile !== "party-pack" || type === "bomb") return [type, copiesIn(profile, type, imploding)];
      const { partyPaw, partyPlain } = CARDS[type].counts;
      // The pack's cards all go in, whatever half of Party Pack is used.
      const added = imploding ? (IMPLODING_PACK[type] ?? 0) : 0;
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
}

export function deal(profile: ProfileId, playerCount: number, randomInt: RandomInt, imploding = false): Deal {
  const limits = PROFILES[profile];
  if (!limits) throw new RuleError("Profil tidak dikenal.");
  const problem = imploding ? implodingProblem(profile) : null;
  if (problem) throw new RuleError(problem);
  const maxPlayers = maxPlayersFor(profile, imploding);
  if (!Number.isInteger(playerCount) || playerCount < limits.minPlayers || playerCount > maxPlayers) {
    throw new RuleError(`Jumlah pemain harus ${limits.minPlayers}-${maxPlayers}.`);
  }
  const types = CARD_TYPES.flatMap((type) => Array<CardType>(copiesIn(profile, type, imploding)).fill(type));
  // Ids are random so that an id never tells which card it is.
  const numbers = shuffle(types.map((_, index) => index), randomInt);
  const unused: Card[] = types.map((type, index) => ({ id: `c${numbers[index]}`, type }));
  const pool = poolCounts(profile, playerCount, imploding);
  const take = (type: CardType, count: number) => {
    const taken: Card[] = [];
    for (let i = unused.length - 1; i >= 0 && taken.length < count; i -= 1) if (unused[i]!.type === type) taken.push(...unused.splice(i, 1));
    return taken;
  };

  const playmat = [...take("gold-charm", pool["gold-charm"]), ...take("burnt-charm", pool["burnt-charm"])];
  const bombs = [...take("bomb", explodingInGame(playerCount, imploding)), ...take("imploding", pool.imploding)];
  const defuses = take("defuse", pool.defuse);
  const deck = shuffle(
    CARD_TYPES.filter((type) => !["bomb", "imploding", "defuse", "gold-charm", "burnt-charm"].includes(type)).flatMap((type) => take(type, pool[type])),
    randomInt,
  );
  const hands = Array.from({ length: playerCount }, () => [defuses.pop()!, ...deck.splice(0, HAND_SIZE)]);
  // With an expansion every player gets one Defuse and the rest stay in the box (decision K6).
  const returned = defuses.splice(0, imploding ? 0 : limits.maxSpareDefuses);
  return { hands, drawPile: shuffle([...deck, ...returned, ...bombs], randomInt), playmat, removed: [...unused, ...defuses] };
}
