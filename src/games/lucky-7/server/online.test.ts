import { playBotTurn } from "@/games/lucky-7/bot";
import type { Lucky7PublicState, ModifierCard } from "@/games/lucky-7/contract";
import { actorOf, botTurnAt } from "@/games/lucky-7/motion";
import { describe, expect, it } from "vitest";
import { OnlineGameError, TAKEOVER_MS, type StoredSession } from "@/games/online-game";
import type { Lucky7EngineState } from "@/games/lucky-7/engine/engine";
import { AUTO_HIT_MS, LEAD_MS } from "@/games/lucky-7/motion";
import { OFFLINE_TURN_MS, lucky7Online, type Lucky7View } from "@/games/lucky-7/server/online";

const ids = [1, 2, 3].map((index) => `00000000-0000-4000-8000-00000000000${index}`);
const members = ids.map((userId, index) => ({ userId, displayName: ["Ayu", "Budi", "Citra"][index]! }));

function newSession(settingsInput?: unknown): StoredSession {
  const settings = lucky7Online.parseSettings(settingsInput);
  const round = lucky7Online.createRound(members, settings);
  return { publicState: round.publicState, secretState: round.secretState, settings };
}
const restore = (session: StoredSession) => session.secretState as Lucky7EngineState;
const pub = (session: StoredSession) => restore(session).public;
/** Every player holding one number card: STAY is allowed and no turn HITs by itself. */
function withHands(session: StoredSession): StoredSession {
  const state = restore(session);
  const hands = state.public.players.map((player, index) => ({ ...player, numberCards: [{ kind: "NUMBER" as const, id: `hand-${index}`, value: index + 1, special: null }] }));
  const next: Lucky7EngineState = { ...state, public: { ...state.public, players: hands } };
  return { ...session, publicState: next.public, secretState: next };
}
const ctx = (userId: string, now = Date.now()) => ({ userId, isHost: userId === ids[0], now, onlineUserIds: ids });
const apply = (session: StoredSession, userId: string, intent: unknown, now?: number): StoredSession => {
  const next = lucky7Online.applyIntent(session, intent, ctx(userId, now));
  return { ...session, publicState: next.publicState, secretState: next.secretState ?? session.secretState };
};
function expectError(run: () => unknown, code: string) {
  try { run(); } catch (cause) { expect(cause).toBeInstanceOf(OnlineGameError); expect((cause as OnlineGameError).code).toBe(code); return; }
  throw new Error(`expected ${code}`);
}

