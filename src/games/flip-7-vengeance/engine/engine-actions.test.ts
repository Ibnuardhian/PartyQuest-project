import { beforeEach, describe, expect, it } from "vitest";
import type { Card } from "@/games/flip-7-vengeance/contract";
import { resetCardIds } from "@/games/flip-7-vengeance/deck";
import {
  chooseFlip7Bonus,
  createGame,
  hit,
  pickTargetCard,
  pickTargetPlayer,
  randomSeatOrder,
  stay,
  startNextRound,
  type Flip7EngineState,
} from "@/games/flip-7-vengeance/engine/engine";

/**
 * Critical-scenario tests for Phase 1 task 1.5: docs/source/PRD.md §3.2 edge cases plus the F1-F5 decisions
 * in docs/README.md §5 (F1/TV is UI-only, out of scope here).
 */

beforeEach(() => resetCardIds());

const players = [
  { id: "p1", name: "Ayu" },
  { id: "p2", name: "Budi" },
];

function withDrawPile(state: Flip7EngineState, cards: Card[]): Flip7EngineState {
  return { ...state, drawPile: cards, public: { ...state.public, drawPileCount: cards.length } };
}

const num = (value: number, special: "ZERO" | "UNLUCKY_7" | "LUCKY_13" | null = null): Card => ({ kind: "NUMBER", id: `n${value}-${Math.random()}`, value, special });
const modifier = (effect: "-2" | "-4" | "-6" | "-8" | "-10" | "DIV_2"): Card => ({ kind: "MODIFIER", id: `m-${Math.random()}`, effect });
const action = (kind: "JUST_ONE_MORE" | "FLIP_FOUR" | "SWAP" | "STEAL" | "DISCARD"): Card => ({ kind: "ACTION", id: `a-${Math.random()}`, action: kind });

describe("Just One More (docs/02 §1 Action, [F5])", () => {
  it("forces the target to draw one card and become STAY once it resolves", () => {
    let state = createGame(players);
    state = withDrawPile(state, [action("JUST_ONE_MORE"), num(5)]);
    state = hit(state, "p1"); // drawn by p1; both players are legal targets -> pause for a pick
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    state = pickTargetPlayer(state, "p1", "p2");
    expect(state.public.players[1].numberCards).toHaveLength(1);
    expect(state.public.players[1].status).toBe("STAY");
    expect(state.public.phase).toBe("DRAWING");
  });

  it("forces STAY even when the forced draw is The Zero, locking the round at 0", () => {
    let state = createGame(players);
    state = withDrawPile(state, [action("JUST_ONE_MORE"), num(0, "ZERO")]);
    state = hit(state, "p1");
    state = pickTargetPlayer(state, "p1", "p2");
    expect(state.public.players[1].status).toBe("STAY");
    expect(state.public.players[1].numberCards[0].kind === "NUMBER" && state.public.players[1].numberCards[0].special).toBe("ZERO");
  });

  it("does not force STAY when the forced draw Busts the target", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5), action("JUST_ONE_MORE"), num(5)]);
    state = hit(state, "p1"); // p1 draws a 5
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1"); // p1 draws Just One More, forces p1 or p2
    state = pickTargetPlayer(state, "p1", "p1"); // p1 draws a second 5 -> Bust
    expect(state.public.players[0].status).toBe("BUST");
  });

  it("[F5] fully resolves a Modifier/Action drawn by the forced draw before the target becomes STAY", () => {
    let state = createGame(players);
    // p1 draws Just One More targeting p2; p2's forced draw is itself a Negative Modifier.
    state = withDrawPile(state, [action("JUST_ONE_MORE"), modifier("-4")]);
    state = hit(state, "p1");
    state = pickTargetPlayer(state, "p1", "p2");
    // The drawn Modifier must resolve fully (target picked) before p2 is forced to STAY.
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    expect(state.public.pendingAction?.type).toBe("MODIFIER");
    expect(state.public.pendingAction?.actorId).toBe("p2"); // p2 drew it via the forced draw, so p2 controls its target.
    state = pickTargetPlayer(state, "p2", "p1");
    expect(state.public.players[0].modifiers).toHaveLength(1);
    expect(state.public.players[1].status).toBe("STAY"); // only forced to STAY once the Modifier chain fully resolved.
    expect(state.public.phase).toBe("DRAWING");
  });

  it("[F5] chains a Flip Four drawn via Just One More: all 4 forced draws finish before the original target becomes STAY", () => {
    let state = createGame(players);
    state = withDrawPile(state, [action("JUST_ONE_MORE"), action("FLIP_FOUR"), num(1), num(2), num(3), num(4)]);
    state = hit(state, "p1");
    state = pickTargetPlayer(state, "p1", "p2"); // p2's forced draw is a Flip Four
    expect(state.public.pendingAction?.type).toBe("FLIP_FOUR");
    expect(state.public.pendingAction?.actorId).toBe("p2");
    state = pickTargetPlayer(state, "p2", "p2"); // p2's Flip Four also targets p2 (self-chain)
    expect(state.public.players[1].numberCards).toHaveLength(4);
    expect(state.public.players[1].status).toBe("STAY"); // forced STAY only after the whole Flip Four finished.
    expect(state.public.phase).toBe("DRAWING");
  });
});

