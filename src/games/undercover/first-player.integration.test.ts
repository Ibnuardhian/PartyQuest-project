import { afterEach, describe, expect, it } from "vitest";
import type { StoredSession } from "@/games/online-game";
import type { PublicState } from "@/games/undercover/contract";
import { confirmOfflineElimination, finishOfflineClueRound, undercoverGame } from "@/games/undercover/engine";
import { clearRoomOpenerState } from "@/games/undercover/first-player";
import { parseLocalGameState } from "@/games/undercover/local-session";
import { undercoverOnline } from "@/games/undercover/server/online";

const members = ["Alya", "Bima", "Citra", "Dewi"].map((displayName, index) => ({ userId: `user-${index}`, displayName }));
const names = members.map((member) => member.displayName);
const settings = { category: "makanan" as const, undercoverCount: 1, mrWhiteEnabled: true };
const pub = (session: StoredSession) => session.publicState as PublicState;

/** Deals a game in the room and confirms every card, which opens clue round 1. */
function playToClue(roomId: string) {
  const round = undercoverOnline.createRound(members, settings, roomId);
  let session: StoredSession = { publicState: round.publicState, secretState: round.secretState, settings };
  for (const member of members) {
    session = { ...session, publicState: undercoverOnline.applyIntent(session, { type: "confirm-reveal" }, { userId: member.userId, isHost: false, now: Date.now(), onlineUserIds: [] }).publicState };
  }
  return session;
}

const reveal = (state: ReturnType<typeof undercoverGame.createInitialState>) =>
  state.public.players.reduce((next, player) => undercoverGame.applyAction(next, { type: "confirm-reveal", playerId: player.id }), state);

afterEach(() => {
  clearRoomOpenerState("room-1");
  clearRoomOpenerState("local");
});

describe("opener in Undercover", () => {
  it("opens with a different member in each game of the room until all have opened, whatever their role", () => {
    const openers = members.map(() => pub(playToClue("room-1")).opener!.firstPlayerId);
    expect(openers.sort()).toEqual(members.map((member) => member.userId));
  });

  it("keeps the room id out of the public state", () => {
    expect(JSON.stringify(playToClue("room-1").publicState)).not.toContain("room-1");
  });

  it("picks a new living opener for each new clue round", () => {
    // Without Mr. White, losing one Civilian leaves the game running (2 against 1).
    let state = reveal(undercoverGame.createInitialState(names, { ...settings, mrWhiteEnabled: false }));
    const first = state.public.opener!;
    expect(first.roundNumber).toBe(1);
    const civilian = state.secret.assignments.find((item) => item.role === "civilian")!.playerId;
    state = confirmOfflineElimination(finishOfflineClueRound(state), civilian);
    expect(state.public.opener!.roundNumber).toBe(2);
    expect(state.public.opener!.firstPlayerId).not.toBe(civilian);
    expect(state.public.opener!.firstPlayerId).not.toBe(first.firstPlayerId);
  });

  it("draws nothing for a session that started before the opener existed", () => {
    const dealt = undercoverGame.createInitialState(names, settings);
    const old = { ...dealt, secret: { ...dealt.secret, openerGameId: undefined } };
    expect(reveal(old).public.opener).toBeUndefined();
  });

  it("survives a Pass-and-Play refresh and matches players by name at the next table", () => {
    const state = reveal(undercoverGame.createInitialState(names, settings));
    const restored = parseLocalGameState(JSON.stringify(state))!;
    expect(restored.public.opener).toEqual(state.public.opener);
    expect(restored.secret.openerGameId).toBe(state.secret.openerGameId);

    const nameOf = (game: typeof state) => game.public.players.find((player) => player.id === game.public.opener!.firstPlayerId)!.name;
    const reversed = [...names].reverse();
    const openers = [nameOf(state), ...[1, 2, 3].map(() => nameOf(reveal(undercoverGame.createInitialState(reversed, settings))))];
    expect(openers.sort()).toEqual([...names].sort());
  });
});
