import { describe, expect, it } from "vitest";
import { TAKEOVER_MS, OnlineGameError, type StoredSession } from "@/games/online-game";
import { REVERSE_HOLD_MS, type NineLivesPublicState, type NineLivesSecretState } from "@/games/nine-lives/contract";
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
    const colorOf = (id: string) => players.find((player) => player.id === id)?.color;
    expect(ids.slice(0, 3).map(colorOf)).toEqual(["biru", "ungu", "hijau"]);
    expect(pub(session).phase).toBe("PLAYING");
  });

  it("seats every new game in a random order, so the first turn is not always the lobby's first member", () => {
    const orders = new Set<string>();
    const starters = new Set<string>();
    for (let game = 0; game < 40; game += 1) {
      const state = pub(newSession());
      const players = state.players as Array<{ id: string; seatIndex: number }>;
      expect(players.map((player) => player.seatIndex)).toEqual([0, 1, 2]);
      expect([...players.map((player) => player.id)].sort()).toEqual([...ids.slice(0, 3)].sort());
      orders.add(players.map((player) => player.id).join());
      starters.add(players[state.currentTurnIndex as number]!.id);
    }
    // 40 games of 3 players: all 6 seatings and all 3 starters are practically certain (a miss is about 1 in 10^6).
    expect(orders.size).toBeGreaterThanOrEqual(4);
    expect(starters.size).toBe(3);
  });

  it("rejects settings outside the clock range", () => {
    expectError(() => nineLivesOnline.parseSettings({ playerSeconds: 10 }), "invalid_input");
    expectError(() => nineLivesOnline.parseSettings({ playerSeconds: 180, extra: true }), "invalid_input");
    expect(nineLivesOnline.parseSettings(undefined)).toEqual({ playerSeconds: 0 });
    expect(nineLivesOnline.parseSettings({ playerSeconds: 0 })).toEqual({ playerSeconds: 0 });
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

  it("auto-plays for a player unseen for 45 seconds of their own turn, and not before", () => {
    const session = newSession();
    const started = Date.parse(pub(session).clockStartedAt!);
    const turnId = pub(session).clockPlayerId!;
    const seen = (at: number) => ({ lastSeenAt: Object.fromEntries(ids.map((id) => [id, id === turnId ? at : started + OFFLINE_TURN_MS])) });
    expect(nineLivesOnline.advance(session, started + OFFLINE_TURN_MS - 1, seen(0))).toBeNull();
    const advanced = nineLivesOnline.advance(session, started + OFFLINE_TURN_MS, seen(0));
    expect((advanced!.publicState as unknown as NineLivesPublicState).lastPlayedByPlayerId).toBe(turnId);
  });

  it("counts the absence from the last heartbeat: online until 60 s in means 45 s more, not 30", () => {
    const session = newSession();
    const started = Date.parse(pub(session).clockStartedAt!);
    const turnId = pub(session).clockPlayerId!;
    const presence = { lastSeenAt: { [turnId]: started + 60_000 } };
    expect(nineLivesOnline.advance(session, started + 60_000 + 32_000, presence)).toBeNull();
    expect(nineLivesOnline.advance(session, started + 60_000 + OFFLINE_TURN_MS, presence)).not.toBeNull();
  });

  it("starts the 45 seconds only after a REVERSE hold", () => {
    const state = restoreState(newSession());
    const start = Date.parse(state.public.clockStartedAt!) + REVERSE_HOLD_MS;
    state.public.clockStartedAt = new Date(start).toISOString();
    const session: StoredSession = { publicState: state.public, secretState: state.secret, settings: state.settings };
    expect(nineLivesOnline.advance(session, start + OFFLINE_TURN_MS - 1, { lastSeenAt: {} })).toBeNull();
    expect(nineLivesOnline.advance(session, start + OFFLINE_TURN_MS, { lastSeenAt: {} })).not.toBeNull();
  });

  it("leaves the offline rule out without presence and outside a playing turn", () => {
    const session = newSession();
    const started = Date.parse(pub(session).clockStartedAt!);
    expect(nineLivesOnline.advance(session, started + OFFLINE_TURN_MS + 1)).toBeNull();
    const pausedState = restoreState(session);
    const paused = { ...session, publicState: { ...pausedState.public, phase: "BUST_ANIMATION", phaseDeadlineAt: new Date(started + 10 * 60_000).toISOString() } };
    expect(nineLivesOnline.advance(paused, started + OFFLINE_TURN_MS + 1, { lastSeenAt: {} })).toBeNull();
  });

  it("lets the Curi 9 owner rob a listed target, and nobody act once the game is over", () => {
    const state = restoreState(newSession());
    const [owner, victim, bust] = ids as [string, string, string];
    state.public = { ...state.public, phase: "SUPER_STEAL_SELECT", activeSuperStealByPlayerId: owner, stealTargetIds: [victim], bustPlayerId: bust, phaseDeadlineAt: new Date(Date.now() + 10_000).toISOString(), clockPlayerId: null, clockStartedAt: null,
      lastBust: { bustPlayerId: bust, bustTotal: 11, receiverPlayerId: owner, victimPlayerId: null, stolenScoreCards: 0, sweptDiscardCards: 0, superSteal: true } };
    const session: StoredSession = { publicState: state.public, secretState: state.secret, settings: state.settings };
    expectError(() => apply(session, victim, { type: "pick-steal-target", targetPlayerId: owner }), "invalid_action");
    expectError(() => apply(session, owner, { type: "pick-steal-target", targetPlayerId: bust }), "invalid_action");
    expectError(() => apply(session, owner, { type: "pick-steal-target", targetPlayerId: victim }, Date.now() + 11_000), "invalid_action");
    const before = secret(session).scorePiles[victim]!.length;
    const robbed = apply(session, owner, { type: "pick-steal-target", targetPlayerId: victim });
    expect(secret(robbed).scorePiles[victim]!.length).toBe(Math.max(0, before - 9));
    expect(pub(robbed).lastBust?.victimPlayerId).toBe(victim);
    const over = { ...session, publicState: { ...state.public, phase: "GAME_OVER" } };
    expectError(() => apply(over, owner, { type: "pick-steal-target", targetPlayerId: victim }), "invalid_action");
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

  it("lets only the host restart a running game", () => {
    const session = newSession();
    expectError(() => apply(session, ids[1]!, { type: "restart-game" }), "host_required");
    const restarted = apply(session, ids[0]!, { type: "restart-game" });
    expect(pub(restarted).phase).toBe("GAME_OVER");
    expect(pub(restarted).endReason).toBe("host-restart");
    expect(nineLivesOnline.roundPoints?.({ ...restarted, publicState: restarted.publicState, secretState: restarted.secretState, settings: session.settings })).toEqual({});
  });
});

describe("Nine Lives takeover of an absent player", () => {
  it("plays their card at bot pace and leaves the seat theirs", () => {
    const session = newSession();
    const turnId = pub(session).clockPlayerId!;
    const now = Date.parse(pub(session).clockStartedAt!) + 2_000;
    const advanced = nineLivesOnline.advance(session, now, { lastSeenAt: { [turnId]: now - TAKEOVER_MS } })!;
    const next = advanced.publicState as unknown as NineLivesPublicState;
    expect(next.lastPlayedByPlayerId).toBe(turnId);
    expect(next.players.every((player) => !player.bot)).toBe(true);
    expect(nineLivesOnline.advance(session, now, { lastSeenAt: { [turnId]: now - 1_000 } })).toBeNull();
  });
});
