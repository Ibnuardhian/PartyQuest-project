import { describe, expect, it } from "vitest";
import type { ClassicAction, ClassicGameState, ClassicRole, NightRole } from "@/games/werewolf/contract";
import { activeNightRole, advanceClassic, applyClassicAction, createClassicGame } from "@/games/werewolf/engine/classic/engine";
import { daySpeech, lineSeconds, MIN_ACTION_SECONDS, nightIntroSpeech, OVERTIME_SECONDS, turnSpeech } from "@/games/werewolf/engine/classic/timing";
import { buildPlayerView, buildPublicView } from "@/games/werewolf/server/view";
import { narrationKey, narrationLines } from "@/games/werewolf/ui/narration";
import { VOICE_PACK, classicVoice } from "@/games/werewolf/voice/templates";

/** The narrator speaks first and the players' countdown starts after it (like ONUW), with overtime for a late holder. */
const NOW = Date.UTC(2026, 10, 25, 20);

function game(roleList: ClassicRole[], nightTurnSeconds = 15): ClassicGameState {
  const players = roleList.map((_, index) => ({ id: `p${index + 1}`, name: `Pemain ${index + 1}` }));
  const roles: Partial<Record<ClassicRole, number>> = {};
  for (const role of roleList) roles[role] = (roles[role] ?? 0) + 1;
  const state = createClassicGame(players, { roles, deadRevealMode: "KEEP_HIDDEN", nightTurnSeconds, dayDiscussionSeconds: 180, advanced: true }, { now: NOW, random: () => 0 });
  const assigned = Object.fromEntries(players.map((player, index) => [player.id, roleList[index]!])) as Record<string, ClassicRole>;
  return { ...state, secret: { ...state.secret, roles: { ...assigned }, originalRoles: { ...assigned } } };
}

const at = (iso: string | null) => Date.parse(iso!);
const act = (state: ClassicGameState, playerId: string, action: ClassicAction, now = NOW) => applyClassicAction(state, { playerId, isHost: playerId === "p1" }, action, { now });
const readyAll = (state: ClassicGameState) => state.public.players.reduce((current, player) => act(current, player.id, { type: "ready" }), state);
const LIST: ClassicRole[] = ["WEREWOLF", "SEER", "DOCTOR", "VILLAGER", "VILLAGER"];

function toTurn(state: ClassicGameState, role: NightRole) {
  let current = state;
  for (let guard = 0; guard < 12 && activeNightRole(current) !== role; guard += 1) {
    const next = advanceClassic(current, at(current.public.overtimeEndsAt ?? current.public.phaseDeadlineAt));
    if (!next) throw new Error("did not advance");
    current = next;
  }
  expect(activeNightRole(current)).toBe(role);
  return current;
}

describe("narrator first, then the clock", () => {
  it("every voice-pack line has a measured length", () => {
    for (const item of VOICE_PACK.items) expect("seconds" in item && item.seconds > 0, item.key).toBe(true);
  });

  it("gives the night intro the time its clip needs (it used to be cut at 6 s)", () => {
    const state = readyAll(game(LIST));
    const seconds = (at(state.public.phaseDeadlineAt) - NOW) / 1000;
    expect(state.public.phase).toBe("NIGHT_INTRO");
    expect(seconds).toBeGreaterThanOrEqual(lineSeconds(classicVoice.nightIntro()));
    expect(seconds).toBe(Math.max(6, nightIntroSpeech(null)));
  });

  it("starts each night turn's countdown only after the call, and never below 10 seconds", () => {
    const intro = readyAll(game(LIST, 10));
    const turn = advanceClassic(intro, at(intro.public.phaseDeadlineAt))!;
    const start = at(intro.public.phaseDeadlineAt);
    expect(turn.public.phase).toBe("NIGHT_TURN");
    expect(at(turn.public.actionStartsAt) - start).toBe(turnSpeech(turn.public.nightQueue[0]!, true, true) * 1000);
    expect(at(turn.public.phaseDeadlineAt) - at(turn.public.actionStartsAt)).toBe(MIN_ACTION_SECONDS * 1000);
    const slower = readyAll(game(LIST, 30));
    const slowTurn = advanceClassic(slower, at(slower.public.phaseDeadlineAt))!;
    expect(at(slowTurn.public.phaseDeadlineAt) - at(slowTurn.public.actionStartsAt)).toBe(30_000);
  });

  it("the Guardian Angel keeps the full window after being called, so the call is not skipped through", () => {
    const doctor = toTurn(readyAll(game(LIST)), "DOCTOR");
    const callMs = turnSpeech("DOCTOR", false) * 1000;
    expect(at(doctor.public.actionStartsAt) - (at(doctor.public.phaseDeadlineAt) - callMs - 15_000)).toBe(callMs);
    expect(lineSeconds(classicVoice.turnStart("DOCTOR")) * 1000).toBeLessThan(callMs);
  });
});

