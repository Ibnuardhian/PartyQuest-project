import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CARDS, type CardType } from "../cards";

const CAT_HEAD = <path d="M5 11V4l4.500 3h5L19 4v7c1 5-2.500 8-7 8s-8-3-7-8zM9 12h.01M15 12h.01M11 15l1 1 1-1" />;

/** One original line icon per title, on a 24 grid. */
const ICONS: Record<CardType, ReactNode> = {
  bomb: <><circle cx="11" cy="14" r="7" /><path d="M15 9l3-3M18 6c1-2 3-1 3-3M6 8.5L5 5l3.5 2M16 8.5L17 12" /><path d="M8.5 13h.01M13.5 13h.01M9 17c1.3 1 2.7 1 4 0" /></>,
  defuse: <><path d="M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.500-8-5-8-10V6z" /><path d="M8.5 12l2.5 2.500 4.500-5" /></>,
  nope: <><circle cx="12" cy="12" r="9" /><path d="M5.6 5.6l12.8 12.8" /></>,
  attack: <path d="M13 2L5 14h6l-1 8 9-13h-6z" />,
  "targeted-attack": <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 1v5M12 18v5M1 12h5M18 12h5" /></>,
  skip: <path d="M4 5l7 7-7 7M13 5l7 7-7 7" />,
  favor: <><path d="M12 8v13M4 12h16v9H4zM3 8h18v4H3z" /><path d="M12 8C8 8 6 3 9 3s3 5 3 5 0-5 3-5 1 5-3 5z" /></>,
  shuffle: <path d="M3 6h4l10 12h4M3 18h4l3-3.5M14 9.500L17 6h4M18 3l3 3-3 3M18 15l3 3-3 3" />,
  "see-3": <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  "alter-3": <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />,
  "draw-bottom": <path d="M5 3h14v7H5zM12 12v8M8 16l4 4 4-4" />,
  reverse: <path d="M17 3l4 4-4 4M21 7H8a5 5 0 00-5 5M7 21l-4-4 4-4M3 17h13a5 5 0 005-5" />,
  zombie: <>{CAT_HEAD}<path d="M9 17h6M11 16v2M13 16v2" /></>,
  "attack-dead": <path d="M13 2L5 14h6l-1 8 9-13h-6zM3 4l4 4M7 4L3 8" />,
  "shuffle-now": <path d="M3 8h4l8 10h6M3 18h4l8-10h6M18 5l3 3-3 3M18 15l3 3-3 3M9 3h6" />,
  "feed-dead": <path d="M7 21V9a5 5 0 0110 0v12M4 21h16M12 9v6M9 12h6" />,
  clone: <path d="M8 8h12v12H8zM16 8V4H4v12h4" />,
  "grave-robber": <path d="M14 3l7 7M17.500 6.500L8 16M8 16l-2-2-3 6 1 1 6-3z" />,
  "dig-deeper": <path d="M12 3v11M8 10l4 4 4-4M4 18h16M6 21h12" />,
  clairvoyance: <><circle cx="12" cy="10" r="7" /><path d="M8 20h8M9 17l-1 3M15 17l1 3M9.500 9a3 3 0 012.500-2.500" /></>,
  // Own drawing: a small cat head with everything falling in on it.
  imploding: <><g transform="translate(6.5 6.5) scale(.46)" strokeWidth="3">{CAT_HEAD}</g><path d="M2 2l4 4M6 2.500V6H2.500M22 2l-4 4M18 2.500V6h3.500M2 22l4-4M2.500 18H6v3.500M22 22l-4-4M21.500 18H18v3.500" /></>,
  // Own drawings: the same cat head, with one mark that tells the kinds apart.
  "cat-taco": <>{CAT_HEAD}<path d="M3 17c2 7 16 7 18 0" /></>,
  "cat-melon": <>{CAT_HEAD}<path d="M12 7v3M8.500 8l1 2.500M15.500 8l-1 2.500" /></>,
  "cat-potato": <>{CAT_HEAD}<path d="M9 6L8 2M12 6V1.500M15 6l1-4" /></>,
  "cat-beard": <>{CAT_HEAD}<path d="M7 18l1.500 4 1.500-2 2 3 2-3 1.500 2 1.500-4" /></>,
  "cat-rainbow": <>{CAT_HEAD}<path d="M8 19v4M12 20v3M16 19v4" /></>,
  "cat-zombie": <>{CAT_HEAD}<path d="M9 17l2 2M11 17l-2 2M13 18h4M14 17v2M16 17v2" /></>,
  "cat-feral": <>{CAT_HEAD}<path d="M16 2l-3 6 3-1-2 5" /></>,
  armageddon: <path d="M4 3l13 13M7 17l-4 4M14 17l4-4M20 3L7 16M6 13l4 4M17 17l4 4" />,
  "raising-heck": <path d="M12 3v18M5 14l7 7 7-7M8 5l-3-2v5a7 7 0 004 1M16 5l3-2v5a7 7 0 01-4 1" />,
  "reveal-3": <path d="M3 10v4h4l8 5V5l-8 5zM19 8c2 2 2 6 0 8" />,
  "gold-charm": <><circle cx="12" cy="14" r="7" /><path d="M9 7L7 2h10l-2 5M12 11v6M9.500 14h5" /></>,
  "burnt-charm": <><circle cx="12" cy="14" r="7" /><path d="M9 7L7 2h10l-2 5M9.500 11.500l5 5M14.500 11.500l-5 5" /></>,
  // Streaking pack, own drawings.
  streaking: <>{CAT_HEAD}<path d="M2 3h6M2 7h3M16 21h6" /></>,
  "super-skip": <path d="M3 5l6 7-6 7M9 5l6 7-6 7M15 5l6 7-6 7" />,
  "see-5": <><path d="M2 10s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" /><circle cx="12" cy="10" r="3" /><path d="M5 21h.01M8.500 21h.01M12 21h.01M15.500 21h.01M19 21h.01" /></>,
  "alter-5": <><path d="M6 3v14M2 7l4-4 4 4M18 17V3M14 13l4 4 4-4" /><path d="M5 21h.01M8.500 21h.01M12 21h.01M15.500 21h.01M19 21h.01" /></>,
  "swap-ends": <path d="M5 3h14M5 21h14M8 17V7M5 10l3-3 3 3M16 7v10M13 14l3 3 3-3" />,
  garbage: <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6" />,
  catomic: <><circle cx="12" cy="12" r="2" /><ellipse cx="12" cy="12" rx="10" ry="4" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" /></>,
  mark: <path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 7.500v4M12 14h.01" />,
  curse: <><path d="M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6z" /><path d="M4 4l16 16" /></>,
  // Barking pack, own drawings.
  barking: <>{CAT_HEAD}<path d="M2 9l-1 3 1 3M22 9l1 3-1 3" /></>,
  "alter-now": <path d="M6 4v12M3 7l3-3 3 3M14 2l-3 9h4l-2 11 8-13h-5l2-7z" />,
  bury: <path d="M12 3v11M8 10l4 4 4-4M3 19c3-4 15-4 18 0zM3 21h18" />,
  "personal-attack": <path d="M8 2L3 11h4l-1 7M15 2l-5 9h4l-1 7M22 6l-4 7h3l-1 7" />,
  "share-future": <><path d="M2 10s4-6 8-6 8 6 8 6-4 6-8 6-8-6-8-6z" /><circle cx="10" cy="10" r="2" /><path d="M14 20h8M19 17l3 3-3 3" /></>,
  tower: <path d="M4 8l4 4 4-7 4 7 4-4-2 11H6zM6 22h12" />,
  "take-that": <path d="M9 3h11v13H9zM4 8v13h11M2 12l3-4 3 4" />,
  potluck: <path d="M3 11h18c0 6-4 9-9 9s-9-3-9-9zM8 7V3M12 7V2M16 7V3" />,
};

