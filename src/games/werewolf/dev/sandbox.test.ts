import { describe, expect, it } from "vitest";
import { activeNightRole } from "@/games/werewolf/engine/classic/engine";
import { createSandbox, HOST_ID, JUMP_PHASES, jumpTo, perform, playerSnapshot, plotPick, plotSandbox, shiftClock, step, tvData, type Sandbox } from "@/games/werewolf/dev/sandbox";

const options = (overrides: Partial<Parameters<typeof createSandbox>[0]> = {}) => ({ playerCount: 8, advanced: false, viewerRole: "RANDOM" as const, seed: 1, ...overrides });

describe("dev sandbox", () => {
  it("runs a whole game to its end with bots, for every size and both modes", () => {
    for (const advanced of [false, true]) {
      for (let count = 5; count <= 16; count += 1) {
        for (const seed of [1, 2, 3]) {
          const { sandbox, reachedTarget } = jumpTo(createSandbox(options({ playerCount: count, advanced, seed })), { phase: "GAME_OVER" }, 600);
          expect(sandbox.state.public.phase, `${count} players, advanced ${advanced}, seed ${seed}`).toBe("GAME_OVER");
          expect(reachedTarget).toBe(true);
          expect(sandbox.state.public.winner).not.toBeNull();
        }
      }
    }
  });

  it("jumps to a chosen night turn, and the viewer gets the role asked for", () => {
    const start = createSandbox(options({ viewerRole: "DOCTOR" }));
    expect(start.state.secret.roles[HOST_ID]).toBe("DOCTOR");
    const { sandbox, reachedTarget } = jumpTo(start, { phase: "NIGHT_TURN", role: "DOCTOR" });
    expect(reachedTarget).toBe(true);
    expect(activeNightRole(sandbox.state)).toBe("DOCTOR");
  });

  it("can hand the viewer a role that is not in the deck, keeping the night queue in step", () => {
    const start = createSandbox(options({ viewerRole: "VAMPIRE", advanced: true }));
    expect(start.state.secret.roles[HOST_ID]).toBe("VAMPIRE");
    expect(start.state.settings.roles.VAMPIRE).toBe(1);
    expect(Object.values(start.state.settings.roles).reduce((sum, count) => sum + (count ?? 0), 0)).toBe(8);
    const { sandbox } = jumpTo(start, { phase: "NIGHT_TURN", role: "VAMPIRE" });
    expect(activeNightRole(sandbox.state)).toBe("VAMPIRE");
  });

  it("arranges a tie on request, and the defense lasts as long as the configured discussion", () => {
    let tied = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { sandbox, reachedTarget } = jumpTo(createSandbox(options({ playerCount: 9, seed })), { phase: "TIE_DEFENSE" });
      if (!reachedTarget) continue;
      tied += 1;
      const pub = sandbox.state.public;
      expect(pub.tiedPlayerIds.length).toBeGreaterThan(1);
      expect(Date.parse(pub.phaseDeadlineAt!) - Date.parse(pub.actionStartsAt!)).toBe(sandbox.state.settings.dayDiscussionSeconds * 1000);
    }
    expect(tied).toBeGreaterThan(0);
  });

  it("lets the Guardian Angel protect a Werewolf as well as anyone else", () => {
    const start = createSandbox(options({ viewerRole: "DOCTOR" }));
    const { sandbox } = jumpTo(start, { phase: "NIGHT_TURN", role: "DOCTOR" });
    const view = playerSnapshot(sandbox, HOST_ID, { tvConnected: false })!;
    const wolf = sandbox.state.public.players.find((player) => sandbox.state.secret.roles[player.id] === "WEREWOLF")!;
    expect(view.public.players.filter((player) => player.alive).map((player) => player.id)).toContain(wolf.id);
    const result = perform(sandbox, HOST_ID, { type: "night-action", actionType: "DOCTOR_PROTECT", targetId: wolf.id });
    expect(result.error).toBeNull();
    expect(result.sandbox.state.secret.night.doctorTarget).toBe(wolf.id);
  });

  it("shows the same game on the player and TV screens, with the TV never carrying roles", () => {
    const sandbox: Sandbox = step(createSandbox(options()));
    const tv = tvData(sandbox);
    expect(tv.session?.view.phase).toBe(sandbox.state.public.phase);
    expect(tv.session?.view.finalRoles).toBeNull();
    expect(JUMP_PHASES.length).toBeGreaterThan(5);
  });

  it("shifts every running deadline together, so a paused clock leaves the time left unchanged", () => {
    const turn = jumpTo(createSandbox(options({ viewerRole: "DOCTOR" })), { phase: "NIGHT_TURN", role: "DOCTOR" }).sandbox;
    const before = turn.state.public;
    const after = shiftClock(turn, 5000).state.public;
    expect(Date.parse(after.phaseDeadlineAt!) - Date.parse(before.phaseDeadlineAt!)).toBe(5000);
    expect(Date.parse(after.actionStartsAt!) - Date.parse(before.actionStartsAt!)).toBe(5000);
    expect(Date.parse(after.phaseDeadlineAt!) - Date.parse(after.actionStartsAt!)).toBe(Date.parse(before.phaseDeadlineAt!) - Date.parse(before.actionStartsAt!));
    // The original is untouched (states are values, so stepping back can restore them).
    expect(turn.state.public.phaseDeadlineAt).toBe(before.phaseDeadlineAt);
  });
});

