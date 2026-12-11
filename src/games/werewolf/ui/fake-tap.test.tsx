import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeTap } from "@/games/werewolf/ui/fake-tap";
import { NIGHT_ACTIVITIES } from "@/games/werewolf/ui/night-activities";

describe("FakeTap", () => {
  afterEach(() => vi.restoreAllMocks());

  it("requires every one of the activity's own steps before reshuffling, not a shorter arbitrary goal", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const activity = NIGHT_ACTIVITIES[0]!; // picked by index 0 with random() always 0
    const html = renderToStaticMarkup(<FakeTap size={8} />);
    expect(html).toContain(activity.label);
    // Every step of the chosen activity must appear as its own numbered tile label.
    activity.steps.forEach((step, index) => expect(html).toContain(`${index + 1}. ${step}`));
    // Tiles beyond the activity's step count (decoys, for larger lobbies) stay bare numbers.
    for (let decoy = activity.steps.length + 1; decoy <= 8; decoy += 1) expect(html).toMatch(new RegExp(`<span>${decoy}</span>`));
  });

  it("never asks for more taps than there are tiles on screen (small lobby)", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const activity = NIGHT_ACTIVITIES[0]!;
    const html = renderToStaticMarkup(<FakeTap size={3} />);
    // Only 3 tiles exist; the activity has 5 steps, so just its first 3 steps are required.
    for (let index = 0; index < 3; index += 1) expect(html).toContain(`${index + 1}. ${activity.steps[index]}`);
    expect(html).not.toContain(`4. ${activity.steps[3]}`);
  });
});
