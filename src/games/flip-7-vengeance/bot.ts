/**
 * The computer player for Online Room (docs/README.md §4): pure, no timing and no I/O. It only knows what every
 * player can see (the deck's composition and the face-up rows), never the draw pile order.
 *
 * Each bot gets one of three styles for a whole game. All of them weigh the chance that the next card busts them;
 * they differ in how much of that chance they accept. Each decision is a list of candidates in order of preference;
 * the first one the engine accepts is played, so the bot can never be stuck on a move the rules refuse.
 */

import type { BotStyle, Card, Flip7PublicState, NumberCard, PendingActionType, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { buildDeck } from "@/games/flip-7-vengeance/deck";
import { chooseFlip7Bonus, Flip7RuleError, hit, pickTargetCard, pickTargetPlayer, stay, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { actorOf } from "@/games/flip-7-vengeance/motion";
import { canStay, hasZeroLock, isFlip7, liveRoundScore, rowCards, scoreline, wouldBust } from "@/games/flip-7-vengeance/rules";

/** Highest bust chance each style still HITs into, and the round score at which it banks regardless. */
export const STYLE_LIMITS: Record<BotStyle, { risk: number; bank: number }> = {
  aman: { risk: 0.2, bank: 27 },
  greedy: { risk: 0.28, bank: 32 },
  pemburu: { risk: 0.27, bank: 32 },
};

/** How often a bot goes after whoever last put a Negative Modifier on it, instead of its usual pick. */
export const RETALIATE_CHANCE = 0.6;

type Move = () => Flip7EngineState;

const numbersOf = (player: PlayerPublicState) => player.numberCards.filter((card): card is NumberCard => card.kind === "NUMBER");

/** How much a card is worth to whoever holds it: a minus modifier costs points, and The Zero is the worst to hold. */
function worth(card: Card): number {
  if (card.kind === "NUMBER") return card.special === "ZERO" ? -100 : card.value;
  if (card.kind !== "MODIFIER") return 0;
  return card.effect === "DIV_2" ? -11 : Number(card.effect);
}

/** A take that completes Flip 7 ends the round with the bonus, so it outranks every other card. */
const COMPLETES_FLIP7 = 1000;

/** Worth of taking `card` into the row `mine`: Flip 7 first, a bust is worse than any card that only costs points, and Unlucky 7 costs what it clears. */
function takeValue(card: Card, mine: readonly Card[]): number {
  if (card.kind !== "NUMBER") return worth(card);
  if (card.special === "UNLUCKY_7") return mine.reduce((value, cleared) => value - worth(cleared), worth(card));
  const held = mine.filter((other): other is NumberCard => other.kind === "NUMBER");
  if (wouldBust(held, card)) return -1000;
  return isFlip7([...held, card]) ? COMPLETES_FLIP7 + card.value : worth(card);
}

const bestTake = (player: PlayerPublicState, mine: readonly Card[]) => Math.max(...rowCards(player).map((card) => takeValue(card, mine)));

/** -1: has the card that completes Flip 7. 0: has a card that gains points. 1: the best on offer only costs points. 2: The Zero or a bust. */
function takeTier(player: PlayerPublicState, mine: readonly Card[]): number {
  const best = bestTake(player, mine);
  return best >= COMPLETES_FLIP7 ? -1 : best > 0 ? 0 : best > -100 ? 1 : 2;
}

let fullDeck: Card[] | null = null;

/** Chance that the next card busts this player, counted over every card not lying face up in a row. */
export function bustChance(pub: Flip7PublicState, player: PlayerPublicState): number {
  fullDeck ??= buildDeck();
  const unseen = new Map<number, number>();
  let total = 0;
  for (const card of fullDeck) {
    total += 1;
    if (card.kind === "NUMBER") unseen.set(card.value, (unseen.get(card.value) ?? 0) + 1);
  }
  for (const other of pub.players) {
    for (const card of [...other.numberCards, ...other.modifiers]) {
      total -= 1;
      if (card.kind === "NUMBER") unseen.set(card.value, unseen.get(card.value)! - 1);
    }
  }
  const mine = numbersOf(player);
  let busting = 0;
  for (const [value, count] of unseen) {
    if (count > 0 && wouldBust(mine, { kind: "NUMBER", id: "next", value, special: null })) busting += count;
  }
  return total > 0 ? busting / total : 0;
}

/** HIT or STAY: the style's appetite, bent by how the game and the table stand. */
export function wantsToStay(pub: Flip7PublicState, bot: PlayerPublicState): boolean {
  const numbers = numbersOf(bot);
  if (numbers.length === 0 || !canStay(numbers)) return false;
  const style = bot.botStyle ?? "aman";
  const round = liveRoundScore(bot, pub.brutalMode);
  // Banking now wins the game: nothing is worth risking that.
  if (bot.totalScore + round >= pub.targetScore) return true;

  const rivals = pub.players.filter((player) => player.id !== bot.id);
  let { risk, bank } = STYLE_LIMITS[style];
  // Rivals who busted scored nothing: a chance to pull ahead, not a reason to settle.
  const busted = rivals.filter((player) => player.status === "BUST").length;
  if (busted > 0 && busted * 2 >= rivals.length) { risk += 0.1; bank += 16; }
  // Someone is about to win: playing safe only loses more slowly.
  const best = Math.max(...rivals.map((player) => player.totalScore));
  if (best >= pub.targetScore * 0.8 && best > bot.totalScore + round) { risk += 0.15; bank += 20; }
  // The hunter is one card short of Flip 7: that card is worth much more than the row.
  if (style === "pemburu" && numbers.length >= 6) { risk += 0.2; bank += 40; }

  return round >= bank || bustChance(pub, bot) > risk;
}

/** In [0, 1), from public data only and the same for every step of one action. */
export function retaliationRoll(pub: Flip7PublicState, botId: string): number {
  let hash = 0x811c9dc5;
  for (const char of `${pub.pendingAction?.card.id}:${botId}:${pub.lastAction?.seq ?? 0}`) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  return ((hash ^ (hash >>> 13)) >>> 0) / 0x1_0000_0000;
}

/** The attacker to go after with the pending action, when the roll says so and they can still be targeted. */
function grudgeTarget(pub: Flip7PublicState, bot: PlayerPublicState): PlayerPublicState | null {
  if (!bot.lastAttackerId || bot.lastAttackerId === bot.id || retaliationRoll(pub, bot.id) >= RETALIATE_CHANCE) return null;
  return pub.players.find((player) => player.id === bot.lastAttackerId && player.status !== "BUST") ?? null;
}

/** Moves the attacker to the front, unless this Steal or Discard would not actually hurt them or would cost the bot. */
function grudgeFirst(pub: Flip7PublicState, bot: PlayerPublicState, type: PendingActionType, rivals: PlayerPublicState[]): PlayerPublicState[] {
  const grudge = grudgeTarget(pub, bot);
  if (!grudge) return rivals;
  if (type === "STEAL") {
    // Nothing to gain: only a bust, The Zero, a minus modifier or an Unlucky 7 that would clear more than it brings.
    const mine = rowCards(bot);
    const offer = bestTake(grudge, mine);
    // No grudge is worth passing up Flip 7 for.
    if (offer <= 0 || (offer < COMPLETES_FLIP7 && rivals.some((rival) => takeTier(rival, mine) < 0))) return rivals;
  }
  if (type === "DISCARD" && !rowCards(grudge).some((card) => worth(card) > 0)) return rivals;
  return [grudge, ...rivals.filter((player) => player.id !== grudge.id)];
}

/** The state a bot's pick is played on: the grudge is spent once the pick settles an action against the attacker. */
function spendGrudge(state: Flip7EngineState, bot: PlayerPublicState, targetId?: string): Flip7EngineState {
  const pending = state.public.pendingAction;
  if (!pending || !bot.lastAttackerId) return state;
  const takes = pending.type === "STEAL" || pending.type === "DISCARD";
  const settled =
    pending.step === "SECOND_CARD" ? [pending.firstPlayerId, pending.secondPlayerId]
    : pending.step === "CARD" && takes ? [pending.firstPlayerId]
    : pending.step === "PLAYER" && !takes && pending.type !== "SWAP" ? [targetId]
    : [];
  if (!settled.includes(bot.lastAttackerId)) return state;
  const players = state.public.players.map((player) => (player.id === bot.id ? { ...player, lastAttackerId: undefined } : player));
  return { ...state, public: { ...state.public, players } };
}

/** Rivals in the order this action should be tried on them; the bot itself comes last unless it wants the card. */
function targetsFor(pub: Flip7PublicState, bot: PlayerPublicState, type: PendingActionType): PlayerPublicState[] {
  const total = (player: PlayerPublicState) => scoreline(player, pub.phase, pub.brutalMode).total;
  const round = (player: PlayerPublicState) => liveRoundScore(player, pub.brutalMode);
  const rivals = pub.players.filter((player) => player.id !== bot.id).sort((a, b) => total(b) - total(a));

  if (type === "FLIP_FOUR") {
    // The hunter takes the four cards itself while its row is still short and fairly safe.
    const keeps = bot.botStyle === "pemburu" && numbersOf(bot).length <= 3 && bustChance(pub, bot) <= 0.2;
    // Otherwise: whoever is most likely to lose the most by drawing.
    const loss = (player: PlayerPublicState) => bustChance(pub, player) * (round(player) + 1);
    const ordered = [...rivals].sort((a, b) => loss(b) - loss(a));
    return keeps ? [bot, ...grudgeFirst(pub, bot, type, ordered)] : [...grudgeFirst(pub, bot, type, ordered), bot];
  }
  if (type === "JUST_ONE_MORE") {
    // One card, then STAY: freeze the leader on a small row, or push a risky row over.
    const worth = (player: PlayerPublicState) => bustChance(pub, player) * (round(player) + 1) + total(player) / pub.targetScore - round(player) / 100;
    return grudgeFirst(pub, bot, type, [...rivals].sort((a, b) => worth(b) - worth(a))).concat(bot);
  }
  // Steal and Swap bring a card back, so rivals with something worth taking come first (the leader among equals).
  if (type === "STEAL" || type === "SWAP") {
    const mine = rowCards(bot);
    // Rivals with a gain stay leader first; when every offer costs points, the cheapest comes first.
    const ordered = [...rivals].sort((a, b) => takeTier(a, mine) - takeTier(b, mine) || (takeTier(a, mine) > 0 ? bestTake(b, mine) - bestTake(a, mine) : 0));
    return (type === "STEAL" ? grudgeFirst(pub, bot, type, ordered) : ordered).concat(bot);
  }
  if (type === "DISCARD") {
    // Discarding a card that costs points helps its owner: rivals with a gaining card first, then the bot's own
    // costly card, and only then the rival it helps least.
    const best = (player: PlayerPublicState) => Math.max(...rowCards(player).map(worth));
    const gaining = rivals.filter((player) => best(player) > 0);
    const others = rivals.filter((player) => !(best(player) > 0)).sort((a, b) => best(b) - best(a));
    const own = rowCards(bot).some((card) => worth(card) < 0) ? [bot] : [];
    return [...grudgeFirst(pub, bot, type, gaining), ...own, ...others, bot];
  }
  return [...grudgeFirst(pub, bot, type, rivals), bot];
}

function candidates(state: Flip7EngineState, bot: PlayerPublicState): Move[] {
  const pub = state.public;
  if (pub.phase === "PENDING_BRUTAL_FLIP7_CHOICE") {
    const leader = pub.players.filter((player) => player.id !== bot.id).sort((a, b) => b.totalScore - a.totalScore)[0];
    const self: Move = () => chooseFlip7Bonus(state, bot.id, "self");
    // Take 15 off a leader who is ahead, unless banking 15 more already wins.
    const winsNow = bot.totalScore + liveRoundScore(bot, pub.brutalMode) + 15 >= pub.targetScore;
    return leader && leader.totalScore > bot.totalScore && !winsNow ? [() => chooseFlip7Bonus(state, bot.id, "opponent", leader.id), self] : [self];
  }

  if (pub.phase === "DRAWING") return [...(wantsToStay(pub, bot) ? [() => stay(state, bot.id)] : []), () => hit(state, bot.id)];

  const pending = pub.pendingAction;
  if (!pending) return [];

  if (pub.phase === "PENDING_TARGET_PLAYER") {
    // A Swap starts from the bot's own row (it gives a low card away) and ends on a rival's.
    const order = pending.type === "SWAP" && pending.step === "PLAYER" ? [bot, ...targetsFor(pub, bot, "SWAP")] : targetsFor(pub, bot, pending.type);
    return order.map((target) => () => pickTargetPlayer(spendGrudge(state, bot, target.id), bot.id, target.id));
  }

  const rowId = pending.step === "CARD" ? pending.firstPlayerId : pending.secondPlayerId;
  const row = pub.players.find((player) => player.id === rowId);
  if (!row) return [];
  // Swap's first card leaves the bot's row before the second one arrives.
  const mine = rowCards(bot).filter((card) => card.id !== pending.firstCardId);
  const value = (card: Card) => (pending.type === "DISCARD" ? worth(card) : takeValue(card, mine));
  // From its own row: shed what is worth least (The Zero, then a minus modifier). From a rival's: take what is worth
  // most, so a minus modifier only before a card that would bust it.
  const ordered = row.id === bot.id
    ? rowCards(row).sort((a, b) => worth(a) - worth(b))
    : rowCards(row).sort((a, b) => value(b) - value(a));
  return ordered.map((card) => () => pickTargetCard(spendGrudge(state, bot), bot.id, row.id, card.id));
}

/** A row after it gives `out` away and receives `incoming`, as the engine's Swap leaves it. */
function afterSwap(player: PlayerPublicState, out: Card, incoming: Card): PlayerPublicState {
  const numberCards = numbersOf(player).filter((card) => card.id !== out.id);
  const modifiers = player.modifiers.filter((card) => card.id !== out.id);
  if (incoming.kind !== "NUMBER") return { ...player, numberCards, modifiers: [...modifiers, incoming] };
  if (incoming.special === "UNLUCKY_7") return { ...player, numberCards: [incoming], modifiers: [] };
  if (wouldBust(numberCards, incoming)) return { ...player, numberCards, modifiers, status: "BUST" };
  return { ...player, numberCards: [...numberCards, incoming], modifiers };
}

const rowWorth = (player: PlayerPublicState) => rowCards(player).reduce((sum, card) => sum + worth(card), 0);

/**
 * How good a swap is for the bot, most important first: compared element by element, higher wins. The first three
 * protect the bot (no bust and no The Zero, no Flip 7 for a rival, never more round points given up than taken);
 * then hurting `grudgeId`, then busting rivals.
 */
function swapScore(pub: Flip7PublicState, botId: string, grudgeId: string | undefined, changes: [PlayerPublicState, PlayerPublicState][]): number[] {
  let selfHarm = 0, flip7 = 0, cost = 0, taken = 0, grudge = 0, busted = 0, lost = 0, bustedTotal = 0, gain = 0, harm = 0;
  for (const [before, after] of changes) {
    const own = before.id === botId;
    const total = scoreline(before, pub.phase, pub.brutalMode).total;
    const points = liveRoundScore(before, pub.brutalMode) - liveRoundScore(after, pub.brutalMode);
    const reachesFlip7 = isFlip7(after.numberCards as NumberCard[]);
    if (reachesFlip7) flip7 += own ? 1 : -1;
    if (own) {
      const takesZero = !reachesFlip7 && !hasZeroLock(numbersOf(before)) && hasZeroLock(numbersOf(after));
      if (after.status === "BUST" || takesZero) selfHarm -= 1;
      cost += points;
      gain += rowWorth(after) - rowWorth(before);
      continue;
    }
    taken += points;
    if (before.id === grudgeId) grudge += (after.status === "BUST" ? 1000 : 0) + Math.max(0, points);
    if (after.status === "BUST") {
      busted += 1;
      lost += points;
      bustedTotal += total;
    } else {
      harm += (rowWorth(before) - rowWorth(after)) * total;
    }
  }
  const excess = Math.max(0, cost - Math.max(0, taken));
  return [selfHarm, flip7, -excess, grudge, busted, lost - Math.max(0, cost), bustedTotal, gain, harm];
}

const beats = (score: number[], best: number[]) => {
  const index = score.findIndex((value, i) => value !== best[i]);
  return index >= 0 && score[index]! > best[index]!;
};

/**
 * The next step of the best Swap still open, given what is already picked. Every legal pair of cards is scored on
 * face-up information only, so busting rivals comes out on top whenever a swap can do it without busting the bot.
 */
function swapMove(state: Flip7EngineState, bot: PlayerPublicState): Move | null {
  const pending = state.public.pendingAction;
  if (pending?.type !== "SWAP") return null;
  const holders = state.public.players.filter((player) => player.status !== "BUST" && rowCards(player).length > 0);
  // The bot's own row first, so it wins a tie.
  holders.sort((a, b) => Number(b.id === bot.id) - Number(a.id === bot.id));
  const grudgeId = grudgeTarget(state.public, bot)?.id;
  let best: { score: number[]; first: string; given: string; second: string; taken: string } | null = null;
  for (const first of holders) {
    if (pending.firstPlayerId && first.id !== pending.firstPlayerId) continue;
    for (const given of rowCards(first)) {
      if (pending.firstCardId && given.id !== pending.firstCardId) continue;
      for (const second of holders) {
        if (second.id === first.id || (pending.secondPlayerId && second.id !== pending.secondPlayerId)) continue;
        for (const taken of rowCards(second)) {
          const score = swapScore(state.public, bot.id, grudgeId, [[first, afterSwap(first, given, taken)], [second, afterSwap(second, taken, given)]]);
          if (!best || beats(score, best.score)) best = { score, first: first.id, given: given.id, second: second.id, taken: taken.id };
        }
      }
    }
  }
  if (!best) return null;
  const { first, given, second, taken } = best;
  if (pending.step === "PLAYER") return () => pickTargetPlayer(state, bot.id, first);
  if (pending.step === "CARD") return () => pickTargetCard(state, bot.id, first, given);
  if (pending.step === "SECOND_PLAYER") return () => pickTargetPlayer(state, bot.id, second);
  return () => pickTargetCard(spendGrudge(state, bot), bot.id, second, taken);
}

/** Plays one decision for the bot on the clock; null when the player on the clock is not a bot. */
export function playBotTurn(state: Flip7EngineState): Flip7EngineState | null {
  const bot = actorOf(state.public);
  if (!bot?.bot) return null;
  const swap = swapMove(state, bot);
  for (const move of [...(swap ? [swap] : []), ...candidates(state, bot)]) {
    try {
      return move();
    } catch (error) {
      if (!(error instanceof Flip7RuleError)) throw error;
    }
  }
  return null;
}
