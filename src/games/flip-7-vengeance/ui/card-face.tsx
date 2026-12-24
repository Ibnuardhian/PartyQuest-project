"use client";

import { useEffect, type ReactNode } from "react";
import "./card-face.css";
import { installCardTips } from "./card-tips";
import type { ActionKind, Card, PendingActionType } from "@/games/flip-7-vengeance/contract";

/** Indonesian-screen label for a pending Action/Modifier kind, shared by the TV and phone screens. */
export const ACTION_LABEL: Record<PendingActionType, string> = {
  MODIFIER: "Negative Modifier",
  JUST_ONE_MORE: "Just One More",
  FLIP_FOUR: "Flip Four",
  SWAP: "Swap",
  STEAL: "Steal",
  DISCARD: "Discard",
};

/**
 * One-line card label for the Last Action Banner and every card's accessible name. The Zero/Unlucky 7/Lucky 13 each
 * get a text suffix, not just a colour, since whether a 13 is Lucky decides everyone's bust risk (never color-only).
 */
export function cardLabel(card: Card): string {
  if (card.kind === "NUMBER") {
    const base = String(card.value);
    if (card.special === "ZERO") return `${base} · Zero`;
    if (card.special === "UNLUCKY_7") return `${base} · Unlucky`;
    if (card.special === "LUCKY_13") return `${base} · Lucky`;
    return base;
  }
  if (card.kind === "MODIFIER") return card.effect === "DIV_2" ? "÷2" : card.effect;
  return ACTION_LABEL[card.action];
}

export type CardSize = "hero" | "tv" | "tv-small" | "mini";

const ACTION_TEXT: Record<ActionKind, string> = {
  SWAP: "Tukar satu kartu angka atau modifier antara dua pemain.",
  STEAL: "Ambil satu kartu angka atau modifier milik lawan ke barisanmu.",
  DISCARD: "Buang satu kartu angka atau modifier dari barisan seorang pemain.",
  JUST_ONE_MORE: "Target menarik satu kartu lagi. Kalau tidak BUST, ia wajib STAY, juga saat memegang The Zero.",
  FLIP_FOUR: "Target menarik sampai empat kartu. Selesai lebih awal kalau ia BUST atau mencapai Flip 7.",
};

/** What the card does, in the words shown on hover, tap, and focus. Must match `rules.ts` and the engine. */
export function cardDescription(card: Card): string {
  if (card.kind === "ACTION") return ACTION_TEXT[card.action];
  if (card.kind === "MODIFIER") {
    return card.effect === "DIV_2" ? "Membagi dua jumlah angka pemain yang memegangnya (dibulatkan ke bawah), sebelum pengurangan modifier lain." : `Mengurangi ${card.effect.slice(1)} poin dari skor ronde pemain yang memegangnya.`;
  }
  if (card.special === "ZERO") return "Selama ada di barismu, angka rondemu dihitung 0 (kecuali mencapai Flip 7). Kamu tidak boleh STAY dan HIT berjalan otomatis.";
  if (card.special === "UNLUCKY_7") return "Saat masuk ke barismu (ditarik, dicuri, atau ditukar), semua angka dan modifier lain dibuang.";
  if (card.special === "LUCKY_13") return "Dengan kartu ini kamu boleh memegang dua angka 13 tanpa BUST.";
  return `Angka ${card.value}. Deck berisi ${card.value} kartu angka ini, dan angka kembar membuatmu BUST.`;
}

const svg = (children: ReactNode, className: string) => <svg className={className} viewBox="0 0 48 48" fill="none" stroke="#1D3576" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{children}</svg>;
const bolt = (fill: string) => <path d="M37 24 28 36h6l-3 10 12-15h-7l4-7z" fill={fill} />;
const miniCard = (x: number, y: number, rotate = 0) => <rect x={x} y={y} width="18" height="26" rx="3" fill="#FFF2D5" transform={rotate ? `rotate(${rotate} 24 40)` : undefined} />;

const ACTION_ICON: Record<ActionKind, ReactNode> = {
  SWAP: <>{miniCard(4, 8)}{miniCard(26, 8)}<path d="M8 40c6-10 12 4 18-6s8-18 14-16" stroke="#1E9E49" strokeWidth="5" /><circle cx="40" cy="17" r="3.5" fill="#1E9E49" />{bolt("#1E9E49")}</>,
  JUST_ONE_MORE: <>{miniCard(14, 4)}<path d="M19 13c0-6 9-6 8 0-1 3-4 3-4 7m0 5v.5" /><rect x="6" y="30" width="14" height="11" rx="2" fill="#FFD447" /><path d="M9 30v-3a4 4 0 0 1 8 0v3" />{bolt("#1976B9")}</>,
  STEAL: <>{miniCard(10, 10)}<path d="M42 4 40 12 22 30l-4-4L36 8z" fill="#FFF2D5" /><path d="m13 23 12 12M18 30l-9 9" strokeWidth="4" />{bolt("#E95D43")}</>,
  DISCARD: <><path d="M24 46C10 44 8 30 16 20c1 6 4 7 6 7-3-10 2-19 10-24-2 9 12 17 8 30-2 8-8 13-16 13z" fill="#E95D43" />{miniCard(14, 14)}{bolt("#E95D43")}</>,
  FLIP_FOUR: <>{miniCard(15, 8, -36)}{miniCard(15, 8, -12)}{miniCard(15, 8, 12)}{miniCard(15, 8, 36)}{bolt("#E88224")}</>,
};