describe("Flip Four (docs/02 §1 Action, [F4])", () => {
  it("draws up to 4 cards for the target, defers any Modifier/Action drawn mid-sequence, and resolves it right after", () => {
    let state = createGame(players);
    state = withDrawPile(state, [action("FLIP_FOUR"), num(1), modifier("-2"), num(2), num(3)]);
    state = hit(state, "p1");
    state = pickTargetPlayer(state, "p1", "p2");
    // The 3 number cards land on p2; the deferred Modifier is resolved immediately after, still needing a target pick.
    expect(state.public.players[1].numberCards.map((c) => c.kind === "NUMBER" && c.value).sort()).toEqual([1, 2, 3]);
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    expect(state.public.pendingAction?.type).toBe("MODIFIER");
    expect(state.public.pendingAction?.actorId).toBe("p2");
    state = pickTargetPlayer(state, "p2", "p1");
    expect(state.public.players[0].modifiers).toHaveLength(1);
    expect(state.public.phase).toBe("DRAWING");
    expect(state.public.currentPlayerIndex).toBe(1); // p1's episode ends; turn passes on to p2 as normal.
  });

  it("[F4] keeps drawing through an auto-reshuffle mid-Flip-Four when the draw pile runs out", () => {
    let state = createGame(players);
    state = withDrawPile(state, [action("FLIP_FOUR"), num(1)]); // only 1 card left in the draw pile after Flip Four itself
    state = { ...state, discardPile: [num(9), num(10), num(11)] }; // reshuffled in once the draw pile empties mid-sequence
    state = hit(state, "p1");
    state = pickTargetPlayer(state, "p1", "p2");
    expect(state.public.players[1].numberCards).toHaveLength(4);
    expect(state.public.discardPileCount).toBe(1); // the played Flip Four card
    expect(state.public.drawPileCount).toBe(0);
  });

  it("cancels the remaining forced draws and discards everything deferred so far once the target Busts", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5)]);
    state = hit(state, "p1"); // p1 now holds a 5
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = withDrawPile(state, [action("FLIP_FOUR"), action("DISCARD"), num(5), num(9)]);
    state = hit(state, "p1"); // draws Flip Four targeting p1 themself
    state = pickTargetPlayer(state, "p1", "p1");
    // Draw 1 = Discard (deferred). Draw 2 = a second 5 -> duplicate -> Bust, cancelling the rest and the deferred Discard.
    expect(state.public.players[0].status).toBe("BUST");
    expect(state.public.deferredQueue).toHaveLength(0);
    expect(state.public.pendingAction).toBeNull();
  });
});

