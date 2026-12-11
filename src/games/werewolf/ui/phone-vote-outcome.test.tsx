import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhoneVoteOutcome } from "@/games/werewolf/ui/phone-vote-outcome";
import type { WerewolfSnapshot } from "@/games/werewolf/ui/labels";

function view(overrides: Record<string, unknown> = {}) {
  return {
    tvConnected: false,
    public: {
      phase: "NIGHT_INTRO",
      dayNumber: 2,
      log: [{ type: "EXECUTION", day: 2, playerId: "p4", votes: [], heartbreak: false }],
    },
    ...overrides,
  } as unknown as WerewolfSnapshot;
}

const nameOf = (id: string | null | undefined) => id === "p4" ? "Dina" : "Pemain";

describe("PhoneVoteOutcome", () => {
  it("shows the voted-out player on phones after the day's vote when no TV is paired", () => {
    const html = renderToStaticMarkup(<PhoneVoteOutcome view={view()} nameOf={nameOf} />);
    expect(html).toContain("Hasil voting hari 2: Dina dieliminasi lewat voting.");
    expect(html).toContain('role="status"');
  });

  it("stays hidden when a TV is connected or before the vote has resolved", () => {
    expect(renderToStaticMarkup(<PhoneVoteOutcome view={view({ tvConnected: true })} nameOf={nameOf} />)).toBe("");
    expect(renderToStaticMarkup(<PhoneVoteOutcome view={view({ public: { ...view().public, phase: "NIGHT_TURN" } })} nameOf={nameOf} />)).toBe("");
  });

  it("announces a vote with no elimination", () => {
    const noElimination = view({ public: { ...view().public, log: [{ type: "EXECUTION", day: 2, playerId: null, votes: [], heartbreak: false }] } });
    const html = renderToStaticMarkup(<PhoneVoteOutcome view={noElimination} nameOf={nameOf} />);
    expect(html).toContain("Tidak ada pemain yang dieliminasi lewat voting.");
  });
});
