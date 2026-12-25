/** Card registry for Release 1. Source of counts: docs/research (base-original-party.md, goodevil-zombie.md §1). */

export const PROFILE_IDS = ["original", "party-pack", "good-vs-evil"] as const;
export type ProfileId = (typeof PROFILE_IDS)[number];

export const CARD_TYPES = [
  "bomb", "defuse", "nope", "attack", "targeted-attack", "skip", "favor", "shuffle", "see-3", "alter-3", "draw-bottom",
  "spark-rocket", "spark-wheel", "spark-fountain", "spark-flare", "spark-bloom", "spark-wild",
  "armageddon", "raising-heck", "reveal-3", "gold-charm", "burnt-charm",
] as const;
export type CardType = (typeof CARD_TYPES)[number];

export interface Card {
  id: string;
  type: CardType;
}

/** `turn`: own turn before drawing. `any`: also outside the turn. `triggered`: answers an event. `combo`: only inside a combo. */
export type CardTiming = "turn" | "any" | "triggered" | "combo";
export type CardZone = "draw" | "hand" | "discard" | "playmat" | "out";

export interface CardDefinition {
  /** Indonesian display name. */
  name: string;
  description: string;
  /** `paw` and `plain` are the two halves of the Party Pack pool split. */
  counts: { original: number; partyPaw: number; partyPlain: number; goodVsEvil: number };
  timing: CardTiming;
  needsTarget: boolean;
  /** Whether a Nope may cancel it. */
  cancellable: boolean;
  source: CardZone;
  destination: CardZone;
}

function card(
  name: string,
  description: string,
  [original, partyPaw, partyPlain, goodVsEvil]: [number, number, number, number],
  timing: CardTiming,
  extra: Partial<Pick<CardDefinition, "needsTarget" | "cancellable" | "source" | "destination">> = {},
): CardDefinition {
  return {
    name,
    description,
    counts: { original, partyPaw, partyPlain, goodVsEvil },
    timing,
    needsTarget: false,
    cancellable: timing !== "triggered",
    source: "hand",
    destination: "discard",
    ...extra,
  };
}

const SPARK_TEXT = "Tidak punya efek sendiri. Kumpulkan kembarannya untuk membuat kombo.";

export const CARDS: Record<CardType, CardDefinition> = {
  bomb: card("Exploding Cat", "Kamu gugur, kecuali memakai Defuse.", [4, 0, 9, 4], "triggered", { source: "draw", destination: "out" }),
  defuse: card("Defuse", "Jinakkan Exploding Cat, lalu selipkan lagi diam-diam ke tumpukan.", [6, 3, 7, 6], "triggered"),
  nope: card("Nope", "Batalkan aksi pemain lain. Bisa dibalas dengan Nope lagi.", [5, 4, 5, 5], "any"),
  attack: card("Attack (2x)", "Selesai tanpa menarik. Pemain berikutnya main dua giliran.", [4, 2, 3, 2], "turn"),
  "targeted-attack": card("Targeted Attack (2x)", "Selesai tanpa menarik. Pemain pilihanmu main dua giliran.", [0, 2, 3, 2], "turn", { needsTarget: true }),
  skip: card("Skip", "Akhiri satu giliran tanpa menarik kartu.", [4, 4, 6, 0], "turn"),
  favor: card("Favor", "Satu pemain memberimu satu kartu pilihannya.", [4, 2, 4, 4], "turn", { needsTarget: true }),
  shuffle: card("Shuffle", "Acak tumpukan tarik.", [4, 2, 4, 2], "turn"),
  "see-3": card("See the Future (3x)", "Lihat diam-diam tiga kartu teratas.", [5, 3, 3, 0], "turn"),
  "alter-3": card("Alter the Future (3x)", "Lihat tiga kartu teratas dan atur ulang urutannya.", [0, 2, 4, 0], "turn"),
  "draw-bottom": card("Draw from the Bottom", "Akhiri giliran dengan menarik kartu paling bawah.", [0, 3, 4, 0], "turn"),
  "spark-rocket": card("Kembang Api Roket", SPARK_TEXT, [4, 3, 4, 4], "combo"),
  "spark-wheel": card("Kembang Api Cakram", SPARK_TEXT, [4, 3, 4, 4], "combo"),
  "spark-fountain": card("Kembang Api Air Mancur", SPARK_TEXT, [4, 3, 4, 4], "combo"),
  "spark-flare": card("Kembang Api Obor", SPARK_TEXT, [4, 3, 4, 4], "combo"),
  "spark-bloom": card("Kembang Api Mekar", SPARK_TEXT, [4, 3, 4, 0], "combo"),
  "spark-wild": card("Kembang Api Liar", "Bisa menjadi kembang api jenis apa saja dalam kombo.", [0, 2, 4, 4], "combo"),
  armageddon: card("Armageddon", "Adu Jimat Emas lawan Jimat Gosong dengan satu pemain. Giliranmu selesai.", [0, 0, 0, 3], "turn", { needsTarget: true }),
  "raising-heck": card("Raising Heck", "Ambil kartu paling bawah, simpan atau taruh di atas. Giliranmu selesai.", [0, 0, 0, 2], "turn"),
  "reveal-3": card("Reveal the Future (3x)", "Tiga kartu teratas diperlihatkan ke semua pemain.", [0, 0, 0, 3], "turn"),
  "gold-charm": card("Jimat Emas", "Bisa dipakai sebagai kartu apa saja kecuali Nope, lalu kembali ke alas.", [0, 0, 0, 1], "any", { source: "playmat", destination: "playmat" }),
  "burnt-charm": card("Jimat Gosong", "Pemegangnya harus memakai Defuse atau gugur.", [0, 0, 0, 1], "triggered", { source: "playmat", destination: "playmat" }),
};

export function copiesIn(profile: ProfileId, type: CardType): number {
  const { counts } = CARDS[type];
  if (profile === "original") return counts.original;
  if (profile === "good-vs-evil") return counts.goodVsEvil;
  return counts.partyPaw + counts.partyPlain;
}
