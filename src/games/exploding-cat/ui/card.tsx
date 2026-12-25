import type { CSSProperties, ReactNode } from "react";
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
  // Own drawings: the same cat head, with one mark that tells the kinds apart.
  "cat-taco": <>{CAT_HEAD}<path d="M3 17c2 7 16 7 18 0" /></>,
  "cat-melon": <>{CAT_HEAD}<path d="M12 7v3M8.500 8l1 2.500M15.500 8l-1 2.500" /></>,
  "cat-potato": <>{CAT_HEAD}<path d="M9 6L8 2M12 6V1.500M15 6l1-4" /></>,
  "cat-beard": <>{CAT_HEAD}<path d="M7 18l1.500 4 1.500-2 2 3 2-3 1.500 2 1.500-4" /></>,
  "cat-rainbow": <>{CAT_HEAD}<path d="M8 19v4M12 20v3M16 19v4" /></>,
  "cat-feral": <>{CAT_HEAD}<path d="M16 2l-3 6 3-1-2 5" /></>,
  armageddon: <path d="M4 3l13 13M7 17l-4 4M14 17l4-4M20 3L7 16M6 13l4 4M17 17l4 4" />,
  "raising-heck": <path d="M12 3v18M5 14l7 7 7-7M8 5l-3-2v5a7 7 0 004 1M16 5l3-2v5a7 7 0 01-4 1" />,
  "reveal-3": <path d="M3 10v4h4l8 5V5l-8 5zM19 8c2 2 2 6 0 8" />,
  "gold-charm": <><circle cx="12" cy="14" r="7" /><path d="M9 7L7 2h10l-2 5M12 11v6M9.500 14h5" /></>,
  "burnt-charm": <><circle cx="12" cy="14" r="7" /><path d="M9 7L7 2h10l-2 5M9.500 11.500l5 5M14.500 11.500l-5 5" /></>,
};

export function CardIcon({ type, size = 24 }: { type: CardType; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[type]}</svg>;
}

/** Colour family of a title; the name and icon carry the meaning, the colour only helps. */
const tone = (type: CardType) =>
  type === "bomb" || type === "burnt-charm" ? "danger" : type === "defuse" || type === "gold-charm" ? "save" : type === "nope" ? "stop" : CARDS[type].timing === "combo" ? "cat" : "action";

export function CardFace({ type, selected, onClick, small, order, style }: { type: CardType; selected?: boolean; onClick?: () => void; small?: boolean; order?: number; style?: CSSProperties }) {
  const className = `ec-card ec-tone-${tone(type)}${small ? " is-small" : ""}${selected ? " is-selected" : ""}`;
  const body = <>
    <CardIcon type={type} size={small ? 20 : 28} />
    <span className="ec-card-name">{CARDS[type].name}</span>
    {order !== undefined && <span className="ec-card-order">{order}</span>}
  </>;
  return onClick
    ? <button type="button" className={className} style={style} aria-pressed={selected} onClick={onClick}>{body}</button>
    : <span className={className} style={style}>{body}</span>;
}
