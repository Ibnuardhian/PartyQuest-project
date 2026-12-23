import { describe, expect, it } from "vitest";
import { advanceActivityStep, NIGHT_ACTIVITIES, numberActivitySteps, sampleNightActivities, shuffle } from "@/games/werewolf/ui/night-activities";

describe("Night activities (Fake Tap)", () => {
  it("provides the eight requested activities with three to eight steps", () => {
    expect(NIGHT_ACTIVITIES.map((item) => item.id)).toEqual(["telur", "teh", "rumah", "kapak", "herbal", "jubah", "lilin", "kandang"]);
    expect(NIGHT_ACTIVITIES.map(({ steps }) => steps.length)).toEqual([3, 4, 5, 6, 7, 8, 3, 6]);
  });
  it("shows and shuffles every activity", () => {
    const sampled = sampleNightActivities(() => 0);
    expect(sampled).toHaveLength(8);
    expect(new Set(sampled.map(({ id }) => id)).size).toBe(8);
    expect(sampled.map(({ id }) => id)).not.toEqual(NIGHT_ACTIVITIES.map(({ id }) => id));
  });
  it("keeps logical step numbers when numbered buttons are shuffled", () => {
    const shuffled = shuffle(numberActivitySteps(["a", "b", "c"]), () => 0);
    expect(shuffled.map(({ stepNumber }) => stepNumber)).toEqual([2, 3, 1]);
    expect(shuffled.map(({ label }) => label)).toEqual(["2. b", "3. c", "1. a"]);
  });
  it("advances only on the expected step", () => {
    expect(advanceActivityStep(2, 3, 5)).toEqual({ nextStep: 2, complete: false });
    expect(advanceActivityStep(5, 5, 5)).toEqual({ nextStep: 6, complete: true });
  });
});
