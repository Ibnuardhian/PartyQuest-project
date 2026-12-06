import type { CSSProperties } from "react";
import type { Card } from "@/games/nine-lives/contract";

type Face = Pick<Card, "label" | "effect" | "colors" | "indonesianTitle">;

/** Background of a card in the deck's own colors (one hex, or a two-color gradient). */
export function cardBackground(card: Pick<Card, "colors">) {
  return card.colors.length === 2 ? `linear-gradient(145deg, ${card.colors[0]}, ${card.colors[1]})` : card.colors[0];
}

/** Short effect badge (docs/03 §3.1); plain number cards have none. */
export function effectBadge(card: Pick<Card, "effect">) {
  switch (card.effect) {
    case "REVERSE": return "PUTAR BALIK";
    case "SKIP": return "LEWATI";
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
      <i className="nl-face-title">{card.indonesianTitle}</i>
    </span>
  </span>;
}
