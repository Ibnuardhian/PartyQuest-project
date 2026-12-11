import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FakeTap } from "@/games/werewolf/ui/fake-tap";
import { NIGHT_ACTIVITIES, pickNightActivityForSeat } from "@/games/werewolf/ui/night-activities";

describe("FakeTap", () => {
  it("requires every one of the activity's own steps before reshuffling, not a shorter arbitrary goal", () => {
    const activity = pickNightActivityForSeat(0, 1); // seatIndex 0, nightNumber 1 (what the component is given below)
    const html = renderToStaticMarkup(<FakeTap size={8} seatIndex={0} nightNumber={1} />);
    expect(html).toContain(activity.label);
    // Every step of the chosen activity must appear as its own numbered tile label.
    activity.steps.forEach((step, index) => expect(html).toContain(`${index + 1}. ${step}`));
    // Tiles beyond the activity's step count (decoys, for larger lobbies) stay bare numbers.
    for (let decoy = activity.steps.length + 1; decoy <= 8; decoy += 1) expect(html).toMatch(new RegExp(`<span>${decoy}</span>`));
  });

  it("never asks for more taps than there are tiles on screen (small lobby)", () => {
    const activity = pickNightActivityForSeat(0, 1);
    const html = renderToStaticMarkup(<FakeTap size={3} seatIndex={0} nightNumber={1} />);
    // Only 3 tiles exist; whatever the activity, just its first 3 steps are required.
    for (let index = 0; index < Math.min(3, activity.steps.length); index += 1) expect(html).toContain(`${index + 1}. ${activity.steps[index]}`);
  });

  it("guarantees a different activity per seat at the same night, for as many seats as there are activities", () => {
    const activities = Array.from({ length: NIGHT_ACTIVITIES.length }, (_, seatIndex) => pickNightActivityForSeat(seatIndex, 1).id);
    expect(new Set(activities).size).toBe(NIGHT_ACTIVITIES.length);
  });

  it("moves the same seat on to a different activity on a later night", () => {
    const night1 = pickNightActivityForSeat(0, 1).id;
    const night2 = pickNightActivityForSeat(0, 2).id;
    expect(night1).not.toBe(night2);
  });

  it("wraps seat indices past the activity count instead of throwing", () => {
    for (const seatIndex of [NIGHT_ACTIVITIES.length, NIGHT_ACTIVITIES.length + 5, 100]) {
      expect(NIGHT_ACTIVITIES.map((activity) => activity.id)).toContain(pickNightActivityForSeat(seatIndex, 1).id);
    }
  });
});
