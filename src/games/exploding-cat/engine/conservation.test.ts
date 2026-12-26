import { describe, expect, it } from "vitest";
import { PROFILE_IDS } from "../cards";
import { implodingProblem, maxPlayersFor, PROFILES, RuleError, shuffle, type RandomInt } from "../rules";
import {
  advance, answerDuel, charmChoices, chooseTarget, createGame, currentPlayerId, defuse, drawCard, giveCard, giveUp, pickCard, placeCharms, placeHeld, playCard,
  playCombo, playNope, reinsertBomb, reorderTop, type Choice, type GameState,
} from "./engine";
import { allCards, seeded } from "./testing";

/** One random legal move: an action just before the deadline, or (one time in eight) the timeout. */
function move(state: GameState, random: RandomInt): GameState {
  const { phase, pending, danger, profile } = state.public;
  const pick = <T>(items: readonly T[]) => items[random(items.length)]!;
  const actor = currentPlayerId(state);
  const now = state.public.deadline! - 1;
  if (random(8) === 0) return advance(state, state.public.deadline!, random);
  const choice = (): Choice => ({
    targetId: pick([undefined, ...state.public.players.filter((player) => player.alive).map((player) => player.id)]),
    named: random(2) === 0 ? pick(["defuse", "nope", "skip", "favor", "cat-taco"] as const) : undefined,
    discardId: random(2) === 0 ? pick(state.public.discardPile)?.id : undefined,
  });
  /** A random choice may not fit the play: try a few. */
  const attempt = (action: () => GameState) => {
    try {
      return action();
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      return null;
    }
  };
  switch (phase) {
    case "target":
      for (let i = 0; i < 30; i += 1) {
        const next = attempt(() => chooseTarget(state, actor, choice(), now));
        if (next) return next;
      }
      return advance(state, state.public.deadline!, random);
    case "pending": {
      const holders = state.public.players.filter((player) => player.id !== (pending!.lastNoperId ?? pending!.actorId) && state.secret.hands[player.id]!.some((card) => card.type === "nope"));
      if (holders.length === 0 || random(2) === 0) return advance(state, state.public.deadline!, random);
      const { id } = pick(holders);
      return playNope(state, id, state.secret.hands[id]!.find((card) => card.type === "nope")!.id, now);
    }
    case "pick":
      return pickCard(state, actor, random(state.secret.hands[pending!.targetId!]!.length), now);
    case "favor":
      return giveCard(state, pending!.targetId!, pick(state.secret.hands[pending!.targetId!]!).id, now);
    case "alter":
      return reorderTop(state, actor, shuffle(state.secret.peek!.cards.map((card) => card.id), random), now);
    case "heck":
      return placeHeld(state, actor, pick(["keep", "top"] as const), now);
    case "duel-place":
      return placeCharms(state, actor, pick(["gold-charm", "burnt-charm"] as const), now);
    case "duel-swap":
      return answerDuel(state, pending!.targetId!, random(2) === 0, now);
    case "defuse": {
      const options = state.secret.hands[danger!.playerId]!.filter((card) => card.type === "defuse" || card.type === "gold-charm");
      return random(5) === 0 ? giveUp(state, danger!.playerId, now) : defuse(state, danger!.playerId, pick(options).id, now);
    }
    case "reinsert":
      return reinsertBomb(state, danger!.playerId, random(state.public.drawPileCount + 1), now);
    default: {
      for (let i = 0; i < 40 && random(8) !== 0; i += 1) {
        const hand = shuffle(state.secret.hands[actor]!, random);
        const size = pick([1, 2, 3, 5]);
        if (hand.length < size) continue;
        // Half the time gather equal titles, or a random hand would rarely make a combo.
        const equal = hand.filter((card) => card.type === hand[0]!.type || card.type === "cat-feral" || card.type === "gold-charm");
        const cards = (size < 5 && equal.length >= size ? equal : hand).slice(0, size).map((card) => card.id);
        const as = hand[0]!.type === "gold-charm" ? pick(charmChoices(profile)) : undefined;
        const given = random(3) === 0 ? {} : choice();
        const next = attempt(() => (size === 1 ? playCard(state, actor, hand[0]!.id, { as, ...given }, now) : playCombo(state, actor, cards, given, now)));
        if (next) return next;
      }
      return drawCard(state, actor, now);
    }
  }
}

describe("random playouts", () => {
  const seen = new Set<string>();

  const tables = PROFILE_IDS.flatMap((profile) => (implodingProblem(profile) ? [false] : [false, true]).map((imploding) => ({ profile, imploding })));
  for (const { profile, imploding } of tables) {
    for (let count = PROFILES[profile].minPlayers; count <= maxPlayersFor(profile, imploding); count += 1) {
      it(`${profile}${imploding ? " + Imploding" : ""} with ${count} players keeps every card and finishes`, () => {
        for (let seed = 1; seed <= 20; seed += 1) {
          const random = seeded(seed * 100 + count);
          let state = createGame(profile, Array.from({ length: count }, (_, index) => `p${index}`), random, 0, { imploding });
          const expected = allCards(state).map((card) => card.id).sort();
          for (let moves = 0; state.public.phase !== "game-over"; moves += 1) {
            expect(moves).toBeLessThan(5000);
            state = move(state, random);
            const { pending, log, phase } = state.public;
            if (pending?.combo) seen.add(pending.combo);
            if (pending && pending.nopes > 1) seen.add("nope chain");
            for (const event of log) seen.add(event.kind === "timeout" ? `timeout ${event.phase}` : event.kind);
            seen.add(phase);
            expect(allCards(state).map((card) => card.id).sort()).toEqual(expected);
          }
          expect(state.public.players.filter((player) => player.alive).map((player) => player.id)).toEqual([state.public.winnerId]);
        }
      }, 30_000); // 20 full games; can pass the 5 s default when the whole suite runs in parallel
    }
  }

  it("reached the Imploding Cat both ways, and Reverse", () => {
    expect(["imploding", "reinsert-imploding", "imploded"].filter((name) => !seen.has(name))).toEqual([]);
  });

  it("reached every combo, a Nope chain, and every timeout", () => {
    const phases = ["turn", "target", "pending", "pick", "favor", "alter", "heck", "duel-place", "duel-swap", "defuse", "reinsert"];
    const wanted = [...phases, ...phases.filter((phase) => phase !== "pending").map((phase) => `timeout ${phase}`), "pair", "triple", "five", "nope chain", "nope", "cancelled", "no-card", "auto-defuse"];
    expect(wanted.filter((name) => !seen.has(name))).toEqual([]);
  });
});
