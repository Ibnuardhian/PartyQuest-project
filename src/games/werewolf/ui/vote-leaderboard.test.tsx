import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildVoteLeaderboard, VoteLeaderboard } from "@/games/werewolf/ui/vote-leaderboard";

const players = [
  { id: "p1", name: "Ayu", alive: true },
  { id: "p2", name: "Budi", alive: true },
  { id: "p3", name: "Citra", alive: false },
];
const nameOf = (id: string | null | undefined) => players.find((player) => player.id === id)?.name ?? "Pemain";

describe("Werewolf vote leaderboard", () => {
  it("ranks each target by weighted votes and lists their voters", () => {
    const { rows } = buildVoteLeaderboard(players, [
      { voterId: "p1", targetId: "p2", weight: 1 },
      { voterId: "p2", targetId: "p3", weight: 2 },
      { voterId: "p3", targetId: "p3", weight: 1 },
    ], nameOf);
    expect(rows.map(({ name, votes }) => [name, votes])).toEqual([["Citra", 3], ["Budi", 1], ["Ayu", 0]]);
    expect(rows[0]?.voters.map(({ name, weight }) => [name, weight])).toEqual([["Budi", 2], ["Citra", 1]]);
  });

  it("shows abstentions separately and excludes dead players with no votes", () => {
    const { rows, abstentions } = buildVoteLeaderboard(players, [
      { voterId: "p1", targetId: null, weight: 1 },
    ], nameOf);
    expect(rows.map(({ name }) => name)).toEqual(["Ayu", "Budi"]);
    expect(abstentions.map(({ name }) => name)).toEqual(["Ayu"]);
  });

  it("renders target names followed by the list of voters", () => {
    const html = renderToStaticMarkup(<VoteLeaderboard players={players} votes={[
      { voterId: "p1", targetId: "p2", weight: 1 },
    ]} nameOf={nameOf} />);
    expect(html).toContain("Budi");
    expect(html).toContain("Dipilih oleh: <span>Ayu</span>");
    expect(html).toContain("Belum ada pemilih");
  });
});
