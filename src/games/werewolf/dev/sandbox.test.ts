import { describe, expect, it } from "vitest";
import { activeNightRole } from "@/games/werewolf/engine/classic/engine";
import { createSandbox, HOST_ID, JUMP_PHASES, jumpTo, perform, playerSnapshot, step, tvData, type Sandbox } from "@/games/werewolf/dev/sandbox";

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
});
