import { describe, expect, it } from "vitest";
import type { StoredSession } from "@/games/online-game";
import type { ClassicPublicState, ClassicRole } from "@/games/werewolf/contract";
import { DEFAULT_ROOM_SETTINGS, restoreClassic, werewolfOnline } from "@/games/werewolf/server/online";
import { buildPlayerView } from "@/games/werewolf/server/view";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const NOW = Date.UTC(2026, 10, 23, 19);

type View = NonNullable<ReturnType<typeof werewolfOnline.view>> & {
  public: { phase: string; activeNightRole: string | null };
  knownRoles: Record<string, ClassicRole>;
  wolfTargets: Record<string, string | null> | null;
  seerResults: unknown[];
  lovers: string[] | null;
  you: { role: ClassicRole; alive: boolean };
};

/** Session where player uuid(N) holds roleList[N-1]; uuid(1) is the host. Mirrors online.test.ts's helper. */
function session(roleList: ClassicRole[]): StoredSession {
  const members = roleList.map((_, index) => ({ userId: uuid(index + 1), displayName: `Pemain ${index + 1}` }));
  const roles: Partial<Record<ClassicRole, number>> = {};
  for (const role of roleList) roles[role] = (roles[role] ?? 0) + 1;
  const settings = { ...DEFAULT_ROOM_SETTINGS, roles, advanced: true, firstNightKill: true };
  const round = werewolfOnline.createRound(members, settings);
  const stored = { publicState: round.publicState, secretState: round.secretState, settings };
  const state = restoreClassic(stored);
  const assigned = Object.fromEntries(members.map((member, index) => [member.userId, roleList[index]!])) as Record<string, ClassicRole>;
  return { ...stored, secretState: { secret: { ...state.secret, roles: { ...assigned }, originalRoles: { ...assigned } }, settings: state.settings } };
}

function act(stored: StoredSession, n: number, intent: unknown, isHost = n === 1): StoredSession {
  const pub = stored.publicState as ClassicPublicState;
  const now = pub.phaseDeadlineAt ? Date.parse(pub.phaseDeadlineAt) - 1000 : NOW;
  const next = werewolfOnline.applyIntent(stored, intent, { userId: uuid(n), isHost, now, onlineUserIds: pub.players.map((player) => player.id) });
  return { ...stored, publicState: next.publicState, secretState: next.secretState ?? stored.secretState };
}

function expire(stored: StoredSession): StoredSession {
  const pub = stored.publicState as ClassicPublicState;
  const next = werewolfOnline.advance(stored, Date.parse(pub.overtimeEndsAt ?? pub.phaseDeadlineAt!));
  if (!next) throw new Error("did not advance");
  return { ...stored, publicState: next.publicState, secretState: next.secretState ?? stored.secretState };
}

const view = (stored: StoredSession, n: number, isHost = false) => werewolfOnline.view(stored, { userId: uuid(n), isHost }) as View;
const readyAll = (stored: StoredSession, count: number) => Array.from({ length: count }, (_, index) => index + 1).reduce((current, n) => act(current, n, { type: "ready" }), stored);
function toTurn(stored: StoredSession, role: string) {
  let current = stored;
  for (let guard = 0; guard < 10 && view(current, 1).public.activeNightRole !== role; guard += 1) current = expire(current);
  return current;
}