describe("overtime", () => {
  it("runs a turn on once when the holder has not acted, without changing the shared countdown, then moves on", () => {
    const doctor = toTurn(readyAll(game(LIST)), "DOCTOR");
    const deadline = at(doctor.public.phaseDeadlineAt);
    const extended = advanceClassic(doctor, deadline)!;
    expect(extended.public.phase).toBe("NIGHT_TURN");
    expect(activeNightRole(extended)).toBe("DOCTOR");
    // Everyone still sees the same deadline; only the server knows the turn is running on.
    expect(extended.public.phaseDeadlineAt).toBe(doctor.public.phaseDeadlineAt);
    expect(at(extended.public.overtimeEndsAt)).toBe(deadline + OVERTIME_SECONDS * 1000);
    expect(advanceClassic(extended, deadline + 1000)).toBeNull();
    const next = advanceClassic(extended, at(extended.public.overtimeEndsAt))!;
    expect(activeNightRole(next)).not.toBe("DOCTOR");
    expect(next.public.overtimeEndsAt).toBeNull();
  });

  it("does not start an overtime that has already passed (a late request just moves on)", () => {
    const doctor = toTurn(readyAll(game(LIST)), "DOCTOR");
    const late = advanceClassic(doctor, at(doctor.public.phaseDeadlineAt) + (OVERTIME_SECONDS + 5) * 1000)!;
    expect(activeNightRole(late)).not.toBe("DOCTOR");
  });

  it("does not extend when the holder acted, or when nobody alive holds the role", () => {
    const doctor = toTurn(readyAll(game(LIST)), "DOCTOR");
    const acted = act(doctor, "p3", { type: "night-action", actionType: "DOCTOR_PROTECT", targetId: "p4" }, at(doctor.public.actionStartsAt) + 1000);
    expect(advanceClassic(acted, at(acted.public.phaseDeadlineAt))!.public.overtimeEndsAt).toBeNull();
    const dead = { ...doctor, public: { ...doctor.public, players: doctor.public.players.map((player) => player.id === "p3" ? { ...player, alive: false } : player) } };
    expect(advanceClassic(dead, at(dead.public.phaseDeadlineAt))!.public.overtimeEndsAt).toBeNull();
  });

  it("does not strike a holder when the host skips while the narrator is still calling", () => {
    const doctor = toTurn(readyAll(game(LIST)), "DOCTOR");
    const early = act(doctor, "p1", { type: "force-advance" }, at(doctor.public.actionStartsAt) - 1000);
    expect(early.public.players.find((player) => player.id === "p3")?.hasAfkPenalty).toBe(false);
    const late = act(doctor, "p1", { type: "force-advance" }, at(doctor.public.actionStartsAt) + 1000);
    expect(late.public.players.find((player) => player.id === "p3")?.hasAfkPenalty).toBe(true);
  });
});

describe("the day", () => {
  it("counts the discussion only after the dawn announcement and the opening line", () => {
    expect(daySpeech(["Pemain 4"])).toBeGreaterThan(daySpeech(null));
    expect(daySpeech(null)).toBeGreaterThanOrEqual(Math.ceil(lineSeconds(classicVoice.dayStart())));
  });
});