describe("Lucky 7 online adapter", () => {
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
    expectError(() => lucky7Online.parseSettings({ targetScore: 199, brutalMode: false }), "invalid_settings");
    expectError(() => lucky7Online.parseSettings({ targetScore: 200 }), "invalid_settings");
    expectError(() => lucky7Online.parseSettings({ targetScore: 200, brutalMode: false, mode: "klasik" }), "invalid_settings");
    // A save without a mode (the lobby editor, or a room made before modes) is a Vengeance room.
    expect(lucky7Online.parseSettings({ targetScore: 200, brutalMode: true })).toEqual({ targetScore: 200, brutalMode: true, mode: "vengeance" });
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
    const forced: Lucky7EngineState = { ...state, drawPile: [{ kind: "NUMBER", id: "n5", value: 5, special: null }, ...state.drawPile] };
    const forcedSession: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
    const next = apply(forcedSession, current, { type: "hit" });
    expect(pub(next).players.find((player) => player.id === current)!.numberCards.map((card) => card.id)).toEqual(["n5"]);
  });

  it("only lets the pending action's actor answer a target pick", () => {
    const session = newSession();
    // Force a pending Negative Modifier so there is something to target.
    const state = restore(session);
    const forced: Lucky7EngineState = {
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
    const forced: Lucky7EngineState = { ...state, drawPile: [{ kind: "NUMBER", id: "n5", value: 5, special: null }, ...state.drawPile] };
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
    expect(lucky7Online.roundPoints!(restarted)).toBeNull();
  });

  it("gives only the winner one scoreboard point once the game is over", () => {
    const session = newSession();
    expect(lucky7Online.roundPoints!(session)).toBeNull();
    const state = restore(session);
    const over: Lucky7EngineState = { ...state, public: { ...state.public, phase: "GAME_OVER", winnerId: ids[1]! } };
    const finished: StoredSession = { publicState: over.public, secretState: over, settings: session.settings };
    expect(lucky7Online.roundPoints!(finished)).toEqual({ [ids[1]!]: 1 });
  });

  it("only lets the pending action's actor answer a target card pick (DISCARD)", () => {
    const session = newSession();
    const state = restore(session);
    const players = state.public.players.map((player) =>
      player.id === ids[1] ? { ...player, numberCards: [{ kind: "NUMBER" as const, id: "n9", value: 9, special: null }, ...player.numberCards] } : player,
    );
    const forced: Lucky7EngineState = {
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

  it("resolves the Brutal Mode Lucky 7 bonus against a chosen opponent", () => {
    const session = newSession({ targetScore: 200, brutalMode: true });
    const state = restore(session);
    const forced: Lucky7EngineState = {
      ...state,
      public: {
        ...state.public,
        brutalMode: true,
        phase: "PENDING_BRUTAL_LUCKY7_CHOICE",
        pendingBrutalLucky7: { playerId: ids[0]! },
      },
    };
    const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
    expectError(() => apply(pending, ids[1]!, { type: "choose-lucky7-bonus", mode: "opponent", targetPlayerId: ids[2]! }), "invalid_action");
    const resolved = apply(pending, ids[0]!, { type: "choose-lucky7-bonus", mode: "opponent", targetPlayerId: ids[1]! });
    expect(pub(resolved).pendingBrutalLucky7).toBeNull();
    expect(["ROUND_OVER", "GAME_OVER"]).toContain(pub(resolved).phase);
    const actor = pub(resolved).players.find((player) => player.id === ids[0])!;
    const opponent = pub(resolved).players.find((player) => player.id === ids[1])!;
    expect(actor.totalScore).toBeLessThan(0);
    expect(opponent.totalScore).toBeLessThan(0);
  });

  it("shows the viewer which seat is theirs, and no seat for a spectator", () => {
    const session = newSession();
    const view = lucky7Online.view(session, { userId: ids[0]!, isHost: true }) as Lucky7View;
    expect(view.meId).toBe(ids[0]);
    expect(view.isHost).toBe(true);
    const spectator = lucky7Online.view(session, { userId: "00000000-0000-4000-8000-000000000099", isHost: false }) as Lucky7View;
    expect(spectator.meId).toBeNull();
  });

  describe("shared start time and automatic HIT", () => {
    const advanceTo = (session: StoredSession, now: number) => {
      const next = lucky7Online.advance!(session, now);
      return next ? { ...session, publicState: next.publicState, secretState: next.secretState ?? session.secretState } : null;
    };
    const currentOf = (session: StoredSession) => pub(session).players[pub(session).currentPlayerIndex]!.id;
    const nextCard = (session: StoredSession, value: number): StoredSession => {
      const state = restore(session);
      const forced: Lucky7EngineState = { ...state, drawPile: [{ kind: "NUMBER", id: `forced-${value}`, value, special: null }, ...state.drawPile] };
      return { ...session, publicState: forced.public, secretState: forced };
    };

    it("stamps each new event a moment ahead of the server's clock, and leaves older ones alone", () => {
      let session = nextCard(newSession(), 5);
      session = apply(session, currentOf(session), { type: "hit" }, 50_000);
      expect(pub(session).events!.map((event) => event.startAt)).toEqual([50_000 + LEAD_MS]);
      session = nextCard(session, 6);
      session = apply(session, currentOf(session), { type: "hit" }, 60_000);
      expect(pub(session).events!.map((event) => event.startAt)).toEqual([50_000 + LEAD_MS, 60_000 + LEAD_MS]);
    });

    it("HITs for a player with no number card after the delay, without any presence data", () => {
      const session = nextCard(newSession(), 5);
      const current = currentOf(session);
      const due = pub(session).actorSince! + AUTO_HIT_MS;
      expectError(() => apply(session, current, { type: "stay" }), "invalid_action");
      expect(advanceTo(session, due - 1)).toBeNull();
      const drawn = advanceTo(session, due)!;
      expect(pub(drawn).players.find((player) => player.id === current)!.numberCards.map((card) => card.id)).toEqual(["forced-5"]);
      expect(pub(drawn).events!.at(-1)!.startAt).toBe(due + LEAD_MS);
    });

    it("HITs for a Zero holder on every turn of theirs, after the same delay", () => {
      const start = withHands(newSession());
      const current = currentOf(start);
      const state = restore(start);
      const players = state.public.players.map((player) => (player.id === current ? { ...player, numberCards: [...player.numberCards, { kind: "NUMBER" as const, id: "zero", value: 0, special: "ZERO" as const }] } : player));
      const held: Lucky7EngineState = { ...state, public: { ...state.public, players } };
      let session = nextCard({ ...start, publicState: held.public, secretState: held }, 9);
      const due = pub(session).actorSince! + AUTO_HIT_MS;
      expectError(() => apply(session, current, { type: "stay" }), "invalid_action");
      expect(advanceTo(session, due - 1)).toBeNull();
      session = advanceTo(session, due)!;
      const row = () => pub(session).players.find((player) => player.id === current)!;
      expect(row().numberCards.map((card) => card.id)).toContain("forced-9");
      // The others STAY, the turn returns, and the server HITs again.
      for (let other = 0; other < 2; other += 1) session = apply(session, currentOf(session), { type: "stay" }, due + 10_000 * (other + 1));
      expect(currentOf(session)).toBe(current);
      session = nextCard(session, 11);
      session = advanceTo(session, due + 60_000)!;
      expect(row().numberCards.map((card) => card.id)).toContain("forced-11");
    });

    it("never HITs for a player who holds a number card", () => {
      const session = withHands(newSession());
      expect(advanceTo(session, pub(session).actorSince! + AUTO_HIT_MS * 10)).toBeNull();
    });

    it("keeps the draw pile out of both views", () => {
      let session = nextCard(newSession(), 5);
      session = apply(session, currentOf(session), { type: "hit" });
      const views = JSON.stringify([lucky7Online.view(session, { userId: ids[0]!, isHost: true }), lucky7Online.publicView!(session)]);
      const hidden = restore(session).drawPile.map((card) => `"id":"${card.id}"`);
      expect(hidden.length).toBeGreaterThan(50);
      expect(hidden.filter((id) => views.includes(id))).toEqual([]);
    });
  });

  describe("presence (usesPresence, offline-turn auto-resolve)", () => {
    const presenceAt = (userId: string, lastSeenAt: number) => ({ lastSeenAt: Object.fromEntries(ids.map((id) => [id, id === userId ? lastSeenAt : Date.now()])) });

    it("stamps actorSince for round 1's first player on createRound", () => {
      const before = Date.now();
      const session = newSession();
      expect(pub(session).actorSince).toBeGreaterThanOrEqual(before);
    });

    it("restamps actorSince once responsibility moves to a different player", () => {
      const session = withHands(newSession());
      const current = pub(session).players[pub(session).currentPlayerIndex]!.id;
      const started = pub(session).actorSince!;
      const next = apply(session, current, { type: "stay" }, started + 5_000);
      expect(pub(next).currentPlayerIndex).not.toBe(pub(session).currentPlayerIndex);
      expect(pub(next).actorSince).toBe(started + 5_000);
    });

    it("does NOT restamp actorSince while the same player stays responsible across a multi-step pending action (Swap)", () => {
      const session = newSession();
      const state = restore(session);
      const [p1, p2, p3] = state.public.players.map((player) => player.id) as [string, string, string];
      const forced: Lucky7EngineState = {
        ...state,
        public: {
          ...state.public,
          players: state.public.players.map((player) =>
            player.id === p2 ? { ...player, numberCards: [{ kind: "NUMBER" as const, id: "n7", value: 7, special: null }] }
            : player.id === p3 ? { ...player, numberCards: [{ kind: "NUMBER" as const, id: "n4", value: 4, special: null }] }
            : player,
          ),
          phase: "PENDING_TARGET_PLAYER",
          currentPlayerIndex: 0, // p1 is mid-turn: resolving the Swap must return DRAWING to p1, not whoever round 1 happened to seat first.
          pendingAction: { type: "SWAP", actorId: p1, card: { kind: "ACTION", id: "act_swap", action: "SWAP" }, step: "PLAYER" },
          actorSince: 1_000,
        },
      };
      const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
      // Step PLAYER -> CARD: p1 (the Swap actor) stays responsible throughout, so the clock must not reset here.
      const afterFirstPlayer = apply(pending, p1, { type: "pick-target-player", targetPlayerId: p2 }, 50_000);
      expect(pub(afterFirstPlayer).phase).toBe("PENDING_TARGET_CARD");
      expect(pub(afterFirstPlayer).actorSince).toBe(1_000);
      // Step CARD -> SECOND_PLAYER: still p1 deciding, still no reset.
      const afterFirstCard = apply(afterFirstPlayer, p1, { type: "pick-target-card", targetPlayerId: p2, cardId: "n7" }, 60_000);
      expect(pub(afterFirstCard).phase).toBe("PENDING_TARGET_PLAYER");
      expect(pub(afterFirstCard).pendingAction!.step).toBe("SECOND_PLAYER");
      expect(pub(afterFirstCard).actorSince).toBe(1_000);
      // Step SECOND_PLAYER -> SECOND_CARD: still p1 deciding, still no reset.
      const afterSecondPlayer = apply(afterFirstCard, p1, { type: "pick-target-player", targetPlayerId: p3 }, 70_000);
      expect(pub(afterSecondPlayer).phase).toBe("PENDING_TARGET_CARD");
      expect(pub(afterSecondPlayer).pendingAction!.step).toBe("SECOND_CARD");
      expect(pub(afterSecondPlayer).actorSince).toBe(1_000);
      // The Swap fully resolves and p1's turn ends, moving DRAWING to p2: responsibility now genuinely changes for
      // the first time in this whole chain, so this is the one step where the clock is expected to reset.
      const resolved = apply(afterSecondPlayer, p1, { type: "pick-target-card", targetPlayerId: p3, cardId: "n4" }, 80_000);
      expect(pub(resolved).phase).toBe("DRAWING");
      expect(pub(resolved).players[pub(resolved).currentPlayerIndex]!.id).toBe(p2);
      expect(pub(resolved).actorSince).toBe(80_000);
    });

    it("advance() does nothing without presence, or when the actor was seen recently", () => {
      const session = withHands(newSession());
      const now = pub(session).actorSince! + OFFLINE_TURN_MS + 1;
      expect(lucky7Online.advance!(session, now)).toBeNull();
      const current = pub(session).players[pub(session).currentPlayerIndex]!.id;
      expect(lucky7Online.advance!(session, now, presenceAt(current, now - 1_000))).toBeNull();
    });

    it("auto-stays an offline player's own turn instead of stalling the room", () => {
      const session = withHands(newSession());
      const current = pub(session).players[pub(session).currentPlayerIndex]!.id;
      const started = pub(session).actorSince!;
      const now = started + OFFLINE_TURN_MS;
      // 0 is "never seen": no bot stands in, the plain offline rule still moves the turn on.
      const advanced = lucky7Online.advance!(session, now, presenceAt(current, 0));
      expect(advanced).not.toBeNull();
      const next = { ...session, publicState: advanced!.publicState, secretState: advanced!.secretState ?? session.secretState };
      expect(pub(next).players.find((player) => player.id === current)!.status).toBe("STAY");
    });

    it("auto-HITs instead of auto-STAYing an offline player holding The Zero, instead of advance() crashing the whole room's view", () => {
      const session = newSession();
      const state = restore(session);
      const current = state.public.players[state.public.currentPlayerIndex]!.id;
      // The Zero locks STAY (canStay), so a naive auto-stay would throw Lucky7RuleError inside advance() and that
      // error reaching the view route would 503 every poller in the room, not just the offline player.
      const players = state.public.players.map((player) => (player.id === current ? { ...player, numberCards: [{ kind: "NUMBER" as const, id: "zero", value: 0, special: "ZERO" as const }] } : player));
      const forced: Lucky7EngineState = { ...state, drawPile: [{ kind: "NUMBER", id: "n5", value: 5, special: null }, ...state.drawPile], public: { ...state.public, players, actorSince: 0 } };
      const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
      expect(() => lucky7Online.advance!(pending, OFFLINE_TURN_MS, presenceAt(current, 0))).not.toThrow();
      const advanced = lucky7Online.advance!(pending, OFFLINE_TURN_MS, presenceAt(current, 0));
      expect(advanced).not.toBeNull();
      const next: StoredSession = { ...pending, publicState: advanced!.publicState, secretState: advanced!.secretState ?? pending.secretState };
      const row = pub(next).players.find((player) => player.id === current)!;
      expect(row.status).toBe("ACTIVE"); // HIT, not STAY: The Zero is still locked.
      expect(row.numberCards).toHaveLength(2); // drew the forced n5 on top of the Zero already in hand.
    });

    it("auto-picks the first valid target for an offline actor's pending target-player choice", () => {
      const session = newSession();
      const state = restore(session);
      const forced: Lucky7EngineState = {
        ...state,
        public: { ...state.public, phase: "PENDING_TARGET_PLAYER", pendingAction: { type: "MODIFIER", actorId: ids[0]!, card: { kind: "MODIFIER", id: "mod_1", effect: "-2" }, step: "PLAYER" }, actorSince: 0 },
      };
      const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
      const now = OFFLINE_TURN_MS;
      const advanced = lucky7Online.advance!(pending, now, presenceAt(ids[0]!, 0));
      expect(advanced).not.toBeNull();
      const next: StoredSession = { ...pending, publicState: advanced!.publicState, secretState: advanced!.secretState ?? pending.secretState };
      expect(pub(next).phase).not.toBe("PENDING_TARGET_PLAYER");
      expect(pub(next).players.some((player) => player.modifiers.length === 1)).toBe(true);
    });

    it("auto-picks the first card for an offline actor's pending target-card choice", () => {
      const session = newSession();
      const state = restore(session);
      const players = state.public.players.map((player) => (player.id === ids[1] ? { ...player, numberCards: [{ kind: "NUMBER" as const, id: "n9", value: 9, special: null }, ...player.numberCards] } : player));
      const forced: Lucky7EngineState = {
        ...state,
        public: { ...state.public, players, phase: "PENDING_TARGET_CARD", pendingAction: { type: "DISCARD", actorId: ids[0]!, card: { kind: "ACTION", id: "act_1", action: "DISCARD" }, step: "CARD", firstPlayerId: ids[1]! }, actorSince: 0 },
      };
      const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
      const advanced = lucky7Online.advance!(pending, OFFLINE_TURN_MS, presenceAt(ids[0]!, 0));
      expect(advanced).not.toBeNull();
      const next: StoredSession = { ...pending, publicState: advanced!.publicState, secretState: advanced!.secretState ?? pending.secretState };
      expect(pub(next).players.find((player) => player.id === ids[1])!.numberCards.map((card) => card.id)).not.toContain("n9");
    });

    it("auto-picks the self bonus for an offline actor's Lucky 7 bonus choice", () => {
      const session = newSession({ targetScore: 200, brutalMode: true });
      const state = restore(session);
      // The self bonus only pays out when the pending player actually holds a real Lucky 7 (seven distinct values).
      const lucky7Hand = [1, 2, 3, 4, 5, 6, 7].map((value) => ({ kind: "NUMBER" as const, id: `n${value}`, value, special: null }));
      const players = state.public.players.map((player) => (player.id === ids[0] ? { ...player, numberCards: lucky7Hand } : player));
      const forced: Lucky7EngineState = {
        ...state,
        public: { ...state.public, players, brutalMode: true, phase: "PENDING_BRUTAL_LUCKY7_CHOICE", pendingBrutalLucky7: { playerId: ids[0]! }, actorSince: 0 },
      };
      const pending: StoredSession = { publicState: forced.public, secretState: forced, settings: session.settings };
      const advanced = lucky7Online.advance!(pending, OFFLINE_TURN_MS, presenceAt(ids[0]!, 0));
      expect(advanced).not.toBeNull();
      const next: StoredSession = { ...pending, publicState: advanced!.publicState, secretState: advanced!.secretState ?? pending.secretState };
      expect(pub(next).pendingBrutalLucky7).toBeNull();
      // 28 from the seven distinct values 1-7, +15 for Lucky 7 itself = 43; "self" mode (not "opponent")
      // leaves no secondTargetPlayerId, distinguishing it from the -15-to-an-opponent path at the same total score.
      expect(pub(next).players.find((player) => player.id === ids[0])!.totalScore).toBe(43);
      expect(pub(next).lastAction).toMatchObject({ kind: "LUCKY7_BONUS", byPlayerId: ids[0], targetPlayerId: null });
    });

    it("never auto-resolves once the round or game is over, even with a stale actorSince and nobody seen", () => {
      const session = newSession();
      const state = restore(session);
      const over: Lucky7EngineState = { ...state, public: { ...state.public, phase: "GAME_OVER", winnerId: ids[1]!, actorSince: 0 } };
      const finished: StoredSession = { publicState: over.public, secretState: over, settings: session.settings };
      expect(lucky7Online.advance!(finished, Date.now() + OFFLINE_TURN_MS * 10, { lastSeenAt: {} })).toBeNull();

      const roundOver: Lucky7EngineState = { ...state, public: { ...state.public, phase: "ROUND_OVER", actorSince: 0 } };
      const roundOverSession: StoredSession = { publicState: roundOver.public, secretState: roundOver, settings: session.settings };
      expect(lucky7Online.advance!(roundOverSession, Date.now() + OFFLINE_TURN_MS * 10, { lastSeenAt: {} })).toBeNull();
    });

    it("clears actorSince through stampActor at ROUND_OVER, then restamps it once the next round's first player is on the clock", () => {
      const session = newSession();
      const state = restore(session);
      const roundOver: Lucky7EngineState = { ...state, public: { ...state.public, phase: "ROUND_OVER", pendingAction: null, pendingBrutalLucky7: null, actorSince: 999 } };
      const roundOverSession: StoredSession = { publicState: roundOver.public, secretState: roundOver, settings: session.settings };
      const next = apply(roundOverSession, ids[0]!, { type: "next-round" }, 123_456);
      expect(pub(next).phase).toBe("DRAWING");
      expect(pub(next).actorSince).toBe(123_456);
    });
  });
});

describe("bots in an Online Room", () => {
  const members = [{ userId: "human", displayName: "Ana" }, { userId: "robot", displayName: "Bot Ara", isBot: true }];

  it("flags the bot's seat and plays its turns from advance, leaving people's turns alone", () => {
    const round = lucky7Online.createRound(members, lucky7Online.defaultSettings!());
    // Distinct number cards only: no action and no bust, so the round cannot end before the bot has had a turn.
    const drawPile = Array.from({ length: 12 }, (_, index) => ({ kind: "NUMBER" as const, id: `n${index + 1}`, value: index + 1, special: null }));
    let session = { publicState: round.publicState, secretState: { ...(round.secretState as Lucky7EngineState), drawPile } as unknown, settings: {} };
    const pub = () => (session.secretState as { public: Lucky7PublicState }).public;
    expect(pub().players.filter((player) => player.bot).map((player) => player.id)).toEqual(["robot"]);

    const later = Date.now() + 60_000;
    let botMoves = 0;
    for (let step = 0; step < 40 && botMoves === 0; step += 1) {
      const next = lucky7Online.advance(session, later + step * 10_000);
      if (next) { if (actorOf(pub())?.id === "robot") botMoves += 1; session = { ...session, publicState: next.publicState, secretState: next.secretState }; continue; }
      // Nothing for the server to do: it is a person's decision. The bot brain makes it on a copy that flags the
      // person, so every kind of decision (a target or card pick too) is answered with a legal move.
      const current = session.secretState as Lucky7EngineState;
      expect(actorOf(pub())?.id).toBe("human");
      const asBot = { ...current, public: { ...current.public, players: current.public.players.map((player) => ({ ...player, bot: true as const })) } };
      const moved = playBotTurn(asBot)!;
      const restored = { ...moved, public: { ...moved.public, actorSince: later + step * 10_000, players: moved.public.players.map((player) => ({ ...player, bot: player.id === "robot" ? (true as const) : undefined })) } };
      session = { ...session, publicState: restored.public as never, secretState: restored };
    }
    expect(botMoves).toBeGreaterThan(0);
  });

  it("never treats a bot as offline: stale presence does not play it early", () => {
    const bots = members.map((member) => ({ ...member, isBot: true }));
    const round = lucky7Online.createRound(bots, lucky7Online.defaultSettings!());
    const session = { publicState: round.publicState, secretState: round.secretState, settings: {} };
    const due = botTurnAt((session.secretState as { public: Lucky7PublicState }).public)!;
    const presence = { lastSeenAt: { human: 0, robot: 0 } };
    expect(lucky7Online.advance(session, due - 1, presence)).toBeNull();
    expect(lucky7Online.advance(session, due, presence)).not.toBeNull();
  });
});

describe("Lucky 7 pick-targets (the whole choice at once)", () => {
  const [a, b, c] = ids as [string, string, string];
  const number = (value: number, id: string) => ({ kind: "NUMBER" as const, id, value, special: null });

  /** Ayu has just drawn `action`; hands are a: 5, b: 7, c: 4, unless given. */
  function drawn(action: "STEAL" | "SWAP" | "FLIP_FOUR", hands: Record<string, number[]> = { [a]: [5], [b]: [7], [c]: [4] }, modifiers: Record<string, ModifierCard[]> = {}) {
    const session = newSession();
    const state = restore(session);
    const players = state.public.players.map((player) => ({ ...player, numberCards: (hands[player.id] ?? []).map((value) => number(value, `n${value}`)), modifiers: modifiers[player.id] ?? [] }));
    const forced: Lucky7EngineState = {
      ...state,
      drawPile: [{ kind: "ACTION", id: "act", action }, ...state.drawPile],
      public: { ...state.public, players, currentPlayerIndex: players.findIndex((player) => player.id === a) },
    };
    return apply({ ...session, publicState: forced.public, secretState: forced }, a, { type: "hit" });
  }
  const hand = (session: StoredSession, id: string) => pub(session).players.find((player) => player.id === id)!.numberCards.map((card) => card.id);
  const swap = { type: "pick-targets", picks: [{ targetPlayerId: b, cardId: "n7" }, { targetPlayerId: c, cardId: "n4" }] };

  it("applies a whole Swap in one operation, as one log entry", () => {
    const pending = drawn("SWAP");
    const resolved = apply(pending, a, swap);
    expect(pub(resolved).pendingAction).toBeNull();
    expect(hand(resolved, b)).toEqual(["n4"]);
    expect(hand(resolved, c)).toEqual(["n7"]);
    const events = pub(resolved).events!;
    expect(events.map((event) => event.seq)).toEqual([...pub(pending).events!.map((event) => event.seq), pub(pending).events!.at(-1)!.seq + 1]);
    expect(events.at(-1)!.moves).toHaveLength(3); // both swapped cards, and the Swap card to the discard pile
    expect(events.at(-1)!.startAt).not.toBeNull();
  });

  it("changes nothing when the choice is half sent, wrong, or not the actor's", () => {
    const pending = drawn("SWAP");
    const before = structuredClone(restore(pending));
    expectError(() => apply(pending, a, { type: "pick-targets", picks: [swap.picks[0]] }), "invalid_action");
    expectError(() => apply(pending, a, { type: "pick-targets", picks: [{ targetPlayerId: b }] }), "invalid_action");
    expectError(() => apply(pending, a, { type: "pick-targets", picks: [swap.picks[0], { targetPlayerId: c, cardId: "nope" }] }), "invalid_action");
    expectError(() => apply(pending, a, { type: "pick-targets", picks: [swap.picks[0], { targetPlayerId: b, cardId: "n7" }] }), "invalid_action");
    expectError(() => apply(pending, b, swap), "invalid_action");
    expectError(() => apply(pending, a, { type: "pick-targets", picks: [] }), "invalid_intent");
    expect(restore(pending)).toEqual(before);
    expect(pub(pending).pendingAction).toMatchObject({ step: "PLAYER" });
  });

  it("finishes a Steal whose only player the engine picked itself", () => {
    const pending = drawn("STEAL", { [a]: [5], [b]: [7] });
    expect(pub(pending).pendingAction).toMatchObject({ step: "CARD", firstPlayerId: b });
    const resolved = apply(pending, a, { type: "pick-targets", picks: [{ targetPlayerId: b, cardId: "n7" }] });
    expect(hand(resolved, a)).toEqual(["n5", "n7"]);
  });

  it("swaps a number for a modifier and steals a modifier, also when resolving an offline player", () => {
    const minus = { kind: "MODIFIER" as const, id: "m", effect: "-4" as const };
    const modifiers = (session: StoredSession, id: string) => pub(session).players.find((player) => player.id === id)!.modifiers.map((card) => card.id);

    const swapped = apply(drawn("SWAP", { [a]: [5], [b]: [], [c]: [4] }, { [b]: [minus] }), a, { type: "pick-targets", picks: [{ targetPlayerId: a, cardId: "n5" }, { targetPlayerId: b, cardId: "m" }] });
    expect(modifiers(swapped, a)).toEqual(["m"]);
    expect(hand(swapped, b)).toEqual(["n5"]);

    // b holds only a modifier and is still one of two Steal targets.
    const stolen = apply(drawn("STEAL", undefined, { [b]: [minus] }), a, { type: "pick-targets", picks: [{ targetPlayerId: b, cardId: "m" }] });
    expect(modifiers(stolen, a)).toEqual(["m"]);

    // Only the modifier is on offer, so the engine picks b itself and the offline rule takes the card.
    const onlyModifier = drawn("STEAL", { [a]: [5] }, { [b]: [minus] });
    expect(pub(onlyModifier).pendingAction).toMatchObject({ step: "CARD", firstPlayerId: b });
    const offline = restore(onlyModifier);
    const waiting = { ...offline, public: { ...offline.public, actorSince: 1_000 } };
    const now = 1_000 + OFFLINE_TURN_MS + 1;
    const resolved = lucky7Online.advance!({ ...onlyModifier, publicState: waiting.public, secretState: waiting }, now, { lastSeenAt: {} })!;
    expect((resolved.publicState as unknown as Lucky7PublicState).players.find((player) => player.id === a)!.modifiers.map((card) => card.id)).toEqual(["m"]);
  });

  it("takes a player alone for an action with no card, and refuses a card for it", () => {
    const pending = drawn("FLIP_FOUR");
    expectError(() => apply(pending, a, { type: "pick-targets", picks: [{ targetPlayerId: b, cardId: "n7" }] }), "invalid_action");
    expectError(() => apply(pending, a, { type: "pick-targets", picks: [{ targetPlayerId: b }, { targetPlayerId: c }] }), "invalid_action");
    const resolved = apply(pending, a, { type: "pick-targets", picks: [{ targetPlayerId: b }] });
    expect(pub(resolved).lastAction).toMatchObject({ kind: "FLIP_FOUR", targetPlayerId: b });
  });

  it("finishes a Swap started with the single-step intent, and is not retried on a stale version", () => {
    const half = apply(drawn("SWAP"), a, { type: "pick-target-player", targetPlayerId: b });
    const resolved = apply(half, a, swap);
    expect(hand(resolved, c)).toEqual(["n7"]);
    expect(lucky7Online.retryOnConflict!(swap)).toBe(false);
  });
});

describe("Lucky 7 takeover of an absent player", () => {
  it("plays their turn like a bot, without waiting out the turn again, and leaves the seat theirs", () => {
    const session = withHands(newSession());
    const current = pub(session).players[pub(session).currentPlayerIndex]!.id;
    const now = pub(session).actorSince! + 2_000;
    const advanced = lucky7Online.advance!(session, now, { lastSeenAt: { [current]: now - TAKEOVER_MS } })!;
    const next = { ...session, publicState: advanced.publicState, secretState: advanced.secretState };
    expect(pub(next)).not.toEqual(pub(session));
    expect(pub(next).players.every((player) => !player.bot)).toBe(true);
  });

  it("leaves a player alone who was seen a moment ago", () => {
    const session = withHands(newSession());
    const current = pub(session).players[pub(session).currentPlayerIndex]!.id;
    const now = pub(session).actorSince! + 2_000;
    expect(lucky7Online.advance!(session, now, { lastSeenAt: { [current]: now - 1_000 } })).toBeNull();
  });
});