describe("Steal and Swap bust validation (docs/02 §2.3)", () => {
  it("Steal moves a number card to the actor's row and Busts the actor on a duplicate value", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5)]);
    state = hit(state, "p1"); // p1 holds a 5
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = withDrawPile(state, [num(5), action("STEAL")]);
    state = hit(state, "p2"); // p2 draws a 5 too
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2 draws Steal, targeting p1 (the only opponent)
    expect(state.public.pendingAction?.type).toBe("STEAL");
    state = pickTargetCard(state, "p2", "p1", state.public.players[0].numberCards[0].id);
    expect(state.public.players[1].status).toBe("BUST"); // p2 already had a 5, stealing another one Busts them.
  });

  it("Swap moves cards between two players and Busts a receiver on a duplicate value", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5), num(9)]);
    state = hit(state, "p1"); // p1 holds a 5
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2 holds a 9
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = withDrawPile(state, [num(9), action("SWAP")]);
    state = hit(state, "p1"); // p1 draws a second 9... wait p1 only has a 5 so far, this gives p1 a 9 too
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1"); // p1 draws Swap
    state = pickTargetPlayer(state, "p1", "p1"); // first player: p1
    state = pickTargetCard(state, "p1", "p1", state.public.players[0].numberCards.find((c) => c.kind === "NUMBER" && c.value === 5)!.id);
    state = pickTargetPlayer(state, "p1", "p2"); // second player: p2
    state = pickTargetCard(state, "p1", "p2", state.public.players[1].numberCards[0].id); // p2's only card, value 9
    // p1 gave away their 5 and received p2's 9; p1 already held a 9, so p1 Busts on the incoming duplicate.
    expect(state.public.players[0].status).toBe("BUST");
  });
});

describe("Discard (docs/02 §1 Action)", () => {
  it("discards a target's card via the pending-target flow, including the actor's own row", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(9), num(5), action("DISCARD")]);
    state = hit(state, "p1"); // p1 holds a 5
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2 holds a 9, so both players have a card and stay eligible DISCARD targets
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1"); // p1 draws Discard
    state = pickTargetPlayer(state, "p1", "p1"); // discard from their own row
    const cardId = state.public.players[0].numberCards[0].id;
    state = pickTargetCard(state, "p1", "p1", cardId);
    expect(state.public.players[0].numberCards).toHaveLength(0);
  });

  it("auto-resolves onto the only eligible target when the rest of the table holds no card to discard", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5), action("DISCARD")]);
    state = hit(state, "p1"); // p1 holds a 5; p2 has drawn nothing yet
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1"); // p1 draws Discard; p1 is the only valid target since p2's hand is empty
    expect(state.public.phase).toBe("PENDING_TARGET_CARD");
    const cardId = state.public.players[0].numberCards[0]!.id;
    state = pickTargetCard(state, "p1", "p1", cardId);
    expect(state.public.players[0].numberCards).toHaveLength(0);
  });
});

describe("Brutal Mode (docs/02 §3)", () => {
  it("lets a Negative Modifier target a BUST player, driving their round score negative", () => {
    let state = createGame(players, { targetScore: 200, brutalMode: true });
    state = withDrawPile(state, [num(5), num(5)]);
    state = hit(state, "p1");
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1"); // Busts on the second 5
    expect(state.public.players[0].status).toBe("BUST");
    state = withDrawPile(state, [modifier("-4")]);
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2 draws the Modifier; Brutal Mode allows targeting the BUST p1 too.
    expect(state.public.pendingAction?.type).toBe("MODIFIER");
    state = pickTargetPlayer(state, "p2", "p1");
    // p2 drew only the Modifier so far, and STAY needs a number card: draw one first.
    state = withDrawPile(state, [num(3)]);
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2");
    state = stay(state, "p2");
    expect(state.public.phase).toBe("ROUND_OVER");
    expect(state.public.players[0].roundScore).toBe(-4); // BUST base 0, minus the Modifier.
  });

  it("pauses for a +15 self / -15 opponent choice when Flip 7 is reached", () => {
    let state = createGame(players, { targetScore: 200, brutalMode: true });
    state = withDrawPile(state, [num(1), num(2), num(3), num(4), num(5), num(6), num(8)]);
    for (let i = 0; i < 7; i += 1) {
      state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
      state = hit(state, "p1");
    }
    expect(state.public.phase).toBe("PENDING_BRUTAL_FLIP7_CHOICE");
    expect(state.public.pendingBrutalFlip7).toEqual({ playerId: "p1" });
    state = chooseFlip7Bonus(state, "p1", "opponent", "p2");
    expect(state.public.players[0].roundScore).toBe(29); // forwent the self bonus: the card sum only
    expect(state.public.players[1].roundScore).toBe(-15); // took the -15 strike instead
    expect(state.public.phase).toBe("ROUND_OVER");
  });

  it("gives the self +15 bonus when chosen, same as Standard Mode's automatic bonus", () => {
    let state = createGame(players, { targetScore: 200, brutalMode: true });
    state = withDrawPile(state, [num(1), num(2), num(3), num(4), num(5), num(6), num(8)]);
    for (let i = 0; i < 7; i += 1) {
      state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
      state = hit(state, "p1");
    }
    state = chooseFlip7Bonus(state, "p1", "self");
    expect(state.public.players[0].roundScore).toBe(44); // 29 + 15
  });
});