describe("a tied vote", () => {
  it("gives the defense the discussion time the host configured", () => {
    const base = readyAll(game(LIST));
    for (const seconds of [180, 300]) {
      const state: ClassicGameState = { ...base, settings: { ...base.settings, dayDiscussionSeconds: seconds }, public: { ...base.public, phase: "OPEN_VOTING" as const, phaseDeadlineAt: new Date(NOW).toISOString(), votedPlayerIds: [], tiedPlayerIds: [] } };
      const voted = ["p1", "p2", "p3", "p4", "p5"].reduce<ClassicGameState>((current, id, index) => act(current, id, { type: "vote", targetId: ["p2", "p1", "p4", "p3", null][index] ?? null }, NOW - 1000), state);
      expect(voted.public.phase).toBe("TIE_DEFENSE");
      expect(at(voted.public.phaseDeadlineAt) - at(voted.public.actionStartsAt)).toBe(seconds * 1000);
    }
  });
});

describe("a first night without attacks (the default)", () => {
  const first = (): ClassicGameState => {
    const base = game(LIST);
    return { ...base, settings: { ...base.settings, firstNightKill: false } };
  };

  it("lets the pack meet but not hunt: no pick is accepted and nobody dies at dawn", () => {
    let state = toTurn(readyAll(first()), "WEREWOLF");
    expect(() => act(state, "p1", { type: "wolf-target", targetId: "p4" }, at(state.public.actionStartsAt) + 1000)).toThrow("malam pertama");
    state = toTurn(state, "DOCTOR");
    let finished = state;
    for (let guard = 0; guard < 12 && (finished.public.phase === "NIGHT_TURN" || finished.public.phase === "NIGHT_INTRO"); guard += 1) finished = advanceClassic(finished, at(finished.public.overtimeEndsAt ?? finished.public.phaseDeadlineAt)) ?? finished;
    expect(finished.public.phase).toBe("DAY_DISCUSSION");
    expect(finished.public.players.every((player) => player.alive)).toBe(true);
  });

  it("does not give the pack an overtime or an AFK strike on that night", () => {
    const meeting = toTurn(readyAll(first()), "WEREWOLF");
    const ended = advanceClassic(meeting, at(meeting.public.phaseDeadlineAt))!;
    expect(ended.public.overtimeEndsAt).toBeNull();
    const forced = act(meeting, "p1", { type: "force-advance" }, at(meeting.public.actionStartsAt) + 1000);
    expect(forced.public.players.find((player) => player.id === "p1")?.hasAfkPenalty).toBe(false);
  });

  it("hunts from the second night on", () => {
    const run = (state: ClassicGameState, until: (current: ClassicGameState) => boolean) => {
      let current = state;
      for (let guard = 0; guard < 40 && !until(current); guard += 1) current = advanceClassic(current, at(current.public.overtimeEndsAt ?? current.public.phaseDeadlineAt)) ?? current;
      return current;
    };
    // Night 1 passes without an attack, then the day's vote ends with nobody chosen.
    let state = run(readyAll(first()), (current) => current.public.phase === "DAY_DISCUSSION");
    state = advanceClassic(state, at(state.public.phaseDeadlineAt))!;
    expect(state.public.phase).toBe("OPEN_VOTING");
    state = state.public.players.reduce((current, player) => act(current, player.id, { type: "vote", targetId: null }, at(current.public.phaseDeadlineAt) - 1000), state);
    expect(state.public.phase).toBe("NIGHT_INTRO");
    state = toTurn(state, "WEREWOLF");
    expect(state.public.nightNumber).toBe(2);
    state = act(state, "p1", { type: "wolf-target", targetId: "p4" }, at(state.public.actionStartsAt) + 1000);
    state = run(state, (current) => current.public.phase !== "NIGHT_TURN" && current.public.phase !== "NIGHT_INTRO");
    expect(state.public.players.find((player) => player.id === "p4")?.alive).toBe(false);
  });
});

