import { describe, expect, it } from "vitest";
import { createSandbox, jumpTo } from "@/games/werewolf/dev/sandbox";
import { buildPublicView } from "@/games/werewolf/server/view";
import { deathInfo, factionOf, isDesignedPeacefulFirstNight, timeline, tvTheme, winnerTone } from "@/games/werewolf/ui/tv-model";
import type { WerewolfView } from "@/games/werewolf/ui/labels";

const view = (sandbox: ReturnType<typeof createSandbox>) => buildPublicView(sandbox.state);
const base = { playerCount: 9, advanced: true, viewerRole: "RANDOM" as const, firstNightKill: true };

describe("TV model", () => {
  it("is daylight while the village talks and votes, and night otherwise (lobby, reveal, night, end)", () => {
    expect(tvTheme(null)).toBe("night");
    const day = jumpTo(createSandbox({ ...base, seed: 3 }), { phase: "DAY_DISCUSSION" }).sandbox;
    expect(tvTheme(view(day))).toBe("day");
    expect(tvTheme(view(jumpTo(createSandbox({ ...base, seed: 3 }), { phase: "OPEN_VOTING" }).sandbox))).toBe("day");
    expect(tvTheme(view(createSandbox({ ...base, seed: 3 })))).toBe("night");
    expect(tvTheme(view(jumpTo(createSandbox({ ...base, seed: 3 }), { phase: "GAME_OVER" }).sandbox))).toBe("night");
  });

  it("marks last night's victims as fresh in the morning, and an execution as fresh at nightfall", () => {
    let morning = null as ReturnType<typeof createSandbox> | null;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const candidate = jumpTo(createSandbox({ ...base, seed }), { phase: "DAY_DISCUSSION" }).sandbox;
      if (view(candidate).players.some((player) => !player.alive)) { morning = candidate; break; }
    }
    expect(morning).not.toBeNull();
    const dawn = view(morning!);
    const info = deathInfo(dawn);
    const dead = dawn.players.filter((player) => !player.alive);
    expect(dead.every((player) => info[player.id]!.state === "fresh" && info[player.id]!.label === "Tewas · Semalam")).toBe(true);
    expect(dawn.players.filter((player) => player.alive).every((player) => info[player.id]!.label === "Hidup")).toBe(true);
  });

  it("tells earlier casualties from fresh ones and details each death on the end screen", () => {
    const over = jumpTo(createSandbox({ ...base, seed: 5 }), { phase: "GAME_OVER" }).sandbox;
    const final = view(over);
    const info = deathInfo(final);
    for (const player of final.players) {
      if (player.alive) expect(info[player.id]!.state).toBe("alive");
      else {
        expect(info[player.id]!.state).toBe("earlier");
        expect(info[player.id]!.label).toBe("Gugur †");
        expect(info[player.id]!.detail).toMatch(/Tewas · Malam \d|Dieksekusi|Ditembak Pemburu|AFK/);
      }
    }
  });

  it("lists the game in order with a moon for each night and a sun for each day", () => {
    const final = view(jumpTo(createSandbox({ ...base, seed: 5 }), { phase: "GAME_OVER" }).sandbox);
    const items = timeline(final);
    expect(items.length).toBeGreaterThan(1);
    expect(items[0]).toMatchObject({ icon: "moon", title: "Malam 1" });
    expect(items.some((item) => item.icon === "sun")).toBe(true);
  });

  it("treats a victimless night 1 as designed (no banner) only when first-night-kill is off", () => {
    const withSetting = (firstNightKill: boolean) => ({ firstNightKill }) as unknown as WerewolfView["public"];
    expect(isDesignedPeacefulFirstNight(withSetting(false), { night: 1, deadPlayerIds: [] })).toBe(true);
    // The setting is on, so a victimless night 1 is a genuine (if lucky) peaceful night, same as any other.
    expect(isDesignedPeacefulFirstNight(withSetting(true), { night: 1, deadPlayerIds: [] })).toBe(false);
    // A later victimless night is always real news, regardless of the setting.
    expect(isDesignedPeacefulFirstNight(withSetting(false), { night: 2, deadPlayerIds: [] })).toBe(false);
    // A death from some other source (e.g. Witch poison) on night 1 is still real news.
    expect(isDesignedPeacefulFirstNight(withSetting(false), { night: 1, deadPlayerIds: ["p1"] })).toBe(false);
  });

  it("colours roles and winners by faction", () => {
    expect(factionOf("WEREWOLF")).toBe("evil");
    expect(factionOf("SEER")).toBe("good");
    expect(factionOf("TANNER")).toBe("neutral");
    expect(factionOf("VAMPIRE")).toBe("neutral");
    expect(winnerTone("WEREWOLF")).toBe("evil");
    expect(winnerTone("VILLAGER")).toBe("good");
    expect(winnerTone("TANNER")).toBe("neutral");
  });
});
