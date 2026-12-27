/** Card registry for Release 1. Source of counts: docs/research (base-original-party.md, goodevil-zombie.md §1). */

export const PROFILE_IDS = ["original", "party-pack", "good-vs-evil", "recipes"] as const;
export type ProfileId = (typeof PROFILE_IDS)[number];

export const CARD_TYPES = [
  "bomb", "defuse", "nope", "attack", "targeted-attack", "skip", "favor", "shuffle", "see-3", "alter-3", "draw-bottom",
  "cat-taco", "cat-melon", "cat-potato", "cat-beard", "cat-rainbow", "cat-zombie", "cat-feral",
  "armageddon", "raising-heck", "reveal-3", "gold-charm", "burnt-charm", "reverse", "imploding",
  "streaking", "super-skip", "see-5", "alter-5", "swap-ends", "garbage", "catomic", "mark", "curse",
  "barking", "alter-now", "bury", "personal-attack", "share-future", "tower", "take-that", "potluck",
  "zombie", "attack-dead", "shuffle-now", "feed-dead", "clone", "grave-robber", "dig-deeper", "clairvoyance",
] as const;
export type CardType = (typeof CARD_TYPES)[number];

export interface Card {
  id: string;
  type: CardType;
  /** The Imploding Cat once it has been slipped back: drawing it now eliminates. */
  faceUp?: boolean;
  /** "Mark": face up to the other players while it stays in this hand. */
  marked?: boolean;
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

const CAT_TEXT = "Tidak punya efek sendiri. Kumpulkan kembarannya untuk membuat kombo.";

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
  "cat-taco": card("Tacocat", CAT_TEXT, [4, 3, 4, 4], "combo"),
  "cat-melon": card("Cattermelon", CAT_TEXT, [4, 3, 4, 4], "combo"),
  "cat-potato": card("Hairy Potato Cat", CAT_TEXT, [4, 3, 4, 4], "combo"),
  "cat-beard": card("Beard Cat", CAT_TEXT, [4, 3, 4, 4], "combo"),
  "cat-rainbow": card("Rainbow-Ralphing Cat", CAT_TEXT, [4, 3, 4, 0], "combo"),
  // Recipes for Disaster only.
  "cat-zombie": card("Zombie Cat", CAT_TEXT, [0, 0, 0, 0], "combo"),
  "cat-feral": card("Feral Cat", "Bisa menjadi kucing jenis apa saja dalam kombo.", [0, 2, 4, 4], "combo"),
  armageddon: card("Armageddon", "Adu Godcat lawan Devilcat dengan satu pemain. Giliranmu selesai.", [0, 0, 0, 3], "turn", { needsTarget: true }),
  "raising-heck": card("Raising Heck", "Ambil kartu paling bawah, simpan atau taruh di atas. Giliranmu selesai.", [0, 0, 0, 2], "turn"),
  "reveal-3": card("Reveal the Future (3x)", "Tiga kartu teratas diperlihatkan ke semua pemain.", [0, 0, 0, 3], "turn"),
  "gold-charm": card("Godcat", "Bisa dipakai sebagai kartu apa saja kecuali Nope, lalu kembali ke alas.", [0, 0, 0, 1], "any", { source: "playmat", destination: "playmat" }),
  "burnt-charm": card("Devilcat", "Pemegangnya harus memakai Defuse atau gugur.", [0, 0, 0, 1], "triggered", { source: "playmat", destination: "playmat" }),
  // Imploding pack only (IMPLODING_PACK): no edition holds them by itself.
  reverse: card("Reverse", "Balik arah giliran dan akhiri satu giliran tanpa menarik (paket Imploding).", [0, 0, 0, 0], "turn"),
  imploding: card("Imploding Cat", "Tarikan pertama: selipkan lagi secara terbuka. Ditarik saat terbuka: gugur, tanpa Defuse atau Nope (paket Imploding).", [0, 0, 0, 0], "triggered", { source: "draw", destination: "out" }),
  // Streaking pack only (STREAKING_PACK).
  streaking: card("Streaking Cat", "Selama di tanganmu, kamu boleh menyimpan satu Exploding Cat diam-diam. Kalau kartu ini lepas, Cat itu meledak (paket Streaking).", [0, 0, 0, 0], "triggered"),
  "super-skip": card("Super Skip", "Akhiri semua giliran terutang tanpa menarik (paket Streaking).", [0, 0, 0, 0], "turn"),
  "see-5": card("See the Future (5x)", "Lihat diam-diam lima kartu teratas (paket Streaking).", [0, 0, 0, 0], "turn"),
  "alter-5": card("Alter the Future (5x)", "Lihat lima kartu teratas dan atur ulang urutannya (paket Streaking).", [0, 0, 0, 0], "turn"),
  "swap-ends": card("Swap Top and Bottom", "Tukar kartu teratas dan terbawah tanpa melihatnya (paket Streaking).", [0, 0, 0, 0], "turn"),
  garbage: card("Garbage Collection", "Setiap pemain yang punya kartu memasukkan satu kartu pilihannya ke tumpukan, lalu dikocok (paket Streaking).", [0, 0, 0, 0], "turn"),
  catomic: card("Catomic Bomb", "Semua Exploding Cat di tumpukan diperlihatkan lalu ditaruh tertutup di atas. Satu giliranmu selesai tanpa menarik (paket Streaking).", [0, 0, 0, 0], "turn"),
  mark: card("Mark", "Satu kartu acak milik lawan jadi terlihat oleh semua sampai lepas dari tangannya (paket Streaking).", [0, 0, 0, 0], "turn", { needsTarget: true }),
  curse: card("Curse of the Cat Butt", "Lawan bermain tanpa melihat tangannya sampai berhasil menarik kartu tanpa meledak (paket Streaking).", [0, 0, 0, 0], "turn", { needsTarget: true }),
  // Barking pack only (BARKING_PACK).
  barking: card("Barking Kitten", "Cari pasangannya: pemegang yang lain harus Defuse atau gugur. Punya dua: pilih sasaran. Tidak bisa di-Nope (paket Barking).", [0, 0, 0, 0], "turn", { cancellable: false }),
  "alter-now": card("Alter the Future (3x) Now", "Lihat dan atur tiga kartu teratas, kapan saja di luar aksi lain (paket Barking).", [0, 0, 0, 0], "any"),
  bury: card("Bury", "Tarik kartu teratas, lihat, selipkan lagi diam-diam. Giliranmu selesai (paket Barking).", [0, 0, 0, 0], "turn"),
  "personal-attack": card("Personal Attack (3x)", "Kamu sendiri main tiga giliran (paket Barking).", [0, 0, 0, 0], "turn"),
  "share-future": card("Share the Future (3x)", "Atur tiga kartu teratas, lalu pemain berikutnya ikut melihatnya (paket Barking).", [0, 0, 0, 0], "turn"),
  tower: card("Tower of Power", "Pakai mahkota: selama Stash tersisa, pencurian terhadapmu mengambil dari Stash (paket Barking).", [0, 0, 0, 0], "turn"),
  "take-that": card("I'll Take That", "Kartu berikutnya yang ditarik lawan menjadi milikmu (paket Barking).", [0, 0, 0, 0], "turn", { needsTarget: true }),
  potluck: card("Potluck", "Setiap pemain yang punya kartu menaruh satu kartu pilihannya di atas tumpukan (paket Barking).", [0, 0, 0, 0], "turn"),
  // Zombie Kittens expansion only (ZOMBIE_PACK).
  zombie: card("Zombie Kitten", "Jinakkan Exploding Cat dan hidupkan satu pemain yang gugur, lalu selipkan lagi diam-diam semua Cat-nya (paket Zombie).", [0, 0, 0, 0], "triggered"),
  "attack-dead": card("Attack of the Dead", "Selesai tanpa menarik. Pemain berikutnya main tiga giliran untuk tiap pemain yang gugur (paket Zombie).", [0, 0, 0, 0], "turn"),
  "shuffle-now": card("Shuffle Now", "Acak tumpukan tarik, kapan saja di luar aksi lain. Boleh dimainkan pemain gugur (paket Zombie).", [0, 0, 0, 0], "any"),
  "feed-dead": card("Feed the Dead Now", "Setiap pemain hidup selain kamu memberi satu kartu pilihannya ke satu pemain gugur. Boleh dimainkan pemain gugur (paket Zombie).", [0, 0, 0, 0], "any", { needsTarget: true }),
  clone: card("Clone", "Menjadi salinan kartu teratas tumpukan buang. Hanya di giliranmu (paket Zombie).", [0, 0, 0, 0], "turn"),
  "grave-robber": card("Grave Robber", "Setiap pemain gugur yang punya kartu memasukkan satu kartu pilihannya ke tumpukan, lalu dikocok (paket Zombie).", [0, 0, 0, 0], "turn"),
  "dig-deeper": card("Dig Deeper", "Lihat kartu teratas: simpan, atau kembalikan dan ambil kartu di bawahnya (paket Zombie).", [0, 0, 0, 0], "turn"),
  clairvoyance: card("Clairvoyance Now", "Lihat di mana Exploding Cat diselipkan setelah Zombie Kitten. Boleh dimainkan pemain gugur (paket Zombie).", [0, 0, 0, 0], "any"),
};

