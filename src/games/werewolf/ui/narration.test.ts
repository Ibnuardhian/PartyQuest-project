import { describe, expect, it } from "vitest";
import type { ClassicAction, ClassicGameState, ClassicRole } from "@/games/werewolf/contract";
import { advanceClassic, applyClassicAction, createClassicGame } from "@/games/werewolf/engine/classic/engine";
import { buildPublicView } from "@/games/werewolf/server/view";
import { narrationKey, narrationLines, type NarrationKey } from "@/games/werewolf/ui/narration";
import { classicVoice, type VoiceLine } from "@/games/werewolf/voice/templates";

const NOW = Date.UTC(2026, 10, 23, 20);
const NAMES = ["Alya", "Budi", "Citra", "Dimas", "Eka", "Fajar"];

function game(roleList: ClassicRole[]): ClassicGameState {
  const players = roleList.map((_, index) => ({ id: `p${index + 1}`, name: NAMES[index]! }));
  const roles: Partial<Record<ClassicRole, number>> = {};
  for (const role of roleList) roles[role] = (roles[role] ?? 0) + 1;
  const state = createClassicGame(players, { roles, deadRevealMode: "KEEP_HIDDEN", nightTurnSeconds: 15, dayDiscussionSeconds: 180, firstNightKill: true }, { now: NOW, random: () => 0 });
  const assigned = Object.fromEntries(players.map((player, index) => [player.id, roleList[index]!])) as Record<string, ClassicRole>;
  return { ...state, secret: { ...state.secret, roles: { ...assigned }, originalRoles: { ...assigned } } };
}

/** Lets the phase run out; a night turn nobody acted in gets its overtime first, so run out that too. */
const expire = (state: ClassicGameState) => {
  const next = advanceClassic(state, Date.parse(state.public.phaseDeadlineAt!))!;
  return next.public.overtimeEndsAt && !state.public.overtimeEndsAt ? advanceClassic(next, Date.parse(next.public.overtimeEndsAt))! : next;
};
const act = (state: ClassicGameState, id: string, action: ClassicAction) =>
  applyClassicAction(state, { playerId: id, isHost: id === "p1" }, action, { now: state.public.phaseDeadlineAt ? Date.parse(state.public.phaseDeadlineAt) - 1000 : NOW });
const readyAll = (state: ClassicGameState) => state.public.players.reduce((current, player) => act(current, player.id, { type: "ready" }), state);

/** Collects what the narrator would say for each successive state. */
function narrate(states: ClassicGameState[]) {
  let prev: NarrationKey | null = null;
  return states.map((state) => {
    const view = buildPublicView(state);
    const lines = narrationLines(prev, view);
    prev = narrationKey(view);
    return lines;
  });
}

/** Static clips as their file name; named (server TTS) lines as "TTS: text". */
const describeLines = (lines: VoiceLine[]) => lines.map((line) => line.clip ? line.clip.split("/").at(-1)! : `TTS: ${line.text}`);

