import { describe, expect, it } from "vitest";
import { advanceActivityStep, NIGHT_ACTIVITIES, nightActivityGridSize, nightActivityOptionCount, sampleNightActivities, shuffle, shuffleNightActivitySteps } from "@/games/werewolf/ui/night-activities";

describe("Night activities (Fake Tap)", () => {
  it("provides the full 12 activity template with five steps each", () => {
    expect(NIGHT_ACTIVITIES).toHaveLength(12);
    for (const activity of NIGHT_ACTIVITIES) expect(activity.steps).toHaveLength(5);
    expect(NIGHT_ACTIVITIES[1]?.label).toBe("Panggang Sapi");
    expect(NIGHT_ACTIVITIES[3]?.steps.at(-1)).toBe("Aduk teh");
  });

  it.each([[3, 2], [4, 3], [8, 7], [9, 8], [30, 8]])("samples the requested count for %i players", (playerCount, expected) => {
    const sampled = sampleNightActivities(playerCount, 0, 1, 0);
    expect(sampled).toHaveLength(expected);
    expect(new Set(sampled.map(({ id }) => id)).size).toBe(expected);
  });

  it("pads the five activity steps to the role-target grid size when the lobby has more targets", () => {
    expect(nightActivityOptionCount(8)).toBe(7);
    expect(nightActivityGridSize(8, 5)).toBe(7);
    expect(nightActivityGridSize(8, 5) - 5).toBe(2);
    expect(nightActivityGridSize(4, 5)).toBe(5);
  });

  it("assigns different activity menus to every player in the same night and round", () => {
    for (const playerCount of [3, 8, 16]) {
      const menus = Array.from({ length: playerCount }, (_, playerIndex) =>
        sampleNightActivities(playerCount, playerIndex, 2, 0).map(({ id }) => id).sort().join(","),
      );
      expect(new Set(menus).size).toBe(playerCount);
    }
  });

  it("keeps assignments synchronized across devices and changes menus on a fresh round", () => {
    expect(sampleNightActivities(8, 3, 2, 1)).toEqual(sampleNightActivities(8, 3, 2, 1));
    expect(sampleNightActivities(8, 3, 2, 1)).not.toEqual(sampleNightActivities(8, 3, 2, 2));
  });

  it("shuffles step copies without changing their source", () => {
    const source = ["a", "b", "c", "d"];
    const shuffled = shuffleNightActivitySteps(source, () => 0);
    expect(shuffled).toEqual(["b", "c", "d", "a"]);
    expect(source).toEqual(["a", "b", "c", "d"]);
  });

  it("randomizes activity tile order without changing the assigned menu", () => {
    const menu = sampleNightActivities(8, 2, 1, 0);
    const shuffled = shuffle(menu, () => 0);
    expect(shuffled).toHaveLength(menu.length);
    expect(shuffled.map(({ id }) => id).sort()).toEqual(menu.map(({ id }) => id).sort());
    expect(shuffled.map(({ id }) => id)).not.toEqual(menu.map(({ id }) => id));
  });

  it("advances only on the expected step and completes after the last step", () => {
    expect(advanceActivityStep(2, 3, 5)).toEqual({ nextStep: 2, complete: false });
    expect(advanceActivityStep(5, 5, 5)).toEqual({ nextStep: 6, complete: true });
  });
});
