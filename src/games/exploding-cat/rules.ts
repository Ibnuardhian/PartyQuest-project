/** Profiles, player limits, and setup (docs/research A.2, B.2, goodevil 1.2). Randomness is always injected. */

import { CARDS, CARD_TYPES, copiesIn, type Card, type CardType, type ProfileId } from "./cards";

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

export const NOPE_SECONDS = [3, 5, 7] as const;

export interface Settings {
  nopeSeconds?: number;
  turnSeconds?: number;
}

export function timers({ nopeSeconds = 5, turnSeconds = 30 }: Settings): { nopeMs: number; turnMs: number } {
  if (!(NOPE_SECONDS as readonly number[]).includes(nopeSeconds)) throw new RuleError("Jendela Nope harus 3, 5, atau 7 detik.");
  if (!Number.isInteger(turnSeconds) || turnSeconds < 10 || turnSeconds > 120) throw new RuleError("Waktu giliran harus 10-120 detik.");
  return { nopeMs: nopeSeconds * 1000, turnMs: turnSeconds * 1000 };
}

export type Combo = "pair" | "triple" | "five";

/**
 * Which combo these titles make, if any. "Kembang Api Liar" stands for a cat card only; the gold charm for any
 * title but Nope. In "five different", wild cards fill titles that are not used yet.
 */
export function comboOf(types: readonly CardType[]): Combo | null {
  const real = types.filter((type) => type !== "gold-charm" && type !== "spark-wild");
  const titles = new Set(real);
  if (types.length === 5) return titles.size === real.length ? "five" : null;
  if ((types.length !== 2 && types.length !== 3) || titles.size > 1) return null;
  if (types.includes("spark-wild") && real.some((type) => !type.startsWith("spark-"))) return null;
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
export function poolCounts(profile: ProfileId, playerCount: number): Record<CardType, number> {
  return Object.fromEntries(
    CARD_TYPES.map((type) => {
      if (profile !== "party-pack" || type === "bomb") return [type, copiesIn(profile, type)];
      const { partyPaw, partyPlain } = CARDS[type].counts;
      return [type, playerCount <= 3 ? partyPaw : playerCount <= 7 ? partyPlain : partyPaw + partyPlain];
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

export function deal(profile: ProfileId, playerCount: number, randomInt: RandomInt): Deal {
  const limits = PROFILES[profile];
  if (!limits) throw new RuleError("Profil tidak dikenal.");
  if (!Number.isInteger(playerCount) || playerCount < limits.minPlayers || playerCount > limits.maxPlayers) {
    throw new RuleError(`Jumlah pemain harus ${limits.minPlayers}-${limits.maxPlayers}.`);
  }
  const types = CARD_TYPES.flatMap((type) => Array<CardType>(copiesIn(profile, type)).fill(type));
  // Ids are random so that an id never tells which card it is.
  const numbers = shuffle(types.map((_, index) => index), randomInt);
  const unused: Card[] = types.map((type, index) => ({ id: `c${numbers[index]}`, type }));
  const pool = poolCounts(profile, playerCount);
  const take = (type: CardType, count: number) => {
    const taken: Card[] = [];
    for (let i = unused.length - 1; i >= 0 && taken.length < count; i -= 1) if (unused[i]!.type === type) taken.push(...unused.splice(i, 1));
    return taken;
  };

  const playmat = [...take("gold-charm", pool["gold-charm"]), ...take("burnt-charm", pool["burnt-charm"])];
  const bombs = take("bomb", playerCount - 1);
  const defuses = take("defuse", pool.defuse);
  const deck = shuffle(
    CARD_TYPES.filter((type) => !["bomb", "defuse", "gold-charm", "burnt-charm"].includes(type)).flatMap((type) => take(type, pool[type])),
    randomInt,
  );
  const hands = Array.from({ length: playerCount }, () => [defuses.pop()!, ...deck.splice(0, HAND_SIZE)]);
  const returned = defuses.splice(0, limits.maxSpareDefuses);
  return { hands, drawPile: shuffle([...deck, ...returned, ...bombs], randomInt), playmat, removed: [...unused, ...defuses] };
}