/** The 20 cards of the Imploding pack, added on top of an edition (docs/research/expansions.md §1). */
export const IMPLODING_PACK: Partial<Record<CardType, number>> = {
  imploding: 1, reverse: 4, "draw-bottom": 4, "cat-feral": 4, "alter-3": 4, "targeted-attack": 3,
};

/** The 15 cards of the Streaking pack (§2), the extra Exploding Cat among them. */
export const STREAKING_PACK: Partial<Record<CardType, number>> = {
  streaking: 1, bomb: 1, "super-skip": 1, "see-5": 1, "alter-5": 1, "swap-ends": 3, garbage: 1, catomic: 1, mark: 3, curse: 2,
};

/** The 20 cards of the Barking pack (§3). */
export const BARKING_PACK: Partial<Record<CardType, number>> = {
  barking: 2, "alter-now": 2, bury: 2, "personal-attack": 4, "share-future": 2, tower: 1, "take-that": 4, "super-skip": 1, potluck: 2,
};

/** The 22 cards of the Zombie Kittens expansion (docs/research/zombie-expansions.md §2); it takes the Defuses' place. */
export const ZOMBIE_PACK: Partial<Record<CardType, number>> = {
  zombie: 5, clone: 2, clairvoyance: 2, "super-skip": 2, "dig-deeper": 4, "feed-dead": 2, "grave-robber": 1, "attack-dead": 3, "shuffle-now": 1,
};

export function packCopies(type: CardType, imploding = false, streaking = false, barking = false, zombie = false): number {
  return (imploding ? (IMPLODING_PACK[type] ?? 0) : 0) + (streaking ? (STREAKING_PACK[type] ?? 0) : 0) + (barking ? (BARKING_PACK[type] ?? 0) : 0)
    + (zombie ? (ZOMBIE_PACK[type] ?? 0) : 0);
}

export function copiesIn(profile: ProfileId, type: CardType, imploding = false, streaking = false, barking = false, zombie = false): number {
  // With the Zombie expansion every Defuse stays in the box.
  if (zombie && type === "defuse") return 0;
  return baseCopies(profile, type) + packCopies(type, imploding, streaking, barking, zombie);
}

function baseCopies(profile: ProfileId, type: CardType): number {
  const { counts } = CARDS[type];
  if (profile === "original") return counts.original;
  if (profile === "good-vs-evil") return counts.goodVsEvil;
  // A recipe's deck is its own table (recipes.ts).
  if (profile === "recipes") return 0;
  return counts.partyPaw + counts.partyPlain;
}
