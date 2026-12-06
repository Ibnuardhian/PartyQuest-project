import { describe, expect, it } from "vitest";
import { OnlineGameError, type StoredSession } from "@/games/online-game";
import type { NineLivesPublicState, NineLivesSecretState } from "@/games/nine-lives/contract";
import { nineLivesOnline, OFFLINE_TURN_MS, restoreState, seatColors, type NineLivesPlayerView } from "@/games/nine-lives/server/online";

const ids = [1, 2, 3].map((index) => `00000000-0000-4000-8000-00000000000${index}`);
const members = ids.map((userId, index) => ({ userId, displayName: ["Ayu", "Budi", "Citra"][index]! }));

function newSession(colors: Array<string | null> = [null, null, null]): StoredSession {
  const settings = nineLivesOnline.parseSettings({ playerSeconds: 180 });
  const round = nineLivesOnline.createRound(members.map((member, index) => ({ ...member, color: colors[index] })), settings);
  return { publicState: round.publicState, secretState: round.secretState, settings };
}
const pub = (session: StoredSession) => session.publicState as NineLivesPublicState;
const secret = (session: StoredSession) => session.secretState as NineLivesSecretState;
const ctx = (userId: string, now = Date.now()) => ({ userId, isHost: userId === ids[0], now, onlineUserIds: ids });
const apply = (session: StoredSession, userId: string, intent: unknown, now?: number): StoredSession => {
  const next = nineLivesOnline.applyIntent(session, intent, ctx(userId, now));
  return { ...session, publicState: next.publicState, secretState: next.secretState ?? session.secretState };
};
function expectError(run: () => unknown, code: string) {
  try { run(); } catch (cause) { expect(cause).toBeInstanceOf(OnlineGameError); expect((cause as OnlineGameError).code).toBe(code); return; }
  throw new Error(`expected ${code}`);
}

describe("Nine Lives online adapter", () => {
  it("deals a round that the platform can store: two-player minimum, alive flags, a color per seat", () => {
    expect(nineLivesOnline.minPlayers).toBe(2);
    const session = newSession(["biru", "biru", "bukan-warna"]);
    const players = pub(session).players as Array<{ id: string; alive?: boolean; color: string | null }>;
    expect(players.every((player) => player.alive === true)).toBe(true);
    expect(players.map((player) => player.color)).toEqual(["biru", "ungu", "hijau"]);
    expect(pub(session).phase).toBe("PLAYING");
  });

  it("rejects settings outside the clock range", () => {
    expectError(() => nineLivesOnline.parseSettings({ playerSeconds: 10 }), "invalid_input");
    expectError(() => nineLivesOnline.parseSettings({ playerSeconds: 180, extra: true }), "invalid_input");
    expect(nineLivesOnline.parseSettings(undefined)).toEqual({ playerSeconds: 180 });
  });

  it("shows each player only their own hand, and the TV no card at all", () => {
    const session = newSession();
    const view = nineLivesOnline.view(session, { userId: ids[1]!, isHost: false }) as NineLivesPlayerView;
    expect(view.hand.map((card) => card.id)).toEqual(secret(session).hands[ids[1]!]!.map((card) => card.id));
    const text = JSON.stringify(view);
    for (const other of [ids[0]!, ids[2]!]) for (const card of secret(session).hands[other]!) expect(text).not.toContain(`"${card.id}"`);
    for (const card of secret(session).drawPile) expect(text).not.toContain(`"${card.id}"`);
    const tv = JSON.stringify(nineLivesOnline.publicView!(session));
    for (const hand of Object.values(secret(session).hands)) for (const card of hand) expect(tv).not.toContain(`"${card.id}"`);
    expect(nineLivesOnline.view(session, { userId: "00000000-0000-4000-8000-000000000099", isHost: false })).toBeNull();
  });

  it("binds the move to the verified player: no seat, wrong turn, a card from another hand, a bad shape", () => {
    const session = newSession();
    const turnId = pub(session).players[pub(session).currentTurnIndex]!.id;
    const other = ids.find((id) => id !== turnId)!;
    expectError(() => apply(session, "00000000-0000-4000-8000-000000000099", { type: "play-card", cardId: "card_01" }), "not_a_player");
    expectError(() => apply(session, other, { type: "play-card", cardId: secret(session).hands[other]![0]!.id }), "invalid_action");
    expectError(() => apply(session, turnId, { type: "play-card", cardId: secret(session).hands[other]![0]!.id }), "invalid_action");
    expectError(() => apply(session, turnId, { type: "play-card", cardId: "card_01", playerId: other }), "invalid_input");
    expectError(() => apply(session, turnId, { type: "pick-steal-target", targetPlayerId: other }), "invalid_action");
  });

  it("plays a card of the player whose turn it is and moves the turn on", () => {
    const session = newSession();
    const turnId = pub(session).players[pub(session).currentTurnIndex]!.id;
    const card = secret(session).hands[turnId]![0]!;
    const next = apply(session, turnId, { type: "play-card", cardId: card.id });
    expect(secret(next).hands[turnId]!.some((item) => item.id === card.id)).toBe(false);
    expect(pub(next).lastPlayedByPlayerId).toBe(turnId);
  });

  it("auto-plays for a player who is offline 45 seconds into their turn, and not before", () => {
    const session = newSession();
    const started = Date.parse(pub(session).clockStartedAt!);
    const turnId = pub(session).clockPlayerId!;
    const online = ids.filter((id) => id !== turnId);
    expect(nineLivesOnline.advance(session, started + OFFLINE_TURN_MS - 1, { onlineUserIds: online })).toBeNull();
    expect(nineLivesOnline.advance(session, started + OFFLINE_TURN_MS, { onlineUserIds: ids })).toBeNull();
    const advanced = nineLivesOnline.advance(session, started + OFFLINE_TURN_MS, { onlineUserIds: online });
    expect(advanced).not.toBeNull();
    expect((advanced!.publicState as unknown as NineLivesPublicState).lastPlayedByPlayerId).toBe(turnId);
  });

  it("advances an expired chess clock by itself", () => {
    const session = newSession();
    const deadline = Date.parse(pub(session).phaseDeadlineAt!);
    expect(nineLivesOnline.advance(session, deadline - 1)).toBeNull();
    expect(nineLivesOnline.advance(session, deadline)).not.toBeNull();
  });

  it("gives every winner one scoreboard point once the game is over", () => {
    const session = newSession();
    expect(nineLivesOnline.roundPoints!(session)).toBeNull();
    const state = restoreState(session);
    const over = { ...session, publicState: { ...state.public, phase: "GAME_OVER", winnerIds: [ids[0], ids[2]] } };
    expect(nineLivesOnline.roundPoints!(over)).toEqual({ [ids[0]!]: 1, [ids[2]!]: 1 });
  });

  it("keeps lobby colors, fixes doubles and unknown colors with the first free one", () => {
    expect(seatColors([{ userId: "x", color: "pink" }, { userId: "y", color: "pink" }, { userId: "z" }])).toEqual({ x: "pink", y: "ungu", z: "biru" });
  });
});