describe("Sudden Death ([F2])", () => {
  it("keeps the round open on a true tie at target score, then settles it by the next round's score alone", () => {
    let state = createGame(players, { targetScore: 5, brutalMode: false });
    // Round 1: both players STAY with identical hands, tying exactly at the target score.
    state = withDrawPile(state, [num(10), num(10)]);
    state = hit(state, "p1");
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2");
    state = stay(state, "p1");
    state = stay(state, "p2");
    expect(state.public.phase).toBe("ROUND_OVER");
    expect(state.public.players.map((p) => p.totalScore)).toEqual([10, 10]); // tied, no winner yet
    expect(state.public.winnerId).toBeNull();

    // Sudden Death: just a normal next round; this time p1 scores higher this round, settling it by that round alone
    // (both players' totals already clear the target, so only the round's own score decides, per [F2]).
    let next = startNextRound(state);
    next = withDrawPile(next, [num(12), num(2)]);
    next = hit(next, next.public.players[next.public.currentPlayerIndex].id);
    next = hit(next, next.public.players[next.public.currentPlayerIndex].id);
    next = stay(next, next.public.players[next.public.currentPlayerIndex].id);
    next = stay(next, next.public.players[next.public.currentPlayerIndex].id);
    expect(next.public.phase).toBe("GAME_OVER");
    expect(next.public.winnerId).toBe("p1"); // p1 drew the 12 (roundScore 12) vs p2's 2.
  });
});

describe("Turn order after round 1 ([F3])", () => {
  it("opens the next round with the previous round's top scorer, not seat order", () => {
    let state = createGame(players, { targetScore: 200, brutalMode: false });
    state = withDrawPile(state, [num(10), num(2)]);
    state = hit(state, "p1"); // p1: 10
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2: 2
    state = stay(state, "p1");
    state = stay(state, "p2");
    expect(state.public.players[0].roundScore).toBeGreaterThan(state.public.players[1].roundScore);
    const next = startNextRound(state);
    expect(next.public.currentPlayerIndex).toBe(0); // p1 scored higher, so p1 opens round 2.
  });
});

