import type { CSSProperties, ReactNode } from "react";
import { BUST_LIMIT, type Card, type NineLivesPublicState } from "@/games/nine-lives/contract";
import { playerColorHex, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import type { PointerEventHandler } from "react";
import { cardBackground, ReverseIcon, SkipIcon } from "@/games/nine-lives/ui/card-face";
import { flowPlayers } from "@/games/nine-lives/ui/turn-flow";

/** Small line icons for the phone controller (aria-hidden: the text next to them carries the meaning). */
const icon = (children: ReactNode, size = 16) => <svg className="nl-ico" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export const GearIcon = () => icon(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>);
export const BookIcon = () => icon(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>);
export const TvIcon = () => icon(<><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M8 21h8" /></>);
export const TrophyIcon = () => icon(<><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></>);
export const WarnIcon = () => icon(<><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>, 13);

/** Effect name shown on a card; plain number cards have none. */
export function effectName(card: Pick<Card, "effect">): string | null {
  switch (card.effect) {
    case "REVERSE": return "REVERSE";
    case "SKIP": return "SKIP";
    case "SUPER_STEAL": return "RAMPAS 9";
    case "SET_TO_0": return "SET KE 0";
    case "SET_TO_9": return "SET KE 9";
    default: return null;
  }
}

/** Corner index: the value, or "SET 0" / "SET 9" for the setters. */
export const cornerOf = (card: Pick<Card, "effect" | "label">) => card.effect === "SET_TO_0" ? "SET 0" : card.effect === "SET_TO_9" ? "SET 9" : card.label;
const bigNumberOf = (card: Pick<Card, "effect" | "label">) => card.effect === "SET_TO_0" ? "0" : card.effect === "SET_TO_9" ? "9" : card.label;

/** One-line function of a card, 11 px under the effect pill. */
export function microDesc(card: Pick<Card, "effect" | "value">): string {
  switch (card.effect) {
    case "REVERSE": return "Arah giliran berbalik";
    case "SKIP": return "Pemain berikutnya lewat";
    case "SUPER_STEAL": return "Curi 9 poin jika meledak";
    case "SET_TO_0": return "Total langsung jadi 0";
    case "SET_TO_9": return "Total langsung jadi 9";
    default: return card.value < 0 ? `Kurangi ${-card.value} dari total` : card.value === 0 ? "Total tetap" : `Tambah ${card.value} ke total`;
  }
}

/** The card's value part for the "last played" chip, e.g. "+2 · REVERSE". */
export const chipText = (card: Pick<Card, "effect" | "label">) => {
  const name = effectName(card);
  return card.effect === "SET_TO_0" || card.effect === "SET_TO_9" || !name ? card.label : `${card.label} · ${name}`;
};

/** Short pill under the big number: an icon plus at most one word, so a card reads at a glance (the full text lives in aria-label). */
function EffectPill({ card }: { card: Card }) {
  switch (card.effect) {
    case "REVERSE": return <i className="nl-pc-pill"><ReverseIcon size={13} label="" />Reverse</i>;
    case "SKIP": return <i className="nl-pc-pill"><SkipIcon size={12} label="" />Skip</i>;
    case "SUPER_STEAL": return <i className="nl-pc-pill is-steal"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 20h14" /></svg>9</i>;
    case "SET_TO_0":
    case "SET_TO_9": return <i className="nl-pc-pill">SET</i>;
    default: return null;
  }
}

/** Fan pose per hand size: angle in degrees and the drop (px) that bends the fan into an arc. */
export const FAN_POSES: Record<number, Array<{ angle: number; y: number }>> = {
  1: [{ angle: 0, y: 0 }],
  2: [{ angle: -4.5, y: 4 }, { angle: 4.5, y: 4 }],
  3: [{ angle: -8, y: 10 }, { angle: 0, y: 0 }, { angle: 8, y: 10 }],
  4: [{ angle: -11, y: 14 }, { angle: -3.8, y: 3 }, { angle: 3.8, y: 3 }, { angle: 11, y: 14 }],
};

/** Pointer handlers that let a hand card be dragged (the drop zone and the play live in the screen). */
export interface CardDragHandlers { onPointerDown: PointerEventHandler<HTMLButtonElement>; onPointerMove: PointerEventHandler<HTMLButtonElement>; onPointerUp: PointerEventHandler<HTMLButtonElement>; onPointerCancel: PointerEventHandler<HTMLButtonElement> }

/** A hand card: corner indexes, big number, and the effect pill. It never shows the resulting total (the tray does). On your turn it can be dragged up onto the drop zone to play it. */
export function HandCard({ card, selected, disabled, onTap, ariaLabel, pose = { angle: 0, y: 0 }, order = 0, drag, dropped = false, handlers }: { card: Card; selected: boolean; disabled: boolean; onTap: () => void; ariaLabel: string; pose?: { angle: number; y: number }; order?: number; drag?: { x: number; y: number; over: boolean } | null; dropped?: boolean; handlers?: CardDragHandlers }) {
  const corner = cornerOf(card);
  const moving: Record<string, string> = drag ? { "--drag-x": `${drag.x}px`, "--drag-y": `${drag.y}px`, "--drag-r": `${Math.max(-12, Math.min(12, drag.x / 12))}deg` } : {};
  const state = dropped ? " is-dropped" : drag ? ` is-dragging${drag.over ? " is-over" : ""}` : "";
  return <button type="button" className={`nl-pc${selected ? " is-selected" : ""}${state}`} style={{ "--nl-card-bg": cardBackground(card), "--fan-r": `${pose.angle}deg`, "--fan-y": `${pose.y}px`, "--fan-z": 10 + order, "--fan-i": order, ...moving } as CSSProperties} aria-pressed={selected} aria-label={ariaLabel} disabled={disabled} onClick={onTap} {...handlers}>
    <span className="nl-pc-corner nl-pc-tl" aria-hidden="true">{corner}</span>
    <span className="nl-pc-center"><b className="nl-pc-num">{bigNumberOf(card)}</b><EffectPill card={card} /></span>
    <span className="nl-pc-corner nl-pc-br" aria-hidden="true">{corner}</span>
  </button>;
}

const nameOf = (pub: NineLivesPublicState, id: string | null, viewerId: string, you = "Kamu") => id === viewerId ? you : pub.players.find((player) => player.id === id)?.name ?? "Pemain";

/** Who plays before and after the player on turn, drawn around the total in the direction of play. */
function FlowSlot({ pub, id, caption, viewerId }: { pub: NineLivesPublicState; id: string; caption: string; viewerId: string }) {
  const player = pub.players.find((item) => item.id === id);
  return <span className="nl-flow-slot"><span className="nl-flow-name"><i style={{ background: playerColorHex(player?.color) }} />{id === viewerId ? "Kamu" : player?.name ?? "Pemain"}</span><small>{caption}</small></span>;
}

/** The table box: direction + piles, the single total circle with its flow, and the last card played. */
export function TableCard({ pub, viewerId }: { pub: NineLivesPublicState; viewerId: string }) {
  const bust = pub.phase === "BUST_ANIMATION" && pub.lastBust;
  const zone = bust ? "bust" : totalZone(pub.currentTotal);
  const tone = TOTAL_ZONES[zone];
  const shown = bust ? pub.lastBust!.bustTotal : pub.currentTotal;
  const forward = pub.direction === 1;
  const { prev, next, prevIsLast } = flowPlayers(pub);
  const left = forward ? prev : next;
  const right = forward ? next : prev;
  const prevCaption = prevIsLast ? "Main terakhir" : "Sebelumnya";
  const last = pub.topDiscardCard;
  const steal = pub.phase === "PLAYING" && pub.activeSuperStealByPlayerId;
  const skipped = pub.lastEffect?.kind === "SKIP" && last?.effect === "SKIP" && pub.lastEffect.byPlayerId === pub.lastPlayedByPlayerId ? pub.lastEffect.skippedPlayerId : null;

  let strip: ReactNode;
  if (pub.discardPileCount === 0 && pub.lastBust) strip = <span className="nl-last-text"><WarnIcon /> {nameOf(pub, pub.lastBust.bustPlayerId, viewerId)} meledak! Pot disapu {nameOf(pub, pub.lastBust.receiverPlayerId, viewerId)}</span>;
  else if (!last) strip = <span className="nl-last-text">Belum ada kartu dimainkan · Total mulai dari 0</span>;
  else {
    const byId = pub.lastPlayedByPlayerId;
    const by = pub.players.find((player) => player.id === byId);
    strip = <><span className="nl-last-text">Terakhir: <b className="nl-chip" style={{ "--nl-card-bg": cardBackground(last) } as CSSProperties}>{chipText(last)}</b> oleh <i className="nl-dot" style={{ background: playerColorHex(by?.color) }} /><b>{nameOf(pub, byId, viewerId)}</b>{skipped && <> ({nameOf(pub, skipped, viewerId)} dilewati)</>}</span>{steal && <span className="nl-steal-pill">SIAGA RAMPAS</span>}</>;
  }

  return <section className="nl-table" aria-label="Status meja">
    <header className="nl-table-head">
      <span className={`nl-dir ${forward ? "is-cw" : "is-ccw"}`}>{forward ? "↻ SEARAH JARUM JAM" : "↺ REVERSE"}</span>
      <span className="nl-piles-line">Sisa Deck: <b>{pub.drawPileCount}</b> · Pot: <b>{pub.discardPileCount}</b></span>
    </header>
    <div className="nl-flow">
      <FlowSlot pub={pub} id={left.id} caption={forward ? prevCaption : "Berikutnya"} viewerId={viewerId} />
      <span className={`nl-flow-arrow${forward ? "" : " is-back"}`} aria-hidden="true" />
      <span className={`nl-total is-${zone}`} style={{ "--nl-zone": tone.color, "--nl-zone-bg": zone === "bust" ? "#FEF2F2" : tone.background, "--nl-zone-ink": zone === "bust" ? "#DC2626" : tone.text } as CSSProperties} role="img" aria-label={`Total meja ${shown} dari ${BUST_LIMIT}, ${tone.label}`}><b key={shown} className="nl-num-pop">{shown}</b><small>/ {BUST_LIMIT}</small></span>
      <span className={`nl-flow-arrow${forward ? "" : " is-back"}`} aria-hidden="true" />
      <FlowSlot pub={pub} id={right.id} caption={forward ? "Berikutnya" : prevCaption} viewerId={viewerId} />
    </div>
    <footer className={`nl-last${steal ? " is-steal" : ""}`}>{strip}</footer>
    <span className="nl-sr" aria-live="polite">{`Sebelum: ${nameOf(pub, prev.id, viewerId)}. Berikutnya: ${nameOf(pub, next.id, viewerId)}.`}</span>
  </section>;
}

export const CrownIcon = () => icon(<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z" />, 13);
export const CardsIcon = () => icon(<><rect x="3" y="5" width="12" height="16" rx="2" /><path d="M9 3h10a2 2 0 0 1 2 2v12" /></>, 14);
export const BoltIcon = () => icon(<path d="M13 2 4 14h7l-1 8 9-12h-7z" />);
export const BurstIcon = () => icon(<path d="M12 2l2.2 5.3L20 6l-2.4 5.2L22 14l-5.5.8L15 21l-3-4.6L8 21l-.8-6.2L2 14l4.4-2.8L4 6l5.8 1.3z" />);
/** Speaker, crossed out when off. */
export const SoundIcon = ({ off = false }: { off?: boolean }) => icon(<><path d="M11 5 6 9H3v6h3l5 4z" />{off ? <path d="m16 9 5 6M21 9l-5 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}</>);
export const PlusIcon = () => icon(<path d="M12 5v14M5 12h14" />, 12);