describe("a pass the player chose", () => {
  it("is remembered as chosen, cleared by a real action, and reset for the next turn", () => {
    const base = game(["WEREWOLF", "SEER", "DOCTOR", "WITCH", "VILLAGER"]);
    const witch = toTurn(readyAll({ ...base, settings: { ...base.settings, firstNightKill: true } }), "WITCH");
    const when = at(witch.public.actionStartsAt) + 1000;
    const passed = act(witch, "p4", { type: "night-action", actionType: "SKIP" }, when);
    expect(passed.secret.night.skippedPlayerIds).toEqual(["p4"]);
    const poisoned = act(passed, "p4", { type: "night-action", actionType: "WITCH_POISON", targetId: "p5" }, when);
    expect(poisoned.secret.night.skippedPlayerIds).toEqual([]);
    const next = advanceClassic(passed, at(passed.public.overtimeEndsAt ?? passed.public.phaseDeadlineAt))!;
    expect(next.secret.night.skippedPlayerIds).toEqual([]);
  });
});

describe("narrator after an overtime", () => {
  it("stays silent during the overtime and does not announce the end of a late turn", () => {
    const doctor = toTurn(readyAll(game(LIST)), "DOCTOR");
    const before = narrationKey(buildPublicView(doctor));
    const overtime = advanceClassic(doctor, at(doctor.public.phaseDeadlineAt))!;
    expect(narrationLines(before, buildPublicView(overtime))).toEqual([]);
    const next = advanceClassic(overtime, at(overtime.public.overtimeEndsAt))!;
    expect(next.public.previousTurnLate).toBe(true);
    const lines = narrationLines(narrationKey(buildPublicView(overtime)), buildPublicView(next));
    expect(lines.map((line) => line.clip)).not.toContain(classicVoice.turnEnd().clip);
    expect(lines).toHaveLength(1);
    // A turn that ended on time still gets its "time is up" line.
    const onTime = act(doctor, "p3", { type: "night-action", actionType: "SKIP" }, at(doctor.public.actionStartsAt) + 1000);
    const regular = advanceClassic(onTime, at(onTime.public.phaseDeadlineAt))!;
    expect(regular.public.previousTurnLate).toBe(false);
    expect(narrationLines(narrationKey(buildPublicView(onTime)), buildPublicView(regular))).toHaveLength(2);
  });
});

describe("the Werewolves' first-night meeting call", () => {
  it("replaces the hunting call while the pack only meets, and the hunting call returns when attacks are on", () => {
    const meeting = toTurn(readyAll(game(LIST)), "WEREWOLF");
    const said = narrationLines(narrationKey(buildPublicView(readyAll(game(LIST)))), buildPublicView(meeting)).map((line) => line.clip);
    expect(said).toEqual(["/audio/werewolf/classic/narration/turn_werewolf_meet.mp3"]);
    const base = game(LIST);
    const hunting = toTurn(readyAll({ ...base, settings: { ...base.settings, firstNightKill: true } }), "WEREWOLF");
    const huntingSaid = narrationLines(narrationKey(buildPublicView(readyAll({ ...base, settings: { ...base.settings, firstNightKill: true } }))), buildPublicView(hunting)).map((line) => line.clip);
    expect(huntingSaid).toEqual([classicVoice.turnStart("WEREWOLF").clip]);
  });
});

describe("a first night without attacks wakes only the non-lethal roles", () => {
  const night = (firstNightKill: boolean, list: ClassicRole[]) => {
    const base = game(list);
    return readyAll({ ...base, settings: { ...base.settings, firstNightKill } });
  };
  const FULL: ClassicRole[] = ["WEREWOLF", "SEER", "DOCTOR", "WITCH", "VAMPIRE", "CUPID", "VILLAGER", "VILLAGER", "VILLAGER"];

  it("skips the Guardian Angel, Witch and Vampire, but still wakes the Seer, Cupid, and the pack to meet", () => {
    const queue = night(false, FULL).public.nightQueue;
    for (const role of ["DOCTOR", "WITCH", "VAMPIRE"] as const) expect(queue).not.toContain(role);
    for (const role of ["CUPID", "WEREWOLF", "SEER"] as const) expect(queue).toContain(role);
  });

  it("calls all of them when attacks are on", () => {
    const queue = night(true, FULL).public.nightQueue;
    for (const role of ["DOCTOR", "WITCH", "VAMPIRE", "SEER"] as const) expect(queue).toContain(role);
  });

  it("calls them again from night 2", () => {
    const base = game(FULL);
    const nightTwo = readyAll({ ...base, settings: { ...base.settings, firstNightKill: false }, public: { ...base.public, nightNumber: 1 } });
    expect(nightTwo.public.nightNumber).toBe(2);
    for (const role of ["DOCTOR", "WITCH", "VAMPIRE"] as const) expect(nightTwo.public.nightQueue).toContain(role);
  });
});