describe("Steal/Swap target validation prevents a dead end (docs/02 §2.2, review fix C2/C3)", () => {
  it("discards a Steal unresolved when the only opponent holds no number card, instead of stalling", () => {
    let state = createGame(players);
    state = withDrawPile(state, [action("STEAL")]);
    state = hit(state, "p1"); // p2, the only opponent, hasn't drawn a number card yet
    expect(state.public.phase).toBe("DRAWING"); // discarded unresolved; turn moved on to p2 automatically
    expect(state.public.topDiscard?.kind).toBe("ACTION");
  });

  it("Steal's player pick skips an opponent with no number card, auto-resolving onto the only one who has one", () => {
    const threePlayers = [
      { id: "p1", name: "Ayu" },
      { id: "p2", name: "Budi" },
      { id: "p3", name: "Citra" },
    ];
    let state = createGame(threePlayers);
    state = withDrawPile(state, [num(9), action("STEAL")]);
    state = hit(state, "p1"); // p1 holds a 9
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2 draws Steal; p3 has no card, so p1 is the only valid target
    expect(state.public.phase).toBe("PENDING_TARGET_CARD");
    expect(state.public.pendingAction?.firstPlayerId).toBe("p1");
    const cardId = state.public.players[0].numberCards[0]!.id;
    state = pickTargetCard(state, "p2", "p1", cardId);
    expect(state.public.players[1].numberCards.map((c) => c.id)).toContain(cardId);
    expect(state.public.players[0].numberCards).toHaveLength(0);
  });

  it("discards a Swap unresolved when fewer than two players hold a number card, instead of stalling", () => {
    let state = createGame(players);
    state = withDrawPile(state, [action("SWAP")]);
    state = hit(state, "p1"); // neither player holds a number card yet
    expect(state.public.phase).toBe("DRAWING");
    expect(state.public.topDiscard?.kind).toBe("ACTION");
  });

  it("Swap's second-player pick also excludes a player with no number card, not just the first pick", () => {
    const threePlayers = [
      { id: "p1", name: "Ayu" },
      { id: "p2", name: "Budi" },
      { id: "p3", name: "Citra" },
    ];
    let state = createGame(threePlayers);
    state = withDrawPile(state, [num(9), num(4), action("SWAP")]);
    state = hit(state, "p1"); // p1 holds a 9
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2 holds a 4
    state = { ...state, public: { ...state.public, currentPlayerIndex: 2 } };
    state = hit(state, "p3"); // p3 (actor) draws Swap, holding no card yet
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    state = pickTargetPlayer(state, "p3", "p1"); // first player: p1
    const firstCardId = state.public.players[0].numberCards[0]!.id;
    state = pickTargetCard(state, "p3", "p1", firstCardId);
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER"); // now picking the second player
    expect(() => pickTargetPlayer(state, "p3", "p3")).toThrow(); // the actor itself has no card, so it's not a valid second pick
    const resolved = pickTargetPlayer(state, "p3", "p2");
    expect(resolved.public.phase).toBe("PENDING_TARGET_CARD");
  });
});

describe("Just One More nested/queued targets are all remembered ([F5], review fix M1)", () => {
  it("forces STAY on both the original and the nested Just One More target, not just the last one", () => {
    let state = createGame(players); // p1 (actor), p2
    state = withDrawPile(state, [action("JUST_ONE_MORE"), action("JUST_ONE_MORE"), num(5)]);
    state = hit(state, "p1"); // p1 draws the first Just One More
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    state = pickTargetPlayer(state, "p1", "p2"); // targets p2; p2's forced draw is itself a Just One More
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    expect(state.public.pendingAction?.actorId).toBe("p2"); // p2 now controls the nested card's own target
    state = pickTargetPlayer(state, "p2", "p1"); // the nested Just One More targets p1 back
    expect(state.public.players.find((p) => p.id === "p1")!.status).toBe("STAY"); // the original target...
    expect(state.public.players.find((p) => p.id === "p2")!.status).toBe("STAY"); // ...and the nested target both forced to STAY
  });
});

describe("Deferred queue stops once the round should already end ([F4], review fix M2)", () => {
  it("cancels a still-queued Flip Four card once an earlier queued card's own resolution reaches Flip 7", () => {
    let state = createGame(players); // p1 (will reach Flip 7), p2
    state = withDrawPile(state, [num(1), num(2), num(3), num(4)]);
    for (let i = 0; i < 4; i += 1) {
      state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
      state = hit(state, "p1"); // p1 builds up to 4 unique cards
    }
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = withDrawPile(state, [num(7), num(8)]);
    state = hit(state, "p2"); // p2 holds a 7
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2 holds a 7 and an 8, for Steal to take one at a time

    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = withDrawPile(state, [action("FLIP_FOUR")]);
    state = hit(state, "p1"); // p1 draws Flip Four
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    // Flip Four's 4 forced draws for p1: two numbers (reaching 6 unique cards) with two Steals deferred mid-sequence.
    state = withDrawPile(state, [num(5), action("STEAL"), action("STEAL"), num(6)]);
    state = pickTargetPlayer(state, "p1", "p1"); // Flip Four targets p1 itself
    expect(state.public.players[0].numberCards).toHaveLength(6);
    // The first deferred Steal is now resolving; p2 is the only opponent and holds both the 7 and the 8.
    expect(state.public.phase).toBe("PENDING_TARGET_CARD");
    expect(state.public.pendingAction?.type).toBe("STEAL");
    const sevenCardId = state.public.players[1].numberCards.find((c) => c.kind === "NUMBER" && c.value === 7)!.id;
    state = pickTargetCard(state, "p1", "p2", sevenCardId); // p1 now has 7 unique cards: Flip 7!

    expect(state.public.players[0].numberCards).toHaveLength(7); // exactly 7, the second queued Steal never resolved
    expect(state.public.players[1].numberCards.map((c) => c.kind === "NUMBER" && c.value)).toEqual([8]); // p2 kept the 8
    expect(state.public.deferredQueue).toHaveLength(0); // the remaining queued Steal was discarded, not resolved
    // ...and the public log shows it leaving for the discard pile.
    expect(state.public.events!.at(-1)!.moves).toContainEqual(expect.objectContaining({ card: expect.objectContaining({ action: "STEAL" }), from: "p1", to: "discard" }));
    expect(state.public.pendingAction).toBeNull();
    expect(["ROUND_OVER", "GAME_OVER"]).toContain(state.public.phase); // the round ended right away
  });
});