export function CardIcon({ type, size = 24 }: { type: CardType; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[type]}</svg>;
}

/** The face of each title, in `public/cards/exploding-cat/` (temporary reference art, see its README). */
const cardArt = (type: CardType) => `/cards/exploding-cat/${type}.webp`;

/** The Exploding Cat has several pictures; a card keeps the same one on every screen. Ids are "c<number>". */
const BOMB_ARTS = 13;
export const bombArt = (cardId: string) => `/cards/exploding-cat/bomb-${(Number(cardId.slice(1)) % BOMB_ARTS) + 1}.webp`;

/** Every face at once, never by what a hand holds. */
export function preloadCardArt() {
  for (const type of Object.keys(CARDS) as CardType[]) new Image().src = cardArt(type);
  for (let index = 0; index < BOMB_ARTS; index++) new Image().src = bombArt(`c${index}`);
}

/** With `button` it is a pressable card carrying those attributes; without, a picture. `quiet`: the name is written beside it. */
export function CardFace({ type, cardId, selected, hint, marked, small, quiet, button }: { type: CardType; cardId?: string; selected?: boolean; hint?: boolean; marked?: boolean; small?: boolean; quiet?: boolean; button?: ButtonHTMLAttributes<HTMLButtonElement> }) {
  const className = `ec-card${small ? " is-small" : ""}${selected ? " is-selected" : ""}${hint ? " is-partner" : ""}${type === "bomb" || type === "imploding" ? " is-bomb" : ""}`;
  const body = <>
    {/* eslint-disable-next-line @next/next/no-img-element -- small static art, preloaded by the lobby */}
    <img className="ec-card-art" src={type === "bomb" && cardId ? bombArt(cardId) : cardArt(type)} alt={quiet ? "" : CARDS[type].name} width={360} height={504} draggable={false} />
    {hint && <span className="ec-card-hint">Cocok</span>}
    {marked && <span className="ec-card-mark">Tanda</span>}
  </>;
  return button
    ? <button type="button" {...button} className={button.className ? `${className} ${button.className}` : className} aria-pressed={selected}>{body}</button>
    : <span className={className}>{body}</span>;
}

/** A face-down card. `charm` is the gold charm's own back, shown only where the view says it lies. */
export function CardBack({ charm }: { charm?: boolean }) {
  return <span className={charm ? "ec-back is-charm" : "ec-back"} aria-hidden="true" />;
}
