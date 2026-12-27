/** Test helpers: seeded randomness, hand-picked tables, and card accounting. */

import type { Card, CardType, ProfileId } from "../cards";
import { CUSTOM_CARDS, CUSTOM_MAX_HAND, customProblem, RECIPE_BOX, type CustomDeck } from "../recipes";
import type { RandomInt } from "../rules";
import { createGame, type GameState } from "./engine";

export function seeded(seed = 1): RandomInt {
  let value = seed >>> 0;
  return (max) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return Math.floor((value / 2 ** 32) * max);
  };
}

/** A random deck the server would accept and can deal to `players`, from the whole box down to a few cards. */
export function randomCustomDeck(random: RandomInt, players: number): CustomDeck {
  for (;;) {
    // How much of the box goes in: thin decks find the corners, fat ones the card interactions.
    const keep = 1 + random(9);
    const deck: CustomDeck = {
      hand: 1 + random(CUSTOM_MAX_HAND),
      defuse: random(4) !== 0,
      spareDefuses: random(3) === 0 ? random(RECIPE_BOX.defuse + 1) : random(3),
      implodingCats: random(2) === 0 ? 0 : random(RECIPE_BOX.imploding + 1),
      cards: Object.fromEntries(CUSTOM_CARDS.flatMap((type) => {
        if (random(10) >= keep) return [];
        return [[type, type === "barking" ? 2 : 1 + random(RECIPE_BOX[type])]];
      })),
    };
    if (!customProblem(deck, players)) return deck;
  }
}

export function allCards(state: GameState): Card[] {
  const { public: table, secret } = state;
  return [
    ...Object.values(secret.hands).flat(),
    ...secret.drawPile,
    ...secret.duel,
    ...secret.removed,
    ...(secret.fuse ?? []).map((item) => item.card),
    ...(secret.held ? [secret.held] : []),
    ...table.discardPile,
    ...table.playmat,
    ...(secret.stash ?? []),
    ...table.players.flatMap((player) => [...(player.barking ? [player.barking] : []), ...(player.takeThat ? [player.takeThat.card] : [])]),
    ...table.players.flatMap((player) => [...(player.bomb ? [player.bomb] : []), ...(player.kittens ?? [])]),
    // A drawn bomb is on the table until it is put back or its holder is out.
    ...(table.danger?.source === "bomb" ? [table.danger.bomb, ...(table.danger.also ?? [])] : []),
  ];
}

/** A game with seats "p1".."pN" (in that order) holding exactly the given cards. */
export function rig(profile: ProfileId, hands: CardType[][], drawPile: CardType[], imploding = false, streaking = false, barking = false, zombie = false): GameState {
  const ids = hands.map((_, index) => `p${index + 1}`);
  const state = createGame(profile, ids, seeded(), 0, { imploding, streaking, barking, zombie });
  const unused = allCards(state);
  const take = (type: CardType) => {
    const index = unused.findIndex((card) => card.type === type);
    if (index < 0) throw new Error(`no ${type} left`);
    return unused.splice(index, 1)[0]!;
  };
  state.public.players = ids.map((id, index) => ({ id, alive: true, handCount: hands[index]!.length, bomb: null }));
  state.secret.hands = Object.fromEntries(ids.map((id, index) => [id, hands[index]!.map(take)]));
  state.secret.drawPile = drawPile.map(take);
  // A rigged table starts without a Stash; a test that wants one fills it from the box.
  state.secret.stash = [];
  state.public.drawPileCount = drawPile.length;
  state.public.playmat = unused.filter((card) => card.type === "gold-charm" || card.type === "burnt-charm");
  state.secret.removed = unused.filter((card) => !state.public.playmat.includes(card));
  return state;
}

export function cardId(state: GameState, playerId: string, type: CardType): string {
  const card = state.secret.hands[playerId]!.find((other) => other.type === type);
  if (!card) throw new Error(`${playerId} has no ${type}`);
  return card.id;
}
