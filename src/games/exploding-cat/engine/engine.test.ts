import { describe, expect, it } from "vitest";
import type { CardType } from "../cards";
import { describeEvent } from "../log";
import { RuleError } from "../rules";
import {
  answerDuel, charmChoices, defuse, drawCard, giveCard, giveUp, placeCharms, placeHeld, playCard, reinsertBomb, reorderTop, advance, chooseTarget, playNope,
  currentPlayerId, type GameState,
} from "./engine";
import { cardId, rig, seeded } from "./testing";

const random = seeded(7);
/** Lets the Nope window run out. */
const close = (state: GameState) => advance(state, state.public.deadline!, random);
function play(state: GameState, player: string, type: CardType, options?: Parameters<typeof playCard>[3]) {
  return close(playCard(state, player, cardId(state, player, type), options ?? {}, 0));
}
const types = (cards: { type: CardType }[]) => cards.map((card) => card.type);
const turn = (state: GameState) => [currentPlayerId(state), state.public.turnsOwed];
const player = (state: GameState, id: string) => state.public.players.find((other) => other.id === id)!;

/** Asserts a rejection that leaves the state untouched. */
function rejects(state: GameState, action: () => unknown) {
  const before = structuredClone(state);
  expect(action).toThrow(RuleError);
  expect(state).toEqual(before);
}

describe("drawing and bombs", () => {
  it("draws the top card and passes the turn", () => {
    const next = drawCard(rig("original", [[], []], ["skip", "nope"]), "p1", 0);
    expect(types(next.secret.hands.p1!)).toEqual(["skip"]);
    expect(next.public.drawPileCount).toBe(1);
    expect(turn(next)).toEqual(["p2", 1]);
  });

  it("eliminates a player who cannot defuse and names the winner", () => {
    const next = drawCard(rig("original", [["skip"], []], ["bomb", "nope"]), "p1", 0);
    expect(next.public).toMatchObject({ phase: "game-over", winnerId: "p2" });
    expect(player(next, "p1")).toMatchObject({ alive: false, handCount: 0, bomb: { type: "bomb" } });
    expect(next.public.discardPile).toEqual([]);
    rejects(next, () => drawCard(next, "p2", 0));
  });

  it("defuses, then puts the bomb into any of the N+1 gaps", () => {
    const state = drawCard(rig("original", [["defuse", "skip"], []], ["bomb", "nope", "skip"]), "p1", 0);
    expect(state.public.phase).toBe("defuse");
    rejects(state, () => defuse(state, "p2", cardId(state, "p1", "defuse"), 0));
    rejects(state, () => defuse(state, "p1", cardId(state, "p1", "skip"), 0));
    rejects(state, () => drawCard(state, "p1", 0));
    const defused = defuse(state, "p1", cardId(state, "p1", "defuse"), 0);
    expect(defused.public.phase).toBe("reinsert");
    expect(types(defused.public.discardPile)).toEqual(["defuse"]);
    for (const position of [-1, 3, 0.5]) rejects(defused, () => reinsertBomb(defused, "p1", position, 0));
    rejects(defused, () => reinsertBomb(defused, "p2", 0, 0));
    for (const position of [0, 1, 2]) {
      const next = reinsertBomb(defused, "p1", position, 0);
      expect(types(next.secret.drawPile).indexOf("bomb")).toBe(position);
      expect(next.public.danger).toBeNull();
      expect(turn(next)).toEqual(["p2", 1]);
    }
  });

  it("lets a player decline to defuse; the others play on", () => {
    const state = drawCard(rig("original", [["defuse"], [], []], ["bomb", "nope"]), "p1", 0);
    rejects(state, () => giveUp(state, "p2", 0));
    const next = giveUp(state, "p1", 0);
    expect(next.public.phase).toBe("turn");
    expect(player(next, "p1").alive).toBe(false);
    expect(turn(next)).toEqual(["p2", 1]);
  });

  it("rejects actions out of turn or out of phase", () => {
    const state = rig("party-pack", [["skip", "nope", "defuse", "cat-taco", "favor"], []], ["skip"]);
    rejects(state, () => drawCard(state, "p2", 0));
    rejects(state, () => playCard(state, "p2", cardId(state, "p1", "skip"), {}, 0));
    rejects(state, () => playCard(state, "p1", "nope-such-card", {}, 0));
    for (const type of ["nope", "defuse", "cat-taco"] as const) rejects(state, () => playCard(state, "p1", cardId(state, "p1", type), {}, 0));
    rejects(state, () => playCard(state, "p1", cardId(state, "p1", "skip"), { targetId: "p2" }, 0));
    rejects(state, () => playCard(state, "p1", cardId(state, "p1", "skip"), { as: "attack" }, 0));
    for (const targetId of ["p1", "p9", "p2"]) rejects(state, () => playCard(state, "p1", cardId(state, "p1", "favor"), { targetId }, 0));
    rejects(state, () => playNope(state, "p1", cardId(state, "p1", "nope"), 0));
    rejects(state, () => chooseTarget(state, "p1", { targetId: "p2" }, 0));
    rejects(state, () => giveCard(state, "p2", "x", 0, seeded()));
    rejects(state, () => reorderTop(state, "p1", [], 0));
    rejects(state, () => placeHeld(state, "p1", "keep", 0));
    rejects(state, () => placeCharms(state, "p1", "gold-charm", 0));
    rejects(state, () => answerDuel(state, "p2", false, 0));
    rejects(state, () => giveUp(state, "p1", 0));
    rejects(state, () => reinsertBomb(state, "p1", 0, 0));
  });

  it("cannot target an eliminated player", () => {
    for (const [profile, type] of [["party-pack", "targeted-attack"], ["party-pack", "favor"], ["good-vs-evil", "armageddon"]] as const) {
      const state = rig(profile, [[type], ["attack"], []], ["favor"]);
      player(state, "p2").alive = false;
      rejects(state, () => playCard(state, "p1", cardId(state, "p1", type), { targetId: "p2" }, 0));
    }
  });

  it("lets Targeted Attack name its own player, except in Good vs Evil", () => {
    const state = rig("party-pack", [["targeted-attack"], []], ["favor"]);
    expect(turn(play(state, "p1", "targeted-attack", { targetId: "p1" }))).toEqual(["p1", 2]);
    for (const [profile, type] of [["good-vs-evil", "targeted-attack"], ["party-pack", "favor"]] as const) {
      const other = rig(profile, [[type], ["attack"]], ["favor"]);
      rejects(other, () => playCard(other, "p1", cardId(other, "p1", type), { targetId: "p1" }, 0));
    }
  });

  it("separates playing a card from resolving it", () => {
    const state = rig("original", [["skip"], []], ["nope"]);
    const played = playCard(state, "p1", cardId(state, "p1", "skip"), {}, 0);
    expect(played.public).toMatchObject({ phase: "pending", pending: { actorId: "p1", type: "skip" } });
    expect(types(played.public.discardPile)).toEqual(["skip"]);
    rejects(played, () => drawCard(played, "p1", 0));
  });
});