describe("Winner determination among multiple qualifiers uses total score ([F2], review fix H2)", () => {
  it("picks the highest total score among players who crossed the target in the same round, not the highest round score", () => {
    let state = createGame(players, { targetScore: 200, brutalMode: false });
    state = {
      ...state,
      public: {
        ...state.public,
        players: state.public.players.map((player) =>
          player.id === "p1" ? { ...player, totalScore: 250 } : { ...player, totalScore: 185 },
        ),
      },
    };
    state = withDrawPile(state, [num(20), num(40)]);
    state = hit(state, "p1"); // p1: 20 -> total 270
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2: 40 -> total 225 (higher round score, lower total)
    state = stay(state, "p1");
    state = stay(state, "p2");
    expect(state.public.players.find((p) => p.id === "p2")!.roundScore).toBeGreaterThan(
      state.public.players.find((p) => p.id === "p1")!.roundScore,
    );
    expect(state.public.phase).toBe("GAME_OVER");
    expect(state.public.winnerId).toBe("p1"); // p1's total (260) beats p2's total (205) despite the lower round score
  });

  it("narrows Sudden Death to only the originally tied contenders, even when another player also crosses the target", () => {
    const threePlayers = [
      { id: "p1", name: "Ayu" },
      { id: "p2", name: "Budi" },
      { id: "p3", name: "Citra" },
    ];
    let state = createGame(threePlayers, { targetScore: 200, brutalMode: false });
    state = {
      ...state,
      public: {
        ...state.public,
        phase: "ROUND_OVER",
        players: state.public.players.map((player) => {
          if (player.id === "p1") return { ...player, totalScore: 200 };
          if (player.id === "p2") return { ...player, totalScore: 200 };
          return { ...player, totalScore: 194 };
        }),
        suddenDeathContenderIds: ["p1", "p2"],
      },
    };
    state = startNextRound(state);
    state = withDrawPile(state, [num(12), num(2), num(13)]);
    state = hit(state, "p1"); // p1: 12 -> total 212
    state = { ...state, public: { ...state.public, currentPlayerIndex: 1 } };
    state = hit(state, "p2"); // p2: 2 -> total 202
    state = { ...state, public: { ...state.public, currentPlayerIndex: 2 } };
    state = hit(state, "p3"); // p3: 13 -> total 207, also crosses target but isn't a contender
    state = stay(state, "p1");
    state = stay(state, "p2");
    state = stay(state, "p3");
    expect(state.public.phase).toBe("GAME_OVER");
    expect(state.public.winnerId).toBe("p1"); // highest round score among just p1/p2, ignoring p3's higher round score
  });
});

describe("randomSeatOrder", () => {
  it("returns every given player exactly once, without mutating the input array", () => {
    const input = [
      { id: "p1", name: "Ayu" },
      { id: "p2", name: "Budi" },
      { id: "p3", name: "Citra" },
    ];
    const snapshot = [...input];
    const seated = randomSeatOrder(input);
    expect(seated.map((p) => p.id).sort()).toEqual(["p1", "p2", "p3"]);
    expect(input).toEqual(snapshot);
  });
});

