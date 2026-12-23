import { describe, expect, it } from "vitest";
import { OnlineGameError, type StoredSession } from "@/games/online-game";
import type { Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { flip7VengeanceOnline, type Flip7View } from "@/games/flip-7-vengeance/server/online";

const ids = [1, 2, 3].map((index) => `00000000-0000-4000-8000-00000000000${index}`);
const members = ids.map((userId, index) => ({ userId, displayName: ["Ayu", "Budi", "Citra"][index]! }));

function newSession(settingsInput?: unknown): StoredSession {
  const settings = flip7VengeanceOnline.parseSettings(settingsInput);
  const round = flip7VengeanceOnline.createRound(members, settings);
  return { publicState: round.publicState, secretState: round.secretState, settings };
}
const restore = (session: StoredSession) => session.secretState as Flip7EngineState;
const pub = (session: StoredSession) => restore(session).public;
const ctx = (userId: string, now = Date.now()) => ({ userId, isHost: userId === ids[0], now, onlineUserIds: ids });
const apply = (session: StoredSession, userId: string, intent: unknown, now?: number): StoredSession => {
  const next = flip7VengeanceOnline.applyIntent(session, intent, ctx(userId, now));
  return { ...session, publicState: next.publicState, secretState: next.secretState ?? session.secretState };
};
function expectError(run: () => unknown, code: string) {
  try { run(); } catch (cause) { expect(cause).toBeInstanceOf(OnlineGameError); expect((cause as OnlineGameError).code).toBe(code); return; }
  throw new Error(`expected ${code}`);
}

describe("Flip 7: Vengeance online adapter", () => {
  it("deals a round with the default settings when the client sends none", () => {
    const session = newSession();
    expect(pub(session).targetScore).toBe(200);
    expect(pub(session).brutalMode).toBe(false);
    // Round 1 seats everyone in a random order (randomSeatOrder), so compare the seated set, not the order.
    expect(pub(session).players.map((player) => player.id).slice().sort()).toEqual([...ids].sort());
  });

  it("seats every new round in a random order, not the lobby's member order", () => {
    const orders = new Set<string>();
    for (let round = 0; round < 40; round += 1) {
      orders.add(pub(newSession()).players.map((player) => player.id).join(","));
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("rejects settings outside the allowed target scores", () => {
    expectError(() => flip7VengeanceOnline.parseSettings({ targetScore: 199, brutalMode: false }), "invalid_settings");
    expectError(() => flip7VengeanceOnline.parseSettings({ targetScore: 200 }), "invalid_settings");
  });

  it("rejects an intent from a player who is not seated, and an unknown intent shape", () => {
    const session = newSession();
    expectError(() => apply(session, "00000000-0000-4000-8000-000000000099", { type: "hit" }), "invalid_action");
    expectError(() => apply(session, ids[0]!, { type: "not-a-real-intent" }), "invalid_intent");
  });

  it("only lets the current player hit or stay", () => {
    const session = newSession();
    const current = pub(session).players[pub(session).currentPlayerIndex]!.id;
    const other = ids.find((id) => id !== current)!;
    expectError(() => apply(session, other, { type: "hit" }), "invalid_action");
    const state = restore(session);
    const forced: Flip7EngineState = { ...state, drawPile: [{ kind: "NUMBER", id: "n5", value: 5, special: null }, ...state.drawPile] };
    const forcedSession: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
    const next = apply(forcedSession, current, { type: "hit" });
    expect(pub(next).players.find((player) => player.id === current)!.numberCards.map((card) => card.id)).toEqual(["n5"]);
  });

  it("only lets the pending action's actor answer a target pick", () => {
    const session = newSession();
    // Force a pending Negative Modifier so there is something to target.
    const state = restore(session);
    const forced: Flip7EngineState = {
      ...state,
      public: {
        ...state.public,
        phase: "PENDING_TARGET_PLAYER",
        pendingAction: { type: "MODIFIER", actorId: ids[0]!, card: { kind: "MODIFIER", id: "mod_1", effect: "-2" }, step: "PLAYER" },
      },
    };
    const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
    expectError(() => apply(pending, ids[1]!, { type: "pick-target-player", targetPlayerId: ids[2]! }), "invalid_action");
    const resolved = apply(pending, ids[0]!, { type: "pick-target-player", targetPlayerId: ids[2]! });
    expect(pub(resolved).players.find((player) => player.id === ids[2])!.modifiers).toHaveLength(1);
    expect(pub(resolved).phase).toBe("DRAWING");
  });

  it("records a structured lastAction once a hit resolves to a number card", () => {
    const session = newSession();
    const state = restore(session);
    const current = state.public.players[state.public.currentPlayerIndex]!.id;
    // Force a known NUMBER card so the draw resolves immediately instead of opening a pending target pick.
    const forced: Flip7EngineState = { ...state, drawPile: [{ kind: "NUMBER", id: "n5", value: 5, special: null }, ...state.drawPile] };
    const forcedSession: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
    const next = apply(forcedSession, current, { type: "hit" });
    expect(pub(next).lastAction).toEqual({ seq: 1, kind: "HIT", byPlayerId: current, targetPlayerId: null, secondTargetPlayerId: null, card: { kind: "NUMBER", id: "n5", value: 5, special: null } });
  });

  it("lets only the host restart the game, ending it with no winner and no round points", () => {
    const session = newSession();
    expectError(() => apply(session, ids[1]!, { type: "restart-game" }), "host_required");
    const restarted = apply(session, ids[0]!, { type: "restart-game" });
    expect(pub(restarted).phase).toBe("GAME_OVER");
    expect(pub(restarted).winnerId).toBeNull();
    expect(flip7VengeanceOnline.roundPoints!(restarted)).toBeNull();
  });

  it("gives only the winner one scoreboard point once the game is over", () => {
    const session = newSession();
    expect(flip7VengeanceOnline.roundPoints!(session)).toBeNull();
    const state = restore(session);
    const over: Flip7EngineState = { ...state, public: { ...state.public, phase: "GAME_OVER", winnerId: ids[1]! } };
    const finished: StoredSession = { publicState: over.public, secretState: over, settings: session.settings };
    expect(flip7VengeanceOnline.roundPoints!(finished)).toEqual({ [ids[1]!]: 1 });
  });

  it("only lets the pending action's actor answer a target card pick (DISCARD)", () => {
    const session = newSession();
    const state = restore(session);
    const players = state.public.players.map((player) =>
      player.id === ids[1] ? { ...player, numberCards: [{ kind: "NUMBER" as const, id: "n9", value: 9, special: null }, ...player.numberCards] } : player,
    );
    const forced: Flip7EngineState = {
      ...state,
      public: {
        ...state.public,
        players,
        phase: "PENDING_TARGET_CARD",
        pendingAction: { type: "DISCARD", actorId: ids[0]!, card: { kind: "ACTION", id: "act_1", action: "DISCARD" }, step: "CARD", firstPlayerId: ids[1]! },
      },
    };
    const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
    expectError(() => apply(pending, ids[1]!, { type: "pick-target-card", targetPlayerId: ids[1]!, cardId: "n9" }), "invalid_action");
    const resolved = apply(pending, ids[0]!, { type: "pick-target-card", targetPlayerId: ids[1]!, cardId: "n9" });
    expect(pub(resolved).players.find((player) => player.id === ids[1])!.numberCards.map((card) => card.id)).not.toContain("n9");
    expect(pub(resolved).phase).not.toBe("PENDING_TARGET_CARD");
  });

  it("resolves the Brutal Mode Flip 7 bonus against a chosen opponent", () => {
    const session = newSession({ targetScore: 200, brutalMode: true });
    const state = restore(session);
    const forced: Flip7EngineState = {
      ...state,
      public: {
        ...state.public,
        brutalMode: true,
        phase: "PENDING_BRUTAL_FLIP7_CHOICE",
        pendingBrutalFlip7: { playerId: ids[0]! },
      },
    };
    const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
    expectError(() => apply(pending, ids[1]!, { type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: ids[2]! }), "invalid_action");
    const resolved = apply(pending, ids[0]!, { type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: ids[1]! });
    expect(pub(resolved).pendingBrutalFlip7).toBeNull();
    expect(["ROUND_OVER", "GAME_OVER"]).toContain(pub(resolved).phase);
    const actor = pub(resolved).players.find((player) => player.id === ids[0])!;
    const opponent = pub(resolved).players.find((player) => player.id === ids[1])!;
    expect(actor.totalScore).toBeLessThan(0);
    expect(opponent.totalScore).toBeLessThan(0);
  });

  it("shows the viewer which seat is theirs, and no seat for a spectator", () => {
    const session = newSession();
    const view = flip7VengeanceOnline.view(session, { userId: ids[0]!, isHost: true }) as Flip7View;
    expect(view.meId).toBe(ids[0]);
    expect(view.isHost).toBe(true);
    const spectator = flip7VengeanceOnline.view(session, { userId: "00000000-0000-4000-8000-000000000099", isHost: false }) as Flip7View;
    expect(spectator.meId).toBeNull();
  });
});