describe("attacks", () => {
  const table = () => rig("party-pack", [["attack", "skip"], ["attack", "targeted-attack", "skip", "skip", "defuse"], ["skip"]], ["nope", "shuffle", "favor", "nope"]);

  it("records the turns still owed after a Skip or Reverse, and nothing when none are left", () => {
    for (const type of ["skip", "reverse"] as const) {
      const state = rig("party-pack", [[type, type], [], []], ["shuffle", "see-3"], true);
      Object.assign(state.public, { turnsOwed: 2, attacked: true });
      const [first, second] = state.secret.hands.p1!;
      const once = advance(playCard(state, "p1", first!.id, {}, 100), 100_000, seeded())!;
      const owed = once.public.log.at(-1)!;
      expect(owed).toMatchObject({ kind: "owes", playerId: "p1", cards: [type], count: 1 });
      expect(describeEvent(owed, () => "Kamu")).toBe(type === "reverse" ? "Reverse: arah berbalik, Kamu masih berutang 1 giliran." : "Skip: Kamu masih berutang 1 giliran.");
      once.public.direction = 1;
      const twice = advance(playCard(once, "p1", second!.id, {}, 200), 200_000, seeded())!;
      expect(twice.public.log.filter((event) => event.kind === "owes")).toHaveLength(1);
      expect(twice.public.currentPlayerIndex).not.toBe(0);
    }
  });

  it("gives the next player two turns; skip and draw each use one", () => {
    const attacked = play(table(), "p1", "attack");
    expect(turn(attacked)).toEqual(["p2", 2]);
    const once = play(attacked, "p2", "skip");
    expect(turn(once)).toEqual(["p2", 1]);
    expect(turn(drawCard(once, "p2", 0))).toEqual(["p3", 1]);
    expect(turn(drawCard(attacked, "p2", 0))).toEqual(["p2", 1]);
  });

  it("stacks remaining turns plus two, to the next or a chosen player", () => {
    const attacked = play(table(), "p1", "attack");
    expect(turn(play(attacked, "p2", "attack"))).toEqual(["p3", 4]);
    expect(turn(play(play(attacked, "p2", "skip"), "p2", "attack"))).toEqual(["p3", 3]);
    expect(turn(play(attacked, "p2", "targeted-attack", { targetId: "p1" }))).toEqual(["p1", 4]);
  });

  it("keeps the other owed turns after a defuse", () => {
    const state = rig("original", [["attack"], ["defuse"], []], ["bomb", "nope"]);
    const danger = drawCard(play(state, "p1", "attack"), "p2", 0);
    const next = reinsertBomb(defuse(danger, "p2", cardId(danger, "p2", "defuse"), 0), "p2", 1, 0);
    expect(turn(next)).toEqual(["p2", 1]);
    expect(next.public.attacked).toBe(true);
  });

  it("drops the owed turns of an eliminated player", () => {
    const next = drawCard(play(rig("original", [["attack"], [], []], ["bomb", "nope"]), "p1", "attack"), "p2", 0);
    expect(turn(next)).toEqual(["p3", 1]);
    expect(next.public.attacked).toBe(false);
  });
});