describe("a dead Hunter before the shot", () => {
  it("does not see every role until after shooting, even when dead players may watch", async () => {
    const { knownRolesFor } = await import("@/games/werewolf/server/view");
    const base = game(["WEREWOLF", "HUNTER", "SEER", "VILLAGER", "VILLAGER"]);
    const start = readyAll({ ...base, settings: { ...base.settings, deadRevealMode: "SPECTATOR_REVEAL", firstNightKill: true } });
    let state = act(toTurn(start, "WEREWOLF"), "p1", { type: "wolf-target", targetId: "p2" }, at(toTurn(start, "WEREWOLF").public.actionStartsAt) + 1000);
    for (let guard = 0; guard < 12 && state.public.phase !== "HUNTER_REVENGE"; guard += 1) state = advanceClassic(state, at(state.public.overtimeEndsAt ?? state.public.phaseDeadlineAt)) ?? state;
    expect(state.public.phase).toBe("HUNTER_REVENGE");
    expect(Object.keys(knownRolesFor(state, "p2"))).toEqual(["p2"]);
    const shot = act(state, "p2", { type: "hunter-shot", targetId: "p3" }, at(state.public.actionStartsAt) + 1000);
    expect(Object.keys(knownRolesFor(shot, "p2"))).toHaveLength(5);
  });
});

describe("the morning after a first night without attacks", () => {
  it("opens the day straight away: no morning line is spoken or waited for", () => {
    let state = readyAll(game(LIST));
    const states = [state];
    for (let guard = 0; guard < 12 && state.public.phase !== "DAY_DISCUSSION"; guard += 1) {
      state = advanceClassic(state, at(state.public.overtimeEndsAt ?? state.public.phaseDeadlineAt))!;
      states.push(state);
    }
    expect(state.public.phase).toBe("DAY_DISCUSSION");
    const lines = narrationLines(narrationKey(buildPublicView(states.at(-2)!)), buildPublicView(state));
    expect(lines.map((line) => line.clip)).toEqual([classicVoice.dayStart().clip]);
    expect((at(state.public.actionStartsAt) - at(states.at(-2)!.public.overtimeEndsAt ?? states.at(-2)!.public.phaseDeadlineAt)) / 1000).toBe(daySpeech(null));
  });
});

describe("Cupid locking the couple", () => {
  it("accepts the pair once and refuses a second pick, so the lock is final", () => {
    const base = game(["WEREWOLF", "CUPID", "SEER", "VILLAGER", "VILLAGER"]);
    const cupid = toTurn(readyAll(base), "CUPID");
    const when = at(cupid.public.actionStartsAt) + 1000;
    const locked = act(cupid, "p2", { type: "night-action", actionType: "CUPID_LINK", targetId: "p3", secondaryTargetId: "p4" }, when);
    expect(locked.secret.lovers).toEqual(["p3", "p4"]);
    expect(() => act(locked, "p2", { type: "night-action", actionType: "CUPID_LINK", targetId: "p4", secondaryTargetId: "p5" }, when)).toThrow("dikunci");
    expect(buildPublicView(locked)).toBeDefined();
  });
});

