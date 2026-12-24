import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ACTION_KINDS, type Card, type NumberCard } from "@/games/flip-7-vengeance/contract";
import { buildDeck } from "@/games/flip-7-vengeance/deck";
import { ACTION_LABEL, CardBack, CardFace, cardDescription } from "@/games/flip-7-vengeance/ui/card-face";

const face = (card: Card) => renderToStaticMarkup(<CardFace card={card} size="tv" />);
const number = (value: number, special: NumberCard["special"] = null): Card => ({ kind: "NUMBER", id: "n", value, special });

describe("CardFace", () => {
  it("classes plain numbers by risk tier", () => {
    for (const [tier, values] of [["low", [1, 4]], ["mid", [5, 9]], ["high", [10, 13]]] as const) {
      for (const value of values) expect(face(number(value))).toContain(`is-tier-${tier}`);
    }
  });

  it("marks the specials with more than colour", () => {
    expect(face(number(0, "ZERO"))).toContain("THE ZERO");
    expect(face(number(7, "UNLUCKY_7"))).toContain("UNLUCKY");
    expect(face(number(13, "LUCKY_13"))).not.toContain("x2");
    expect(face(number(13, "LUCKY_13"))).toContain("LUCKY");
    expect(face(number(13, "LUCKY_13"))).toContain('aria-label="13 · Lucky"');
  });

  it("renders modifiers with their value, striped only for ÷2", () => {
    const half = face({ kind: "MODIFIER", id: "m", effect: "DIV_2" });
    expect(half).toContain('aria-label="÷2"');
    expect(half).toContain("is-div");
    expect(face({ kind: "MODIFIER", id: "m", effect: "-10" })).not.toContain("is-div");
  });

  it("names every action", () => {
    for (const action of ACTION_KINDS) expect(face({ kind: "ACTION", id: "a", action })).toContain(`aria-label="${ACTION_LABEL[action]}"`);
  });

  it("describes every card of the deck, and stays quiet when tips are off", () => {
    for (const card of buildDeck()) expect(cardDescription(card).length).toBeGreaterThan(20);
    expect(face(number(13, "LUCKY_13"))).toContain('data-card-tip="Dengan kartu ini');
    const quiet = renderToStaticMarkup(<CardFace card={number(5)} size="mini" tip={false} />);
    expect(quiet).not.toContain("data-card-tip");
    expect(quiet).not.toContain("tabindex");
  });

  it("renders a labelled card back", () => {
    const html = renderToStaticMarkup(<CardBack size="mini" />);
    expect(html).toContain('aria-label="Kartu tertutup"');
    expect(html).toContain("F7");
  });
});