const NUMBER_ICON = {
  ZERO: svg(<><rect x="10" y="21" width="28" height="22" rx="4" fill="#F2C94C" strokeWidth="4" /><path d="M16 21v-6a8 8 0 0 1 16 0v6" strokeWidth="5" /></>, "f7c-icon"),
  LUCKY_13: svg(<path d="M24 5l5.6 12 13.4 1.6-10 9 2.7 13.2L24 34.2 12.3 40.8 15 27.6l-10-9L18.4 17z" fill="#F2C94C" strokeWidth="4" />, "f7c-icon"),
  UNLUCKY_7: svg(<><circle cx="24" cy="24" r="18" strokeWidth="6" /><path d="m12 36 24-24" strokeWidth="6" /></>, "f7c-icon"),
};

/** One bar for 1-4, two for 5-9, three for 10-13, so the risk tier never depends on colour alone. */
const tierIcon = (bars: number) => svg(<>{Array.from({ length: bars }, (_, index) => <path key={index} d={`M8 ${12 + index * 12}h32`} strokeWidth="6" />)}</>, "f7c-icon");

/**
 * The only playing-card face in the game. The left 35% carries value and category, since TV rows overlap.
 * `tip={false}` for decoration or where the text is already on screen; `focusable={false}` inside a button.
 */
export function CardFace({ card, size, tip = true, focusable = true, mark }: { card: Card; size: CardSize; tip?: boolean; focusable?: boolean; mark?: string }) {
  useEffect(() => { if (tip) installCardTips(); }, [tip]);
  let tone: string;
  let value: string | null = null;
  let icon: ReactNode;
  let art: ReactNode;
  let ribbons: string[] = [];
  if (card.kind === "NUMBER") {
    value = String(card.value);
    art = <b className="f7c-art">{value}</b>;
    if (card.special === "ZERO") { tone = "is-rainbow is-zero"; icon = NUMBER_ICON.ZERO; ribbons = ["THE ZERO"]; }
    else if (card.special === "UNLUCKY_7") { tone = "is-unlucky"; icon = NUMBER_ICON.UNLUCKY_7; ribbons = ["UNLUCKY"]; }
    else if (card.special === "LUCKY_13") { tone = "is-rainbow is-lucky"; icon = NUMBER_ICON.LUCKY_13; ribbons = ["LUCKY"]; }
    else {
      const tier = card.value <= 4 ? 1 : card.value <= 9 ? 2 : 3;
      tone = `is-number n-${card.value}`;
      icon = tierIcon(tier);
    }
  } else if (card.kind === "MODIFIER") {
    value = cardLabel(card);
    tone = card.effect === "DIV_2" ? "is-modifier is-div" : "is-modifier";
    icon = svg(<path d="M24 8v30M12 27l12 13 12-13" strokeWidth="7" />, "f7c-icon");
    art = <b className="f7c-art">{value}</b>;
  } else {
    tone = `is-action is-${card.action.toLowerCase().replaceAll("_", "-")}`;
    icon = svg(ACTION_ICON[card.action], "f7c-symbol");
    art = svg(ACTION_ICON[card.action], "f7c-art");
    ribbons = card.action === "FLIP_FOUR" ? ["FLIP", "FOUR"] : [ACTION_LABEL[card.action].toUpperCase()];
  }
  const description = tip ? cardDescription(card) : undefined;
  // aria-description is global in ARIA 1.3; the lint rule's role table predates it.
  // eslint-disable-next-line jsx-a11y/role-supports-aria-props
  return <span className={`f7c f7c-${size} ${tone}${mark ? ` ${mark}` : ""}`} data-card={card.id} role="img" aria-label={cardLabel(card)} aria-description={description} data-card-tip={description} tabIndex={tip && focusable ? 0 : undefined}>
    <span className="f7c-key" aria-hidden="true">{value !== null && <b>{value}</b>}{icon}</span>
    <span aria-hidden="true">{art}</span>
    {ribbons.length > 0 && <span className="f7c-ribbons" aria-hidden="true">{ribbons.map((text) => <span key={text}>{text}</span>)}</span>}
  </span>;
}

export function CardBack({ size, cardId, mark, label = "Kartu tertutup" }: { size: CardSize; cardId?: string; mark?: string; label?: string }) {
  return <span className={`f7c f7c-${size} f7c-back${mark ? ` ${mark}` : ""}`} data-card={cardId} role="img" aria-label={label}><b aria-hidden="true">F7</b></span>;
}