describe("a Prince who survives the vote", () => {
  const toVotingDay = () => {
    let state = readyAll(game(["WEREWOLF", "PRINCE", "SEER", "VILLAGER", "VILLAGER"]));
    for (let guard = 0; guard < 14 && state.public.phase !== "DAY_DISCUSSION"; guard += 1) state = advanceClassic(state, at(state.public.overtimeEndsAt ?? state.public.phaseDeadlineAt)) ?? state;
    return advanceClassic(state, at(state.public.phaseDeadlineAt))!;
  };

  it("is announced by name, is not logged as executed, and gets a badge on the shared screen data", () => {
    const voting = toVotingDay();
    expect(voting.public.phase).toBe("OPEN_VOTING");
    const after = voting.public.players.reduce((current, player) => act(current, player.id, { type: "vote", targetId: player.id === "p2" ? "p3" : "p2" }, at(current.public.phaseDeadlineAt) - 1000), voting);
    expect(after.public.revealedPrinceIds).toEqual(["p2"]);
    expect(after.public.log.at(-1)).toMatchObject({ type: "PRINCE", playerId: "p2" });
    expect(after.public.log.find((entry) => entry.type === "EXECUTION")).toMatchObject({ playerId: null });
    const lines = narrationLines(narrationKey(buildPublicView(voting)), buildPublicView(after));
    expect(lines[0]?.text).toBe("Tunggu! Pemain 2 ternyata seorang Pangeran... eksekusi dibatalkan!");
    expect(lines[0]?.fallbackClip).toBe("/audio/werewolf/classic/prince_reveal.mp3");
    expect(lines.at(-1)?.clip).toBe(classicVoice.nightIntro().clip);
    // The night waits for that line too.
    expect((at(after.public.phaseDeadlineAt) - at(voting.public.phaseDeadlineAt)) / 1000).toBeGreaterThanOrEqual(0);
  });
});

describe("the Guardian Angel locking a choice", () => {
  it("is final: a second protection in the same night is refused", () => {
    const base = game(["WEREWOLF", "SEER", "DOCTOR", "VILLAGER", "VILLAGER"]);
    const doctor = toTurn(readyAll({ ...base, settings: { ...base.settings, firstNightKill: true } }), "DOCTOR");
    const when = at(doctor.public.actionStartsAt) + 1000;
    const locked = act(doctor, "p3", { type: "night-action", actionType: "DOCTOR_PROTECT", targetId: "p4" }, when);
    expect(locked.secret.night.doctorTarget).toBe("p4");
    expect(() => act(locked, "p3", { type: "night-action", actionType: "DOCTOR_PROTECT", targetId: "p5" }, when)).toThrow("dikunci");
  });
});

describe("Cupid's lovers dying together", () => {
  const LOVERS: ClassicRole[] = ["WEREWOLF", "CUPID", "SEER", "VILLAGER", "VILLAGER", "VILLAGER"];
  const toDay = (state: ClassicGameState) => {
    let current = state;
    for (let guard = 0; guard < 16 && current.public.phase !== "DAY_DISCUSSION" && current.public.phase !== "HUNTER_REVENGE"; guard += 1) current = advanceClassic(current, at(current.public.overtimeEndsAt ?? current.public.phaseDeadlineAt)) ?? current;
    return current;
  };
  const lovedGame = (firstNightKill: boolean) => {
    const base = game(LOVERS);
    let state = toTurn(readyAll({ ...base, settings: { ...base.settings, firstNightKill } }), "CUPID");
    state = act(state, "p2", { type: "night-action", actionType: "CUPID_LINK", targetId: "p4", secondaryTargetId: "p5" }, at(state.public.actionStartsAt) + 1000);
    return state;
  };

  it("after a night kill: the morning line, then the double-grief line", () => {
    let state = lovedGame(true);
    state = act(toTurn(state, "WEREWOLF"), "p1", { type: "wolf-target", targetId: "p4" }, at(toTurn(state, "WEREWOLF").public.actionStartsAt) + 1000);
    const before = narrationKey(buildPublicView(state));
    const day = toDay(state);
    expect(day.public.players.filter((player) => !player.alive).map((player) => player.id).sort()).toEqual(["p4", "p5"]);
    const lines = narrationLines(before, buildPublicView(day), () => 0).map((line) => line.clip);
    expect(lines).toEqual([classicVoice.morning(2, false, () => 0).clip, classicVoice.loversMorning().clip, classicVoice.dayStart().clip]);
  });

  it("after a vote on one lover: the execution line, then the lovers-vote line", () => {
    const base = lovedGame(false);
    let state = base;
    for (let guard = 0; guard < 16 && state.public.phase !== "DAY_DISCUSSION"; guard += 1) state = advanceClassic(state, at(state.public.overtimeEndsAt ?? state.public.phaseDeadlineAt)) ?? state;
    const voting = advanceClassic(state, at(state.public.phaseDeadlineAt))!;
    const after = voting.public.players.reduce((current, player) => act(current, player.id, { type: "vote", targetId: player.id === "p4" ? "p3" : "p4" }, at(current.public.phaseDeadlineAt) - 1000), voting);
    expect(after.public.players.filter((player) => !player.alive).map((player) => player.id).sort()).toEqual(["p4", "p5"]);
    const lines = narrationLines(narrationKey(buildPublicView(voting)), buildPublicView(after), () => 0);
    expect(lines.map((line) => line.clip ?? "TTS")).toEqual(["TTS", classicVoice.loversDayVote().clip, classicVoice.nightIntro().clip]);
  });

  it("has both heartbreak variants for a lover who follows another death", () => {
    expect(classicVoice.loversHeartbreak(() => 0).clip).not.toBe(classicVoice.loversHeartbreak(() => 0.9).clip);
  });
});

