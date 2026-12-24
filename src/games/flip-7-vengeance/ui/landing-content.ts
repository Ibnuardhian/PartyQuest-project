import type { ActionKind, Card, ModifierEffect, NumberCard } from "@/games/flip-7-vengeance/contract";

/** Copy and sample cards for the landing page. Effects described here must match `rules.ts`. */

const num = (id: string, value: number, special: NumberCard["special"] = null): Card => ({ kind: "NUMBER", id, value, special });
const act = (id: string, action: ActionKind): Card => ({ kind: "ACTION", id, action });
const mod = (id: string, effect: ModifierEffect): Card => ({ kind: "MODIFIER", id, effect });

export const NAV_LINKS = [
  { href: "#the-game", label: "Permainan" },
  { href: "#how-to-play", label: "Cara Main" },
  { href: "#the-cards", label: "Kartu" },
];

export const FAN: Card[] = [act("fan-steal", "STEAL"), num("fan-zero", 0, "ZERO"), num("fan-13", 13, "LUCKY_13"), act("fan-flip", "FLIP_FOUR")];

export const LOOP = [
  { name: "BUKA", tone: "teal", text: "Buka satu kartu lagi dan panjangkan barisanmu.", cards: [num("loop-3", 3), num("loop-8", 8)] },
  { name: "RISIKO", tone: "coral", text: "Angka kembar membuatmu BUST dan kehilangan skor ronde.", cards: [num("loop-11a", 11), num("loop-11b", 11)] },
  { name: "BERTAHAN", tone: "yellow", text: "STAY di saat yang tepat, kantongi poin, dan waspadai kartu aksi lawan.", cards: [num("loop-5", 5), num("loop-12", 12)] },
];

export const ACTION_MOMENTS = [
  { card: act("moment-steal", "STEAL"), title: "Steal", text: "Ambil satu kartu angka atau modifier milik lawan ke barisanmu." },
  { card: mod("moment-div", "DIV_2"), title: "Modifier ÷2", text: "Pangkas setengah jumlah angka seorang pemain." },
  { card: act("moment-four", "FLIP_FOUR"), title: "Flip Four", text: "Paksa seorang pemain menarik sampai empat kartu, kecuali ia BUST atau mencapai Flip 7 lebih dulu." },
];

export const SHOWCASE: Array<{ card: Card; name: string }> = [
  { card: num("show-4", 4), name: "Angka" },
  { card: num("show-zero", 0, "ZERO"), name: "The Zero" },
  { card: num("show-7", 7, "UNLUCKY_7"), name: "Unlucky 7" },
  { card: num("show-13", 13, "LUCKY_13"), name: "Lucky 13" },
  { card: mod("show-minus", "-6"), name: "Negative Modifier" },
  { card: act("show-swap", "SWAP"), name: "Swap" },
  { card: act("show-more", "JUST_ONE_MORE"), name: "Just One More" },
  { card: act("show-discard", "DISCARD"), name: "Discard" },
];