describe("action cards", () => {
  it("favor: the target chooses the card", () => {
    const state = play(rig("original", [["favor"], ["skip", "nope"]], ["shuffle"]), "p1", "favor", { targetId: "p2" });
    expect(state.public.phase).toBe("favor");
    rejects(state, () => giveCard(state, "p1", cardId(state, "p2", "nope"), 0, seeded()));
    rejects(state, () => giveCard(state, "p2", "x", 0, seeded()));
    const next = giveCard(state, "p2", cardId(state, "p2", "nope"), 0, seeded());
    expect(types(next.secret.hands.p1!)).toEqual(["nope"]);
    expect(types(next.secret.hands.p2!)).toEqual(["skip"]);
    expect(turn(next)).toEqual(["p1", 1]);
  });

  it("favor does nothing if the target's hand is empty by the time it resolves", () => {
    const state = rig("original", [["favor"], ["skip"]], ["shuffle"]);
    const played = playCard(state, "p1", cardId(state, "p1", "favor"), { targetId: "p2" }, 0);
    played.secret.hands.p2 = [];
    const next = close(played);
    expect(next.public).toMatchObject({ phase: "turn", pending: null });
    expect(turn(next)).toEqual(["p1", 1]);
  });

  it("shuffle reorders the pile and forgets what was seen", () => {
    const pile: CardType[] = ["skip", "nope", "favor", "attack", "bomb", "see-3"];
    const seen = play(rig("original", [["see-3", "shuffle"], []], pile), "p1", "see-3");
    expect(types(seen.secret.peek!.cards)).toEqual(["skip", "nope", "favor"]);
    expect(seen.secret.peek!.playerId).toBe("p1");
    expect(types(seen.secret.drawPile)).toEqual(pile);
    expect(JSON.stringify(seen.public)).not.toContain(seen.secret.drawPile[0]!.id);
    const next = play(seen, "p1", "shuffle");
    expect(next.secret.peek).toBeNull();
    expect(types(next.secret.drawPile).sort()).toEqual([...pile].sort());
    expect(types(next.secret.drawPile)).not.toEqual(pile);
  });

  it("see 3 shows fewer cards when the pile is short", () => {
    const next = play(rig("original", [["see-3"], []], ["bomb"]), "p1", "see-3");
    expect(types(next.secret.peek!.cards)).toEqual(["bomb"]);
  });

  it("alter 3 reorders only the top three", () => {
    const state = play(rig("party-pack", [["alter-3"], []], ["skip", "nope", "favor", "attack"]), "p1", "alter-3");
    const [a, b, c] = state.secret.peek!.cards.map((card) => card.id) as [string, string, string];
    rejects(state, () => reorderTop(state, "p2", [a, b, c], 0));
    rejects(state, () => reorderTop(state, "p1", [a, b], 0));
    rejects(state, () => reorderTop(state, "p1", [a, a, b], 0));
    rejects(state, () => reorderTop(state, "p1", [a, b, state.secret.drawPile[3]!.id], 0));
    const next = reorderTop(state, "p1", [c, a, b], 0);
    expect(types(next.secret.drawPile)).toEqual(["favor", "skip", "nope", "attack"]);
    expect(turn(next)).toEqual(["p1", 1]);
    expect(next.secret.peek!.playerId).toBe("p1");
    expect(types(next.secret.peek!.cards)).toEqual(["favor", "skip", "nope"]);
  });

  it("draw from the bottom ends a turn, bombs included", () => {
    const safe = play(rig("party-pack", [["draw-bottom"], []], ["skip", "nope"]), "p1", "draw-bottom");
    expect(types(safe.secret.hands.p1!)).toEqual(["nope"]);
    expect(turn(safe)).toEqual(["p2", 1]);
    const blown = play(rig("party-pack", [["draw-bottom"], []], ["skip", "bomb"]), "p1", "draw-bottom");
    expect(blown.public.winnerId).toBe("p2");
  });

  it("reveal 3 shows the top cards to everyone, and drawing takes them off one by one", () => {
    const next = play(rig("good-vs-evil", [["reveal-3"], []], ["favor", "nope", "shuffle", "attack"]), "p1", "reveal-3");
    expect(types(next.public.revealed)).toEqual(["favor", "nope", "shuffle"]);
    expect(turn(next)).toEqual(["p1", 1]);
    expect(types(drawCard(next, "p1", 0).public.revealed)).toEqual(["nope", "shuffle"]);
    expect(next.public.lastReveal?.cards).toEqual(["favor", "nope", "shuffle"]);
  });

  it("raising heck: keep the bottom card or move it to the top", () => {
    const state = play(rig("good-vs-evil", [["raising-heck"], []], ["favor", "nope"]), "p1", "raising-heck");
    expect(state.public.phase).toBe("heck");
    expect(state.secret.held!.type).toBe("nope");
    rejects(state, () => placeHeld(state, "p2", "keep", 0));
    const kept = placeHeld(state, "p1", "keep", 0);
    expect(types(kept.secret.hands.p1!)).toEqual(["nope"]);
    expect(turn(kept)).toEqual(["p2", 1]);
    const moved = placeHeld(state, "p1", "top", 0);
    expect(types(moved.secret.drawPile)).toEqual(["nope", "favor"]);
    expect(turn(moved)).toEqual(["p2", 1]);
  });

  it("raising heck on a bomb counts as drawing it", () => {
    const state = play(rig("good-vs-evil", [["raising-heck", "defuse"], []], ["favor", "bomb"]), "p1", "raising-heck");
    expect(state.public).toMatchObject({ phase: "defuse", danger: { playerId: "p1", source: "bomb" } });
    const next = reinsertBomb(defuse(state, "p1", cardId(state, "p1", "defuse"), 0), "p1", 0, 0);
    expect(types(next.secret.drawPile)).toEqual(["bomb", "favor"]);
    expect(turn(next)).toEqual(["p2", 1]);
  });
});