describe("plotting roles", () => {
  const ids = (count: number) => Array.from({ length: count }, (_, index) => `p${index + 1}`);
  const plot = (roles: string[]) => Object.fromEntries(ids(roles.length).map((id, index) => [id, roles[index]])) as Record<string, never>;

  it("deals exactly the plotted roles and rebuilds the deck from them", () => {
    const roles = ["SEER", "WEREWOLF", "VILLAGER", "VILLAGER", "VILLAGER", "WITCH", "VAMPIRE"];
    const result = plotSandbox({ playerCount: 7, advanced: true, seed: 1 }, plot(roles));
    if ("error" in result) throw new Error(result.error);
    ids(7).forEach((id, index) => expect(result.sandbox.state.secret.roles[id]).toBe(roles[index]));
    expect(result.sandbox.state.settings.roles).toMatchObject({ SEER: 1, WEREWOLF: 1, VILLAGER: 3, WITCH: 1, VAMPIRE: 1 });
  });

  it("rejects an impossible table with a message", () => {
    expect("error" in plotSandbox({ playerCount: 5, advanced: true, seed: 1 }, plot(["VILLAGER", "VILLAGER", "VILLAGER", "VILLAGER", "VILLAGER"]))).toBe(true);
    expect("error" in plotSandbox({ playerCount: 5, advanced: true, seed: 1 }, plot(["SEER", "SEER", "WEREWOLF", "VILLAGER", "VILLAGER"]))).toBe(true);
    expect("error" in plotSandbox({ playerCount: 5, advanced: true, seed: 1 }, { p1: "SEER" } as never)).toBe(true);
  });
});

describe("plot table picks", () => {
  const table = { p1: "VILLAGER", p2: "SEER", p3: "WEREWOLF", p4: "VILLAGER", p5: "DOCTOR" } as const;

  it("swaps a unique role with its holder instead of doubling it", () => {
    expect(plotPick(table, "p1", "SEER")).toEqual({ ...table, p1: "SEER", p2: "VILLAGER" });
  });

  it("just sets a role that still has room", () => {
    expect(plotPick(table, "p1", "WEREWOLF")).toEqual({ ...table, p1: "WEREWOLF" });
    expect(plotPick(table, "p2", "VILLAGER")).toEqual({ ...table, p2: "VILLAGER" });
  });

  it("keeps a swapped table valid for plotSandbox", () => {
    const picked = plotPick(table, "p4", "DOCTOR");
    expect("sandbox" in plotSandbox({ playerCount: 5, advanced: true, seed: 1 }, picked)).toBe(true);
  });
});
