import type { Card, CardEffect, CardVariant } from "@/games/nine-lives/contract";

/** Master data from docs/02 §1.1: 29 kinds, 91 cards. Copied without changing any number. */
const PURPLE_BLUE = ["#6366F1", "#3B82F6"] as const;
const BLUE_GREEN = ["#0284C7", "#10B981"] as const;
const YELLOW_GREEN = ["#EAB308", "#22C55E"] as const;

function numberTitle(value: number) {
  if (value < 0) return `Kurangi ${-value}`;
  if (value === 0) return "Tahan Angka";
  return `Tambah ${value}`;
}

const EFFECT_TEXT: Record<CardEffect, { title: (value: number) => string; desc: (value: number) => string }> = {
  NONE: { title: numberTitle, desc: (value) => value === 0 ? "Total meja tetap." : value < 0 ? `Total meja berkurang ${-value}.` : `Total meja bertambah ${value}.` },
  REVERSE: { title: () => "PUTAR BALIK", desc: (value) => `${value === 0 ? "Total meja tetap" : `Total meja bertambah ${value}`}, lalu arah giliran berbalik.` },
  SKIP: { title: () => "LEWATI", desc: (value) => `Total meja bertambah ${value}, lalu giliran 1 pemain berikutnya dilewati.` },
  SUPER_STEAL: { title: () => "RAMPAS 9", desc: (value) => `${value === 0 ? "Total meja tetap" : `Total meja bertambah ${value}`}. Jika pemain berikutnya langsung meledak, rampas hingga 9 kartu poin dari lawan pilihanmu.` },
  SET_TO_0: { title: () => "Reset Total Jadi 0", desc: () => "Total meja langsung menjadi 0." },
  SET_TO_9: { title: () => "Langsung Jadi 9!", desc: () => "Total meja langsung menjadi 9." },
};

function variant(no: number, value: number, effect: CardEffect, copies: number, colorName: string, colors: CardVariant["colors"]): CardVariant {
  const label = effect === "SET_TO_0" ? "SET KE 0" : effect === "SET_TO_9" ? "SET KE 9" : value < 0 ? `${value}` : `+${value}`;
  return { no, label, value, effect, copies, colorName, colors, indonesianTitle: EFFECT_TEXT[effect].title(value), indonesianDesc: EFFECT_TEXT[effect].desc(value) };
}

export const CARD_VARIANTS: readonly CardVariant[] = [
  variant(1, -2, "NONE", 4, "Ungu", ["#7C3AED"]),
  variant(2, -1, "NONE", 4, "Ungu", ["#8B5CF6"]),
  variant(3, 0, "REVERSE", 4, "Ungu / Biru", PURPLE_BLUE),
  variant(4, 0, "SUPER_STEAL", 5, "Ungu / Biru", PURPLE_BLUE),
  variant(5, 0, "NONE", 2, "Ungu / Biru", PURPLE_BLUE),
  variant(6, 1, "REVERSE", 3, "Biru", ["#2563EB"]),
  variant(7, 1, "SKIP", 4, "Biru", ["#2563EB"]),
  variant(8, 1, "SUPER_STEAL", 4, "Biru", ["#2563EB"]),
  variant(9, 1, "NONE", 6, "Biru", ["#2563EB"]),
  variant(10, 2, "REVERSE", 1, "Biru / Hijau", BLUE_GREEN),
  variant(11, 2, "SKIP", 3, "Biru / Hijau", BLUE_GREEN),
  variant(12, 2, "SUPER_STEAL", 4, "Biru / Hijau", BLUE_GREEN),
  variant(13, 2, "NONE", 4, "Biru / Hijau", BLUE_GREEN),
  variant(14, 3, "REVERSE", 1, "Hijau", ["#16A34A"]),
  variant(15, 3, "SKIP", 4, "Hijau", ["#16A34A"]),
  variant(16, 3, "SUPER_STEAL", 1, "Hijau", ["#16A34A"]),
  variant(17, 3, "NONE", 6, "Hijau", ["#16A34A"]),
  variant(18, 4, "REVERSE", 1, "Kuning / Hijau", YELLOW_GREEN),
  variant(19, 4, "SUPER_STEAL", 1, "Kuning / Hijau", YELLOW_GREEN),
  variant(20, 4, "NONE", 6, "Kuning / Hijau", YELLOW_GREEN),
  variant(21, 5, "SKIP", 1, "Oranye", ["#F97316"]),
  variant(22, 5, "SUPER_STEAL", 1, "Oranye", ["#F97316"]),
  variant(23, 5, "NONE", 5, "Oranye", ["#F97316"]),
  variant(24, 6, "SKIP", 1, "Merah Oranye", ["#EA580C"]),
  variant(25, 6, "NONE", 3, "Merah Oranye", ["#EA580C"]),
  variant(26, 7, "NONE", 3, "Merah Muda", ["#EC4899"]),
  variant(27, 8, "SUPER_STEAL", 1, "Pink Ungu", ["#D946EF"]),
  variant(28, 0, "SET_TO_0", 4, "Ungu", ["#6D28D9"]),
  variant(29, 0, "SET_TO_9", 4, "Ungu", ["#581C87"]),
];

/** Expected deck composition (docs/02 §1.2). */
export const DECK_SIZE = 91;
export const EXPECTED_COMPOSITION = { plain: 43, superSteal: 17, skip: 13, reverse: 10, setTotal: 8 } as const;

/** The full 91-card deck in table order, ids card_01 … card_91. */
export function buildDeck(): Card[] {
  const cards: Card[] = [];
  for (const { copies, no, ...rest } of CARD_VARIANTS) {
    for (let copy = 0; copy < copies; copy += 1) {
      cards.push({ ...rest, variantNo: no, id: `card_${String(cards.length + 1).padStart(2, "0")}` });
    }
  }
  return cards;
}

export function deckComposition(cards: readonly Pick<Card, "effect">[]) {
  const count = (effects: CardEffect[]) => cards.filter((card) => effects.includes(card.effect)).length;
  return { total: cards.length, plain: count(["NONE"]), superSteal: count(["SUPER_STEAL"]), skip: count(["SKIP"]), reverse: count(["REVERSE"]), setTotal: count(["SET_TO_0", "SET_TO_9"]) };
}

/** Throws when the master data drifts from 91 = 43 + 17 + 13 + 10 + 8 or ids are not unique. */
export function validateDeck(cards: readonly Card[] = buildDeck()) {
  const composition = deckComposition(cards);
  const expected = { total: DECK_SIZE, ...EXPECTED_COMPOSITION };
  for (const key of Object.keys(expected) as Array<keyof typeof expected>) {
    if (composition[key] !== expected[key]) throw new Error(`Dek Nine Lives tidak valid: ${key} ${composition[key]}, seharusnya ${expected[key]}.`);
  }
  if (new Set(cards.map((card) => card.id)).size !== cards.length) throw new Error("Dek Nine Lives tidak valid: id kartu ganda.");
  return composition;
}

/** Table total after playing `card` on `total` (SET KE 0/9 ignore the old total). */
export function totalAfter(total: number, card: Pick<Card, "effect" | "value">): number {
  if (card.effect === "SET_TO_0") return 0;
  if (card.effect === "SET_TO_9") return 9;
  return total + card.value;
}

/** "Lowest card" for the K6 auto-play: number value, with SET KE 0 as 0 and SET KE 9 as 9. */
export function cardRank(card: Pick<Card, "effect" | "value">): number {
  if (card.effect === "SET_TO_9") return 9;
  return card.value;
}