describe("buildPlayerView", () => {
  it("never exposes another player's private role mid-round", () => {
    // One Werewolf (so the round is valid) plus a Seer with no shared team: player A should learn
    // nothing about player B's (the Werewolf's) role, and vice versa.
    const stored = session(["SEER", "WEREWOLF", "VILLAGER", "VILLAGER", "VILLAGER"]);
    const state = restoreClassic(stored);
    expect(state.public.phase).not.toBe("GAME_OVER");

    const viewA = buildPlayerView(state, { userId: uuid(1), isHost: true })!;
    expect(viewA.you.role).toBe("SEER");
    // The viewer only ever learns their own role plus roles their role is entitled to (teammates); here, nobody else.
    expect(Object.keys(viewA.knownRoles)).toEqual([uuid(1)]);
    for (const n of [2, 3, 4, 5]) {
      expect(viewA.knownRoles[uuid(n)]).toBeUndefined();
    }
    // The public view, embedded in every player's own view, must not reveal per-player roles
    // (the configured composition counts are public, like a deck on the table, but who holds what is not).
    expect(viewA.public.finalRoles).toBeNull();
    expect(viewA.public.originalRoles).toBeNull();

    const viewB = buildPlayerView(state, { userId: uuid(2), isHost: false })!;
    expect(viewB.you.role).toBe("WEREWOLF");
    expect(viewB.knownRoles[uuid(1)]).toBeUndefined();
  });

  it("never gives a Villager fields that belong to other roles", () => {
    const ROLES: ClassicRole[] = ["WEREWOLF", "WEREWOLF", "MINION", "SEER", "MASON", "MASON", "WITCH", "VILLAGER", "VILLAGER"];
    const state = toTurn(readyAll(session(ROLES), 9), "WEREWOLF");
    const villager = view(state, 8);
    expect(villager.you.role).toBe("VILLAGER");
    expect(villager.wolfTargets).toBeNull();
    expect(villager.seerResults).toEqual([]);
    expect(villager.lovers).toBeNull();
    expect(villager.knownRoles).toEqual({ [uuid(8)]: "VILLAGER" });
  });

  it("shows packmates to the pack and Minion once they meet, but never to a Villager", () => {
    const ROLES: ClassicRole[] = ["WEREWOLF", "WEREWOLF", "MINION", "SEER", "MASON", "MASON", "WITCH", "VILLAGER", "VILLAGER"];
    const state = readyAll(session(ROLES), 9);
    // Before the pack's own night-1 turn, everyone (including the Minion) knows only their own role.
    expect(view(state, 1).knownRoles).toEqual({ [uuid(1)]: "WEREWOLF" });
    expect(view(state, 3).knownRoles).toEqual({ [uuid(3)]: "MINION" });

    const meeting = toTurn(state, "WEREWOLF");
    // Werewolves see each other.
    expect(view(meeting, 1).knownRoles).toEqual({ [uuid(1)]: "WEREWOLF", [uuid(2)]: "WEREWOLF" });
    // The Minion sees the pack, but the pack does not see the Minion back.
    expect(view(meeting, 3).knownRoles).toEqual({ [uuid(1)]: "WEREWOLF", [uuid(2)]: "WEREWOLF", [uuid(3)]: "MINION" });
    expect(view(meeting, 1).knownRoles[uuid(3)]).toBeUndefined();
    // A Villager still learns nothing about anyone else, even while the pack is meeting.
    expect(view(meeting, 8).knownRoles).toEqual({ [uuid(8)]: "VILLAGER" });
  });

  it("reveals Masons to each other only once their own night-1 turn starts", () => {
    const ROLES: ClassicRole[] = ["WEREWOLF", "WEREWOLF", "MINION", "SEER", "MASON", "MASON", "WITCH", "VILLAGER", "VILLAGER"];
    let state = readyAll(session(ROLES), 9);
    expect(view(state, 5).knownRoles).toEqual({ [uuid(5)]: "MASON" });
    state = toTurn(state, "MASON");
    expect(view(state, 5).knownRoles).toEqual({ [uuid(5)]: "MASON", [uuid(6)]: "MASON" });
    // Still invisible to anyone outside the Mason pair.
    expect(view(state, 8).knownRoles).toEqual({ [uuid(8)]: "VILLAGER" });
  });

  it("shows live wolf picks only to Werewolves during the pack's own turn", () => {
    const ROLES: ClassicRole[] = ["WEREWOLF", "WEREWOLF", "MINION", "SEER", "MASON", "MASON", "WITCH", "VILLAGER", "VILLAGER"];
    const state = toTurn(readyAll(session(ROLES), 9), "WEREWOLF");
    const targeted = act(state, 1, { type: "wolf-target", targetId: uuid(8) });
    expect(view(targeted, 2).wolfTargets).toEqual({ [uuid(1)]: uuid(8) });
    // Not shown to the Minion (pack-adjacent but not a wolf) or to a Villager.
    expect(view(targeted, 3).wolfTargets).toBeNull();
    expect(view(targeted, 8).wolfTargets).toBeNull();
  });

  it("filters Seer results to the asking Seer only", () => {
    // Includes an Apprentice Seer, whose role also passes the SEER/APPRENTICE_SEER gate in view.ts
    // — without the `seerId === viewer.userId` filter, they'd see the Seer's own inspection result.
    const ROLES: ClassicRole[] = ["WEREWOLF", "SEER", "APPRENTICE_SEER", "DOCTOR", "VILLAGER"];
    let state = toTurn(readyAll(session(ROLES), ROLES.length), "SEER");
    state = act(state, 2, { type: "night-action", actionType: "SEER_INSPECT", targetId: uuid(1) });
    expect(view(state, 2).seerResults).not.toEqual([]);
    expect(view(state, 1).seerResults).toEqual([]);
    expect(view(state, 3).seerResults).toEqual([]);
    expect(view(state, 4).seerResults).toEqual([]);
  });
});