describe("narration", () => {
  it("calls roles at night, names the victim at dawn, and names the executed player", () => {
    const intro = readyAll(game(["WEREWOLF", "SEER", "DOCTOR", "VILLAGER", "VILLAGER"]));
    const wolfTurn = expire(intro);
    const picked = act(wolfTurn, "p1", { type: "wolf-target", targetId: "p4" });
    const doctorTurn = expire(picked);
    const seerTurn = expire(doctorTurn);
    const day = expire(seerTurn);
    const voting = expire(day);
    const afterVote = ["p1", "p2", "p3", "p5"].reduce((current, id) => act(current, id, { type: "vote", targetId: id === "p1" ? "p2" : "p1" }), voting);
    const said = narrate([intro, wolfTurn, picked, doctorTurn, seerTurn, day, voting, afterVote]).map(describeLines);
    expect(said[0]).toEqual(["night_intro.mp3"]);
    expect(said[1]).toEqual(["turn_werewolf.mp3"]);
    expect(said[2]).toEqual([]);
    expect(said[3]).toEqual(["turn_end.mp3", "turn_doctor.mp3"]);
    // The Doctor did not act, so that turn ran into overtime: its end is not announced.
    expect(said[4]).toEqual(["turn_seer.mp3"]);
    // One victim and a Guardian Angel in the room: a nameless "1 dead + Guardian" variant, then the discussion opening.
    expect(said[5]![0]).toMatch(/^morning_1dead_ga_0[12]\.mp3$/);
    expect(said[5]![1]).toBe("day_discussion_start.mp3");
    expect(said[6]).toEqual(["voting_start.mp3"]);
    expect(said[7]).toEqual(["TTS: Warga desa telah memutuskan... Alya dieksekusi hari ini!", "win_villager.mp3"]);
    // Night lines are static role-only clips and never carry a player's name.
    for (const line of [...said[0]!, ...said[1]!, ...said[3]!]) for (const name of NAMES) expect(line).not.toContain(name);
  });

  it("picks the morning line by how many died and whether the Guardian Angel is in the room, with static, nameless clips", () => {
    const keyOf = (count: number, guardian: boolean, random: number) => classicVoice.morning(count, guardian, () => random).clip!.split("/").at(-1)!;
    expect(keyOf(0, true, 0)).toBe("morning_safe_01.mp3");
    expect(keyOf(0, false, 0.9)).toBe("morning_safe_02.mp3");
    expect(keyOf(1, false, 0)).toBe("morning_1dead_std_01.mp3");
    expect(keyOf(1, true, 0.9)).toBe("morning_1dead_ga_02.mp3");
    expect(keyOf(2, false, 0)).toBe("morning_multidead_std_01.mp3");
    expect(keyOf(3, true, 0.9)).toBe("morning_multidead_ga_02.mp3");
    // Both variants of each situation exist and differ, so the narration varies from day to day.
    for (const guardian of [false, true]) for (const count of [0, 1, 2]) {
      const [a, b] = classicVoice.morningVariants(count, guardian);
      expect(a!.clip).not.toBe(b!.clip);
      // Static clips: no placeholder for a player's name.
      expect(`${a!.text} ${b!.text}`).not.toContain("{");
    }
  });

  it("says a morning line even when nobody died, before the discussion opens", () => {
    const intro = readyAll(game(["WEREWOLF", "SEER", "DOCTOR", "VILLAGER", "VILLAGER"]));
    const states = [intro];
    let current = intro;
    for (let guard = 0; guard < 12 && current.public.phase !== "DAY_DISCUSSION"; guard += 1) { current = expire(current); states.push(current); }
    const said = narrate(states).map(describeLines).at(-1)!;
    expect(said[0]).toMatch(/^morning_safe_0[12]\.mp3$/);
    expect(said[1]).toBe("day_discussion_start.mp3");
  });

  it("announces the dawn before an overnight Hunter's shot", () => {
    const intro = readyAll(game(["WEREWOLF", "HUNTER", "VILLAGER", "VILLAGER", "VILLAGER", "VILLAGER"]));
    const wolfTurn = expire(intro);
    const picked = act(wolfTurn, "p1", { type: "wolf-target", targetId: "p2" });
    const hunter = expire(picked);
    expect(hunter.public.phase).toBe("HUNTER_REVENGE");
    const said = narrate([intro, wolfTurn, picked, hunter]).map(describeLines);
    expect(said[3]![0]).toMatch(/^morning_1dead_std_0[12]\.mp3$/);
    expect([said[3]![1]]).toEqual([
      "TTS: Sang Pemburu, Budi, gugur, namun ia sempat menarik pelatuk senjatanya! Budi... pilih satu targetmu di layar sekarang!",
    ]);
  });

  it("announces the Hunter's shot (one of three variants) before the discussion opens", () => {
    const intro = readyAll(game(["WEREWOLF", "HUNTER", "VILLAGER", "VILLAGER", "VILLAGER", "VILLAGER"]));
    const hunter = expire(act(expire(intro), "p1", { type: "wolf-target", targetId: "p2" }));
    expect(hunter.public.phase).toBe("HUNTER_REVENGE");
    const shot = act(hunter, "p2", { type: "hunter-shot", targetId: "p3" });
    const said = narrate([hunter, shot]).map(describeLines);
    expect(said[1]![0]).toMatch(/^hunter_fire_0[123]\.mp3$/);
    expect(said[1]![1]).toBe("day_discussion_start.mp3");
    // A timed-out Hunter fires nothing, so nothing is announced as a shot.
    const timedOut = expire(hunter);
    expect(narrate([hunter, timedOut]).map(describeLines)[1]!.some((name) => name.startsWith("hunter_fire"))).toBe(false);
    // The wait before the discussion clock covers the shot line too.
    const shotSeconds = (Date.parse(shot.public.phaseDeadlineAt!) - Date.parse(shot.public.actionStartsAt!)) / 1000;
    expect(shotSeconds).toBe(shot.settings.dayDiscussionSeconds);
    expect(Date.parse(shot.public.actionStartsAt!) - (Date.parse(hunter.public.phaseDeadlineAt!) - 1000)).toBeGreaterThan(9000);
  });
});