describe("armageddon", () => {
  const table = (actor: CardType[], target: CardType[]) =>
    rig("good-vs-evil", [["armageddon", "attack", ...actor], target, []], ["favor", "nope"]);

  function duel(state: GameState, keep: "gold-charm" | "burnt-charm", swap: boolean) {
    const placing = play(state, currentPlayerId(state), "armageddon", { targetId: "p2" });
    return answerDuel(placeCharms(placing, currentPlayerId(state), keep, 0), "p2", swap, 0);
  }

  it("keeps the charms hidden until the opponent answers", () => {
    const placing = play(table([], []), "p1", "armageddon", { targetId: "p2" });
    expect(placing.public).toMatchObject({ phase: "duel-place", playmat: [] });
    rejects(placing, () => placeCharms(placing, "p2", "gold-charm", 0));
    const swapping = placeCharms(placing, "p1", "burnt-charm", 0);
    expect(types(swapping.secret.duel)).toEqual(["burnt-charm", "gold-charm"]);
    expect(JSON.stringify(swapping.public)).not.toContain("charm");
    rejects(swapping, () => answerDuel(swapping, "p1", true, 0));
  });

  it("deals the charms in either order", () => {
    const state = table([], []);
    const played = playCard(state, "p1", cardId(state, "p1", "armageddon"), { targetId: "p2" }, 0);
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => types(advance(played, played.public.deadline!, seeded((seed + 1) * 1_000_003)).secret.duel).join()));
    expect([...orders].sort()).toEqual(["burnt-charm,gold-charm", "gold-charm,burnt-charm"]);
  });

  it("forgets what an eliminated player had seen", () => {
    const state = table([], []);
    // No card of this profile peeks, so the look is planted.
    state.secret.peek = { playerId: "p1", cards: state.secret.drawPile.slice(0, 1) };
    const next = duel(state, "burnt-charm", false);
    expect(player(next, "p1").alive).toBe(false);
    expect(next.secret.peek).toBeNull();
  });

  for (const keep of ["gold-charm", "burnt-charm"] as const) {
    for (const swap of [false, true]) {
      const loser = (keep === "gold-charm") !== swap ? "p2" : "p1";
      const winner = loser === "p1" ? "p2" : "p1";

      it(`keep ${keep}, swap ${swap}: ${loser} without a defuse dies`, () => {
        const next = duel(table([], []), keep, swap);
        expect(next.public.lastDuel).toEqual({ actorId: "p1", targetId: "p2", goldHolderId: winner, burntHolderId: loser, swapped: swap });
        expect(player(next, loser)).toMatchObject({ alive: false, bomb: null });
        expect(types(next.secret.hands[winner]!)).toContain("gold-charm");
        expect(types(next.public.playmat)).toEqual(["burnt-charm"]);
        expect(currentPlayerId(next)).toBe(loser === "p1" ? "p2" : "p3");
      });

      it(`keep ${keep}, swap ${swap}: ${loser} defuses and nothing goes back into the pile`, () => {
        const state = duel(table(["defuse"], ["defuse"]), keep, swap);
        expect(state.public).toMatchObject({ phase: "defuse", danger: { playerId: loser, source: "burnt-charm" } });
        const next = defuse(state, loser, cardId(state, loser, "defuse"), 0);
        expect(next.public.drawPileCount).toBe(2);
        expect(currentPlayerId(next)).toBe("p2");
      });
    }
  }

  it("uses one of the owed turns", () => {
    const state = rig("good-vs-evil", [["attack"], ["armageddon", "defuse"], ["defuse"]], ["favor", "nope"]);
    const attacked = play(state, "p1", "attack");
    const placing = play(attacked, "p2", "armageddon", { targetId: "p3" });
    const danger = answerDuel(placeCharms(placing, "p2", "gold-charm", 0), "p3", false, 0);
    expect(turn(defuse(danger, "p3", cardId(danger, "p3", "defuse"), 0))).toEqual(["p2", 1]);
    expect(turn(giveUp(danger, "p3", 0))).toEqual(["p2", 1]);
  });

  it("drops the owed turns when the attacked player dies in it", () => {
    const state = rig("good-vs-evil", [["attack"], ["armageddon"], []], ["favor", "nope"]);
    const placing = play(play(state, "p1", "attack"), "p2", "armageddon", { targetId: "p3" });
    const next = answerDuel(placeCharms(placing, "p2", "burnt-charm", 0), "p3", false, 0);
    expect(turn(next)).toEqual(["p3", 1]);
    expect(next.public.attacked).toBe(false);
  });

  it("ends the game when the loser was the only opponent", () => {
    const state = rig("good-vs-evil", [["armageddon"], []], ["favor"]);
    expect(duel(state, "gold-charm", false).public).toMatchObject({ phase: "game-over", winnerId: "p1" });
  });

  it("needs both charms on the playmat", () => {
    const state = table([], ["gold-charm"]);
    rejects(state, () => playCard(state, "p1", cardId(state, "p1", "armageddon"), { targetId: "p2" }, 0));
  });
});

