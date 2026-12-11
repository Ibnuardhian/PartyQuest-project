import { describe, expect, it } from "vitest";
import { NIGHT_ACTIVITIES, pickNightActivity } from "@/games/werewolf/ui/night-activities";

describe("Night activities (Fake Tap flavor text)", () => {
  it("has at least 4 steps per activity, enough to label every Fake Tap goal tile", () => {
    for (const activity of NIGHT_ACTIVITIES) expect(activity.steps.length).toBeGreaterThanOrEqual(4);
  });

  it("picks one of the known activities for any random draw", () => {
    for (const value of [0, 0.25, 0.5, 0.75, 0.999]) {
      const activity = pickNightActivity(() => value);
      expect(NIGHT_ACTIVITIES).toContain(activity);
    }
  });
});
