import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createGame } from "@/games/flip-7-vengeance/engine/engine";
import { PlayerRow } from "@/games/flip-7-vengeance/ui/player-row";

const pub = createGame([{ id: "a", name: "Ana" }, { id: "b", name: "Budi" }]).public;
const row = (status: "STAY" | "BUST") => renderToStaticMarkup(<PlayerRow pub={pub} mine turn={false} picking={false} choices={[]} onSelect={() => {}}
  player={{ ...pub.players[0]!, status, numberCards: [{ kind: "NUMBER", id: "n5", value: 5, special: null }] }} />);

describe("PlayerRow", () => {
  // card-face.css turns the STAY and BUST cards through `.f7c-row > .f7c…`, so a wrapper element would break both.
  it("keeps the cards as direct children of the card row", () => {
    expect(row("STAY")).toMatch(/f7c-row is-stay"><span class="f7c f7c-mini/);
    expect(row("BUST")).toMatch(/f7c-row is-bust"><span class="f7c f7c-mini f7c-back"/);
  });
});