describe("Just One More always ends in STAY, even on a row with no number card", () => {
  const forcedDraw = (cards: Card[]) => {
    let state = withDrawPile(createGame(players), [action("JUST_ONE_MORE"), ...cards]);
    state = hit(state, "p1");
    return pickTargetPlayer(state, "p1", "p2");
  };

  it("keeps a drawn Modifier in the target's area, without a Bust", () => {
    let state = forcedDraw([modifier("-4")]);
    state = pickTargetPlayer(state, "p2", "p2");
    const target = state.public.players[1];
    expect(target.modifiers).toHaveLength(1);
    expect(target.numberCards).toHaveLength(0);
    expect(target.status).toBe("STAY");
    expect(state.public.players[state.public.currentPlayerIndex].id).toBe("p1"); // p2 gets no further turn
  });

  it.each(["STEAL", "SWAP", "DISCARD"] as const)("discards a drawn %s that has no target, then applies STAY", (kind) => {
    const state = forcedDraw([action(kind)]);
    expect(state.public.pendingAction).toBeNull();
    expect(state.discardPile.filter((card) => card.kind === "ACTION")).toHaveLength(2); // Just One More and the drawn one
    expect(state.public.players[1].status).toBe("STAY");
  });
});

describe("Steal and Swap move Modifier cards too", () => {
  const held = (id: string, value: number, special: "ZERO" | "UNLUCKY_7" | null = null): Card => ({ kind: "NUMBER", id, value, special });
  const minus = (id: string, effect: "-4" | "-6" = "-4"): Card => ({ kind: "MODIFIER", id, effect });
  type Row = { numbers?: Card[]; modifiers?: Card[]; status?: "ACTIVE" | "STAY" | "BUST" };

  /** p1 has just drawn `kind` with these rows on the table. */
  function drawn(kind: "STEAL" | "SWAP", rows: Row[], brutalMode = false): Flip7EngineState {
    const base = createGame(players, { targetScore: 200, brutalMode });
    const seats = base.public.players.map((player, index) => ({ ...player, numberCards: rows[index]?.numbers ?? [], modifiers: rows[index]?.modifiers ?? [], status: rows[index]?.status ?? ("ACTIVE" as const) }));
    return hit(withDrawPile({ ...base, public: { ...base.public, players: seats } }, [action(kind), held("spare", 1)]), "p1");
  }
  const row = (state: Flip7EngineState, index: number) => {
    const player = state.public.players[index]!;
    return { numbers: player.numberCards.map((card) => card.id), modifiers: player.modifiers.map((card) => card.id), status: player.status };
  };
  const swap = (state: Flip7EngineState, mine: string, theirs: string) => {
    let next = pickTargetPlayer(state, "p1", "p1");
    next = pickTargetCard(next, "p1", "p1", mine);
    if (next.public.pendingAction?.step === "SECOND_PLAYER") next = pickTargetPlayer(next, "p1", "p2");
    return pickTargetCard(next, "p1", "p2", theirs);
  };

  it("steals a modifier from an opponent who holds nothing else", () => {
    const state = pickTargetCard(drawn("STEAL", [{ numbers: [held("a", 5)] }, { modifiers: [minus("m")] }]), "p1", "p2", "m");
    expect(row(state, 0)).toEqual({ numbers: ["a"], modifiers: ["m"], status: "ACTIVE" });
    expect(row(state, 1)).toEqual({ numbers: [], modifiers: [], status: "ACTIVE" });
    expect(state.public.lastAction).toMatchObject({ kind: "STEAL", card: { id: "m" } });
  });

  it("swaps a number for a modifier, whichever is picked first", () => {
    const rows = [{ numbers: [held("a", 5)], modifiers: [minus("m")] }, { numbers: [held("b", 9)], modifiers: [minus("n", "-6")] }];
    const gives = swap(drawn("SWAP", rows), "m", "b");
    expect(row(gives, 0)).toEqual({ numbers: ["a", "b"], modifiers: [], status: "ACTIVE" });
    expect(row(gives, 1)).toEqual({ numbers: [], modifiers: ["n", "m"], status: "ACTIVE" });
    const takes = swap(drawn("SWAP", rows), "a", "n");
    expect(row(takes, 0)).toEqual({ numbers: [], modifiers: ["m", "n"], status: "ACTIVE" });
    expect(row(takes, 1)).toEqual({ numbers: ["b", "a"], modifiers: [], status: "ACTIVE" });
  });

  it("swaps a modifier for a modifier", () => {
    const state = swap(drawn("SWAP", [{ modifiers: [minus("m")] }, { modifiers: [minus("n", "-6")] }]), "m", "n");
    expect(row(state, 0).modifiers).toEqual(["n"]);
    expect(row(state, 1).modifiers).toEqual(["m"]);
  });

  it("busts only the side that receives a duplicate number", () => {
    const state = swap(drawn("SWAP", [{ numbers: [held("a", 5), held("c", 9)] }, { numbers: [held("b", 9)], modifiers: [minus("m")] }]), "a", "m");
    expect(row(state, 0)).toEqual({ numbers: ["c"], modifiers: ["m"], status: "ACTIVE" });
    expect(row(state, 1)).toEqual({ numbers: ["b", "a"], modifiers: [], status: "ACTIVE" });
    const bust = swap(drawn("SWAP", [{ numbers: [held("c", 9)], modifiers: [minus("m")] }, { numbers: [held("b", 9)] }]), "m", "b");
    expect(row(bust, 0).status).toBe("BUST");
    expect(row(bust, 1)).toEqual({ numbers: [], modifiers: ["m"], status: "ACTIVE" });
  });

  it("clears modifiers, a stolen one included, when Unlucky 7 is stolen later", () => {
    const state = pickTargetCard(drawn("STEAL", [{ modifiers: [minus("m")] }, { numbers: [held("u", 7, "UNLUCKY_7")] }]), "p1", "p2", "u");
    expect(row(state, 0)).toEqual({ numbers: ["u"], modifiers: [], status: "ACTIVE" });
    expect(state.discardPile.map((card) => card.id)).toContain("m");
  });

  it.each([false, true])("moves a modifier onto a player who STAYed, and it counts at round end (brutal %s)", (brutalMode) => {
    let state = swap(drawn("SWAP", [{ numbers: [held("a", 2)], modifiers: [minus("m")] }, { numbers: [held("b", 3)], status: "STAY" }], brutalMode), "m", "b");
    expect(row(state, 1)).toEqual({ numbers: [], modifiers: ["m"], status: "STAY" });
    state = stay({ ...state, public: { ...state.public, currentPlayerIndex: 0 } }, "p1");
    expect(state.public.phase).toBe("ROUND_OVER");
    expect(state.public.players.map((player) => player.roundScore)).toEqual([5, brutalMode ? -4 : 0]);
  });

  it("leaves a BUST player's modifier out of reach", () => {
    const state = drawn("STEAL", [{ numbers: [held("a", 2)] }, { modifiers: [minus("m")], status: "BUST" }], true);
    expect(state.public.pendingAction).toBeNull();
    expect(row(state, 1).modifiers).toEqual(["m"]);
  });
});