describe("gold charm", () => {
  it("copies the profile's turn cards only", () => {
    expect(charmChoices("good-vs-evil").sort()).toEqual(["attack", "favor", "raising-heck", "reveal-3", "shuffle", "targeted-attack"]);
    const state = rig("good-vs-evil", [["gold-charm"], []], ["favor"]);
    for (const as of [undefined, "nope", "skip", "armageddon", "bomb", "defuse", "gold-charm", "cat-taco"] as const) {
      rejects(state, () => playCard(state, "p1", cardId(state, "p1", "gold-charm"), { as }, 0));
    }
  });

  it("returns to the playmat after being played", () => {
    const state = rig("good-vs-evil", [["gold-charm"], []], ["favor"]);
    const next = play(state, "p1", "gold-charm", { as: "targeted-attack", targetId: "p2" });
    expect(turn(next)).toEqual(["p2", 2]);
    expect(types(next.public.playmat).sort()).toEqual(["burnt-charm", "gold-charm"]);
    expect(next.public.discardPile).toEqual([]);
  });

  it("works as a defuse", () => {
    const state = drawCard(rig("good-vs-evil", [["gold-charm"], []], ["bomb", "favor"]), "p1", 0);
    const next = defuse(state, "p1", cardId(state, "p1", "gold-charm"), 0);
    expect(next.public.phase).toBe("reinsert");
    expect(types(next.public.playmat)).toContain("gold-charm");
    expect(next.public.discardPile).toEqual([]);
  });

  it("returns to the playmat when its holder is eliminated", () => {
    const state = drawCard(rig("good-vs-evil", [["gold-charm", "favor"], [], []], ["bomb", "favor"]), "p1", 0);
    const next = giveUp(state, "p1", 0);
    expect(types(next.public.playmat).sort()).toEqual(["burnt-charm", "gold-charm"]);
    expect(types(next.secret.removed)).toContain("favor");
  });
});
