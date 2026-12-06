import type { CSSProperties } from "react";
import type { Card } from "@/games/nine-lives/contract";

type Face = Pick<Card, "label" | "effect" | "colors" | "indonesianTitle">;

/** Background of a card in the deck's own colors (one hex, or a two-color gradient). */
export function cardBackground(card: Pick<Card, "colors">) {
  return card.colors.length === 2 ? `linear-gradient(145deg, ${card.colors[0]}, ${card.colors[1]})` : card.colors[0];
}

/** Two arrows chasing each other: the PUTAR BALIK (reverse) card, drawn instead of the words. */
export function ReverseIcon({ size = 20, label = "Putar balik" }: { size?: number; label?: string }) {
  return <svg className="nl-reverse-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={label}>
    <path d="M4 10a8 8 0 0 1 14.3-4.3" /><path d="M19 2v4h-4" />
    <path d="M20 14a8 8 0 0 1-14.3 4.3" /><path d="M5 22v-4h4" />
  </svg>;
}

/** Fast-forward (two right-pointing triangles): the LEWATI (skip) card, drawn instead of the word. */
export function SkipIcon({ size = 20, label = "Lewati" }: { size?: number; label?: string }) {
  return <svg className="nl-skip-icon" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" role="img" aria-label={label}>
    <path d="M3 5.5v13l8.5-6.5z" /><path d="M12.5 5.5v13L21 12z" />
  </svg>;
}

/** Short effect badge (docs/03 §3.1); plain number cards and PUTAR BALIK (an icon) have none. */
export function effectBadge(card: Pick<Card, "effect">) {
  switch (card.effect) {
    case "SUPER_STEAL": return "RAMPAS 9";
    default: return null;
  }
}

/** One card: white frame, colored body, big label in the middle and the corner, Indonesian title underneath. */
export function CardFace({ card, size = "md" }: { card: Face; size?: "sm" | "md" | "lg" }) {
  const badge = effectBadge(card);
  const setter = card.effect === "SET_TO_0" || card.effect === "SET_TO_9";
  return <span className={`nl-face nl-face-${size}${setter ? " is-setter" : ""}`} style={{ "--nl-card-bg": cardBackground(card) } as CSSProperties}>
    <span className="nl-face-body">
      <small className="nl-face-corner" aria-hidden="true">{card.label}</small>
      <b className="nl-face-label">{card.label}</b>
      {badge && <span className="nl-face-badge">{badge}</span>}
      {card.effect === "REVERSE"
        ? <span className="nl-face-reverse"><ReverseIcon size={size === "lg" ? 34 : size === "md" ? 28 : 16} /></span>
        : card.effect === "SKIP"
          ? <span className="nl-face-reverse nl-face-skip"><SkipIcon size={size === "lg" ? 34 : size === "md" ? 28 : 16} /></span>
          : <i className="nl-face-title">{card.indonesianTitle}</i>}
    </span>
  </span>;
}