describe("a queued card whose owner has since busted", () => {
  it("is discarded unplayed, so a busted player cannot steal their way to Flip 7", () => {
    const base = createGame([...players, { id: "p3", name: "Cici" }]);
    const steal = action("STEAL");
    const held = [1, 2, 3, 4, 5, 6].map((value) => num(value));
    const rows = base.public.players.map((player) =>
      player.id === "p2" ? { ...player, status: "BUST" as const, numberCards: held } : player.id === "p3" ? { ...player, numberCards: [num(7)] } : player,
    );
    const state: Flip7EngineState = {
      ...base,
      public: {
        ...base.public,
        players: rows,
        phase: "PENDING_TARGET_PLAYER",
        pendingAction: { type: "MODIFIER", actorId: "p1", card: modifier("-2"), step: "PLAYER" },
        deferredQueue: [{ actorId: "p2", card: steal }],
      },
    };
    const next = pickTargetPlayer(state, "p1", "p3");
    expect(next.public.pendingAction).toBeNull();
    expect(next.public.phase).toBe("DRAWING");
    expect(next.public.players[1].numberCards).toHaveLength(6);
    expect(next.public.players[2].numberCards).toHaveLength(1);
    expect(next.discardPile.map((card) => card.id)).toContain(steal.id);
  });
});