describe("the Troublemaker's second vote", () => {
  it("is announced once (nameless) when called, and the Troublemaker's view says it is spent", async () => {
    const { buildPlayerView } = await import("@/games/werewolf/server/view");
    let state = readyAll(game(["WEREWOLF", "TROUBLEMAKER", "SEER", "VILLAGER", "VILLAGER"]));
    for (let guard = 0; guard < 14 && state.public.phase !== "DAY_DISCUSSION"; guard += 1) state = advanceClassic(state, at(state.public.overtimeEndsAt ?? state.public.phaseDeadlineAt)) ?? state;
    const voting = advanceClassic(state, at(state.public.phaseDeadlineAt))!;
    expect(buildPlayerView(voting, { userId: "p2", isHost: false })?.troublemaker).toEqual({ available: true });
    expect(buildPlayerView(voting, { userId: "p3", isHost: false })?.troublemaker).toBeNull();
    const called = act(voting, "p2", { type: "second-vote" }, at(voting.public.phaseDeadlineAt) - 1000);
    const lines = narrationLines(narrationKey(buildPublicView(voting)), buildPublicView(called));
    expect(lines.map((line) => line.clip)).toEqual([classicVoice.troublemakerDouble().clip]);
    expect(narrationLines(narrationKey(buildPublicView(called)), buildPublicView(called))).toEqual([]);
    expect(buildPlayerView(called, { userId: "p2", isHost: false })?.troublemaker).toEqual({ available: false });
  });
});

describe("the Apprentice Seer's turn", () => {
  const night = (list: ClassicRole[], seerDead = false) => {
    const base = game(list);
    const players = seerDead ? base.public.players.map((player) => base.secret.roles[player.id] === "SEER" ? { ...player, alive: false } : player) : base.public.players;
    return readyAll({ ...base, settings: { ...base.settings, firstNightKill: true }, public: { ...base.public, players } });
  };
  const list: ClassicRole[] = ["WEREWOLF", "SEER", "APPRENTICE_SEER", "VILLAGER", "VILLAGER"];

  it("never gets a night turn or a voice call of its own", () => {
    for (const seerDead of [false, true]) expect(night(list, seerDead).public.nightQueue).not.toContain("APPRENTICE_SEER" as never);
  });

  it("sees the Seer's turn as his own only after the Seer has fallen", () => {
    const aliveView = buildPlayerView(toTurn(night(list), "SEER"), { userId: "p3", isHost: false })!;
    expect(aliveView.you.isMyTurn).toBe(false);
    const deadView = buildPlayerView(toTurn(night(list, true), "SEER"), { userId: "p3", isHost: false })!;
    expect(deadView.you.isMyTurn).toBe(true);
    expect(deadView.seerAlive).toBe(false);
  });

  it("is not struck as AFK for sleeping through the Seer's turn while the Seer lives", () => {
    const seerTurn = toTurn(night(list), "SEER");
    const forced = act(seerTurn, "p1", { type: "force-advance" }, at(seerTurn.public.actionStartsAt) + 1000);
    expect(forced.public.players.find((player) => player.id === "p3")?.hasAfkPenalty).toBe(false);
  });
});
