import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createGame } from "@/games/flip-7-vengeance/engine/engine";
import { PlayerRow } from "@/games/flip-7-vengeance/ui/player-row";

const pub = createGame([{ id: "a", name: "Ana" }, { id: "b", name: "Budi" }]).public;
const row = (status: "STAY" | "BUST") => renderToStaticMarkup(<PlayerRow pub={pub} mine turn={false} picking={false} choices={[]} onSelect={() => {}}
  player={{ ...pub.players[0]!, status, numberCards: [{ kind: "NUMBER", id: "n5", value: 5, special: null }] }} />);

describe("PlayerRow", () => {
  it("enlarges a selected row and shows the bust warning on the card before it is tapped", () => {
    const player = { ...pub.players[1]!, numberCards: [{ kind: "NUMBER" as const, id: "n5", value: 5, special: null }] };
    const html = renderToStaticMarkup(<PlayerRow pub={pub} player={player} mine={false} turn={false} picking onSelect={() => {}}
      choices={[{ id: "n5", playerId: "b", cardId: "n5", action: {}, risk: "RISIKO BUST untuk kamu" }]} />);
    expect(html).toContain("is-open");
    expect(html).toContain("f7c-tv-small");
    expect(html).toContain('class="f7v-card-risk">RISIKO BUST untuk kamu<');
    expect(html).not.toContain("f7v-row-pick");
  });

  it("stamps STAY over the cards, and marks the turn and your own row without chips", () => {
    expect(row("STAY")).toContain('class="f7c-stamp f7v-stamp-stay">STAY<');
    expect(row("STAY")).toContain('class="f7v-me-dot" role="img" aria-label="Kamu"');
    const turn = renderToStaticMarkup(<PlayerRow pub={pub} player={pub.players[1]!} mine={false} turn picking={false} choices={[]} onSelect={() => {}} />);
    expect(turn).toContain('aria-current="true"');
    expect(turn).not.toContain("GILIRAN");
    expect(turn).not.toContain("f7v-me-dot");
  });

  // card-face.css turns the STAY and BUST cards through `.f7c-row > .f7c…`, so a wrapper element would break both.
  it("keeps the cards as direct children of the card row", () => {
    expect(row("STAY")).toMatch(/f7c-row is-stay"><span class="f7c f7c-mini/);
    expect(row("BUST")).toMatch(/f7c-row is-bust"><span class="f7c f7c-mini f7c-back"/);
  });
});
