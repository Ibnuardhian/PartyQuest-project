import { describe, expect, it } from "vitest";
import { PROFILE_IDS } from "../cards";
import { RECIPE_IDS, RECIPES, type RecipeId } from "../recipes";
import { barkingProblem } from "../rules";
import { explodingCats, implodingProblem, maxPlayersFor, minPlayersFor, RuleError, shuffle, streakingProblem, zombieProblem, type RandomInt } from "../rules";
import {
  advance, answerDuel, digDeeper, revivePlayer, blindId, buryCard, charmChoices, chooseTarget, collectGarbage, createGame, currentPlayerId, defuse, drawCard, giveCard, giveUp, pickCard, placeCharms, placeHeld, playCard,
  playCombo, playNope, reinsertBomb, reorderTop, type Choice, type GameState,
} from "./engine";
import { allCards, randomCustomDeck, seeded } from "./testing";

/** One random legal move: an action just before the deadline, or (one time in eight) the timeout. */
function move(state: GameState, random: RandomInt): GameState {
  const { phase, pending, danger, profile } = state.public;
  const pick = <T>(items: readonly T[]) => items[random(items.length)]!;
  const actor = currentPlayerId(state);
  const now = state.public.deadline! - 1;
  if (random(8) === 0) return advance(state, state.public.deadline!, random);
  const cursed = (id: string) => !!state.public.players.find((player) => player.id === id)!.cursed;
  /** A hand card as the intent names it: by id, or by face-down position while cursed. */
  const nameIn = (id: string, card: { id: string }) => (cursed(id) ? blindId(state, id, state.secret.hands[id]!.findIndex((other) => other.id === card.id)) : card.id);
  const anyOf = (id: string) => nameIn(id, pick(state.secret.hands[id]!));
  const dead = state.public.players.filter((player) => !player.alive);
  const choice = (): Choice => ({
    // The dead are only ever named by "Feed the Dead".
    targetId: pick([undefined, ...state.public.players.filter((player) => player.alive || random(2) === 0).map((player) => player.id)]),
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
      // A Clone over a Nope answers as one, on its holder's own turn.
      const answers = (id: string) => state.secret.hands[id]!.find((card) => card.type === "nope")
        ?? (id === actor && state.public.discardPile.at(-1)?.type === "nope" ? state.secret.hands[id]!.find((card) => card.type === "clone") : undefined);
      const holders = state.public.players.filter((player) => (player.alive || state.public.zombie) && player.id !== (pending!.lastNoperId ?? pending!.actorId)
        && (player.cursed ? state.secret.hands[player.id]!.length > 0 : !!answers(player.id)));
      if (holders.length === 0 || random(2) === 0) return advance(state, state.public.deadline!, random);
      const { id } = pick(holders);
      return playNope(state, id, cursed(id) ? anyOf(id) : answers(id)!.id, now);
    }
    case "garbage": {
      const id = pick(state.public.garbage!.waiting);
      // "Feed the Dead" refuses a Cat.
      return attempt(() => collectGarbage(state, id, anyOf(id), random, now)) ?? advance(state, state.public.deadline!, random);
    }
    case "pick":
      return pickCard(state, actor, random(state.secret.hands[pending!.targetId!]!.length), now);
    case "favor":
      return giveCard(state, pending!.targetId!, anyOf(pending!.targetId!), now, random);
    case "alter":
      return reorderTop(state, pending!.actorId, shuffle(state.secret.peek!.cards.map((card) => card.id), random), now);
    case "bury":
      return buryCard(state, pending!.actorId, random(state.public.drawPileCount + 1), now);
    case "heck":
      return placeHeld(state, actor, pick(["keep", "top"] as const), now);
    case "duel-place":
      return placeCharms(state, actor, pick(["gold-charm", "burnt-charm"] as const), now);
    case "duel-swap":
      return answerDuel(state, pending!.targetId!, random(2) === 0, now);
    case "revive":
      return revivePlayer(state, danger!.playerId, pick(dead).id, now);
    case "dig":
      return digDeeper(state, actor, pick(["keep", "deeper"] as const), now);
    case "defuse": {
      const options = state.secret.hands[danger!.playerId]!.filter((card) => card.type === "defuse" || card.type === "gold-charm" || card.type === "zombie"
        || (card.type === "clone" && state.public.discardPile.at(-1)?.type === "zombie"));
      if (random(5) === 0) return giveUp(state, danger!.playerId, now);
      return defuse(state, danger!.playerId, cursed(danger!.playerId) ? anyOf(danger!.playerId) : pick(options).id, now);
    }
    case "reinsert":
      return reinsertBomb(state, danger!.playerId, random(state.public.drawPileCount + 1), now);
    default: {
      // A NOW card from another seat, the dead ones included.
      const isNow = (card: { type: string }) => ["alter-now", "shuffle-now", "feed-dead", "clairvoyance"].includes(card.type);
      const eager = state.public.players.find((player) => (player.alive || state.public.zombie) && player.id !== actor && !player.cursed && state.secret.hands[player.id]!.some(isNow));
      if (eager && random(3) === 0) {
        const card = state.secret.hands[eager.id]!.find(isNow)!;
        const given = card.type === "feed-dead" ? { targetId: dead.length ? pick(dead).id : eager.id } : {};
        const next = attempt(() => playCard(state, eager.id, card.id, given, now));
        if (next) return next;
      }
      const haunt = dead.find((player) => player.cursed && state.secret.hands[player.id]!.length > 0);
      if (haunt && state.public.zombie && random(3) === 0) {
        const next = attempt(() => playCard(state, haunt.id, anyOf(haunt.id), {}, now));
        if (next) return next;
      }
      if (cursed(actor) && state.secret.hands[actor]!.length > 0 && random(2) === 0) return playCard(state, actor, anyOf(actor), {}, now);
      for (let i = 0; i < 40 && !cursed(actor) && random(8) !== 0; i += 1) {
        const hand = shuffle(state.secret.hands[actor]!, random);
        const size = pick([1, 2, 3, 5]);
        if (hand.length < size) continue;
        // Half the time gather equal titles, or a random hand would rarely make a combo.
        const equal = hand.filter((card) => card.type === hand[0]!.type || card.type === "cat-feral" || card.type === "gold-charm");
        // Five different takes cat cards only, so gather those too.
        const cats = hand.filter((card) => card.type.startsWith("cat-") || card.type === "gold-charm");
        const different = cats.filter((card, index) => card.type === "cat-feral" || cats.findIndex((other) => other.type === card.type) === index);
        const cards = (size < 5 && equal.length >= size ? equal : size === 5 && different.length >= 5 ? different : hand).slice(0, size).map((card) => card.id);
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

  const editions = PROFILE_IDS.filter((profile) => profile !== "recipes").flatMap((profile) => (implodingProblem(profile) ? [false] : [false, true]).flatMap((imploding) => (streakingProblem(profile) ? [false] : [false, true]).flatMap((streaking) => (barkingProblem(profile) ? [false] : [false, true]).flatMap((barking) => (zombieProblem(profile) ? [false] : [false, true]).map((zombie) => ({ profile, recipe: undefined as RecipeId | undefined, imploding, streaking, barking, zombie }))))));
  const recipes = RECIPE_IDS.map((recipe) => ({ profile: "recipes" as const, recipe: recipe as RecipeId | undefined, imploding: false, streaking: false, barking: false, zombie: false }));
  for (const { profile, recipe, imploding, streaking, barking, zombie } of [...editions, ...recipes]) {
    for (let count = minPlayersFor(profile, recipe); count <= maxPlayersFor(profile, imploding, zombie, recipe); count += 1) {
      it(`${recipe ? RECIPES[recipe].name : profile}${imploding ? " + Imploding" : ""}${streaking ? " + Streaking" : ""}${barking ? " + Barking" : ""}${zombie ? " + Zombie" : ""} with ${count} players keeps every card and finishes`, () => {
        for (let seed = 1; seed <= 20; seed += 1) {
          const random = seeded(seed * 100 + count);
          let state = createGame(profile, Array.from({ length: count }, (_, index) => `p${index}`), random, 0, { recipe, imploding, streaking, barking, zombie });
          const expected = allCards(state).map((card) => card.id).sort();
          for (let moves = 0; state.public.phase !== "game-over"; moves += 1) {
            expect(moves).toBeLessThan(5000);
            state = move(state, random);
            const { pending, log, phase } = state.public;
            if (pending?.combo) seen.add(pending.combo);
            if (pending && pending.nopes > 1) seen.add("nope chain");
            for (const event of log) seen.add(event.kind === "timeout" ? `timeout ${event.phase}` : event.kind);
            seen.add(phase);
            for (const event of log) {
              for (const card of event.cards ?? []) seen.add(event.as ? event.as : card);
              if (event.cards?.includes("clone")) seen.add("clone");
              if (event.kind === "nope" && !state.public.players.find((player) => player.id === event.playerId)!.alive) seen.add("dead nope");
            }
            expect(allCards(state).map((card) => card.id).sort()).toEqual(expected);
            if (phase !== "game-over") {
              // Only the Cat that eliminated somebody has left the game.
              const { danger, players } = state.public;
              const inPlay = [...state.secret.drawPile, ...Object.values(state.secret.hands).flat(), ...(state.secret.fuse ?? []).map((item) => item.card), ...(danger?.source === "bomb" ? [danger.bomb, ...(danger.also ?? [])] : []), ...(state.secret.held ? [state.secret.held] : [])];
              expect(inPlay.filter((card) => card.type === "bomb").length).toBe(explodingCats(state.public, count) - players.filter((player) => player.bomb?.type === "bomb").length);
            }
            // Outside a running play, only the Streaking Cat lets one Exploding Cat stay in a hand.
            if (phase === "turn") {
              expect(state.secret.drawPile.length).toBeGreaterThan(0);
              // The dead may sit on a Cat: they can only blow up once they are back.
              for (const hand of state.public.players.filter((player) => player.alive).map((player) => state.secret.hands[player.id]!)) {
                expect(hand.filter((card) => card.type === "bomb").length).toBeLessThanOrEqual(hand.some((card) => card.type === "streaking") ? 1 : 0);
              }
            }
          }
          expect(state.public.players.filter((player) => player.alive).map((player) => player.id)).toEqual([state.public.winnerId]);
        }
      }, 30_000); // 20 full games; can pass the 5 s default when the whole suite runs in parallel
    }
  }

  it.each([2, 3, 4, 5])("random custom decks with %i players keep every card and finish", (count) => {
    for (let seed = 1; seed <= 250; seed += 1) {
      const random = seeded(seed * 100 + count);
      const custom = randomCustomDeck(random, count);
      const deck = JSON.stringify(custom);
      let state = createGame("recipes", Array.from({ length: count }, (_, index) => `p${index}`), random, 0, { recipe: "custom", custom });
      const expected = allCards(state).map((card) => card.id).sort();
      try {
        for (let moves = 0; state.public.phase !== "game-over"; moves += 1) {
          expect(moves).toBeLessThan(5000);
          state = move(state, random);
          expect(allCards(state).map((card) => card.id).sort()).toEqual(expected);
          if (state.public.phase === "turn") expect(state.secret.drawPile.length).toBeGreaterThan(0);
        }
        expect(state.public.players.filter((player) => player.alive).map((player) => player.id)).toEqual([state.public.winnerId]);
      } catch (cause) {
        throw new Error(`seed ${seed}, deck ${deck}: ${(cause as Error).message}`);
      }
    }
  }, 120_000);

  it("reached the Zombie pack's paths", () => {
    expect(["revive", "dig", "timeout revive", "timeout dig", "clairvoyance", "feed-dead", "attack-dead", "grave-robber", "clone", "dead nope"].filter((name) => !seen.has(name))).toEqual([]);
  });

  it("reached the Streaking pack's paths", () => {
    expect(["explode", "flip", "mark", "curse", "lift", "garbage", "catomic", "timeout garbage"].filter((name) => !seen.has(name))).toEqual([]);
  });

  it("reached the Barking pack's paths", () => {
    expect(["bark", "barked", "bury", "share", "crown", "stash", "take-that", "potluck", "timeout bury"].filter((name) => !seen.has(name))).toEqual([]);
  });

  it("reached the Imploding Cat both ways, and Reverse", () => {
    expect(["imploding", "reinsert-imploding", "imploded"].filter((name) => !seen.has(name))).toEqual([]);
  });

  it("reached every combo, a Nope chain, and every timeout", () => {
    const phases = ["turn", "target", "pending", "pick", "favor", "alter", "heck", "duel-place", "duel-swap", "defuse", "reinsert"];
    const wanted = [...phases, ...phases.filter((phase) => phase !== "pending").map((phase) => `timeout ${phase}`), "pair", "triple", "five", "nope chain", "nope", "cancelled", "no-card", "auto-defuse"];
    expect(wanted.filter((name) => !seen.has(name))).toEqual([]);
  });
});
