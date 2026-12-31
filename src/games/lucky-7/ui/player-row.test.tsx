import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createGame } from "@/games/lucky-7/engine/engine";
import { PlayerRow } from "@/games/lucky-7/ui/player-row";

const pub = createGame([{ id: "a", name: "Ana" }, { id: "b", name: "Budi" }]).public;
const row = (status: "STAY" | "BUST") => renderToStaticMarkup(<PlayerRow pub={pub} mine turn={false} picking={false} choices={[]} onSelect={() => {}}
  player={{ ...pub.players[0]!, status, numberCards: [{ kind: "NUMBER", id: "n5", value: 5, special: null }] }} />);

describe("PlayerRow", () => {
  it("enlarges a selected row and shows the bust warning on the card before it is tapped", () => {
    const player = { ...pub.players[1]!, numberCards: [{ kind: "NUMBER" as const, id: "n5", value: 5, special: null }] };
    const html = renderToStaticMarkup(<PlayerRow pub={pub} player={player} mine={false} turn={false} picking onSelect={() => {}}
      choices={[{ id: "n5", playerId: "b", cardId: "n5", action: {}, risk: "RISIKO BUST untuk kamu" }]} />);
    expect(html).toContain("is-open");
    expect(html).toContain("l7c-tv-small");
    expect(html).toContain('class="l7-card-risk">RISIKO BUST untuk kamu<');
    expect(html).not.toContain("l7-row-pick");
  });

  it("stamps STAY over the cards, and marks the turn and your own row without chips", () => {
    expect(row("STAY")).toContain('class="l7c-stamp l7-stamp-stay">STAY<');
    expect(row("STAY")).toContain('class="l7-me-dot" role="img" aria-label="Kamu"');
    const turn = renderToStaticMarkup(<PlayerRow pub={pub} player={pub.players[1]!} mine={false} turn picking={false} choices={[]} onSelect={() => {}} />);
    expect(turn).toContain('aria-current="true"');
    expect(turn).not.toContain("GILIRAN");
    expect(turn).not.toContain("l7-me-dot");
  });

  // card-face.css turns the STAY and BUST cards through `.l7c-row > .l7c…`, so a wrapper element would break both.
  it("keeps the cards as direct children of the card row", () => {
    expect(row("STAY")).toMatch(/l7c-row is-stay"><span class="l7c l7c-mini/);
    expect(row("BUST")).toMatch(/l7c-row is-bust"><span class="l7c l7c-mini l7c-back"/);
  });
});
