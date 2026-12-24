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
import { canStay, liveRoundScore, rowCards, scoreline, wouldBust } from "@/games/flip-7-vengeance/rules";

/** Highest bust chance each style still HITs into, and the round score at which it banks regardless. */
export const STYLE_LIMITS: Record<BotStyle, { risk: number; bank: number }> = {
  aman: { risk: 0.2, bank: 27 },
  greedy: { risk: 0.28, bank: 32 },
  pemburu: { risk: 0.27, bank: 32 },
};

type Move = () => Flip7EngineState;

const numbersOf = (player: PlayerPublicState) => player.numberCards.filter((card): card is NumberCard => card.kind === "NUMBER");

/** How much a card is worth to whoever holds it: a minus modifier costs points, and The Zero is the worst to hold. */
function worth(card: Card): number {
  if (card.kind === "NUMBER") return card.special === "ZERO" ? -100 : card.value;
  if (card.kind !== "MODIFIER") return 0;
  return card.effect === "DIV_2" ? -11 : Number(card.effect);
}

/** Worth of taking `card` into a row holding `mine`: busting is worse than any card that only costs points. */
const takeValue = (card: Card, mine: readonly NumberCard[]) => (card.kind === "NUMBER" && wouldBust(mine, card) ? -1000 : worth(card));

/** 0: has a card that gains points. 1: the best on offer only costs points (a modifier). 2: The Zero or a bust. */
function takeTier(player: PlayerPublicState, mine: readonly NumberCard[]): number {
  const best = Math.max(...rowCards(player).map((card) => takeValue(card, mine)));
  return best > 0 ? 0 : best > -100 ? 1 : 2;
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
    return keeps ? [bot, ...ordered] : [...ordered, bot];
  }
  if (type === "JUST_ONE_MORE") {
    // One card, then STAY: freeze the leader on a small row, or push a risky row over.
    const worth = (player: PlayerPublicState) => bustChance(pub, player) * (round(player) + 1) + total(player) / pub.targetScore - round(player) / 100;
    return [...rivals].sort((a, b) => worth(b) - worth(a)).concat(bot);
  }
  // Steal and Swap bring a card back, so rivals with something worth taking come first (the leader among equals).
  if (type === "STEAL" || type === "SWAP") {
    const mine = numbersOf(bot);
    return [...rivals].sort((a, b) => takeTier(a, mine) - takeTier(b, mine)).concat(bot);
  }
  return [...rivals, bot];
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
    return order.map((target) => () => pickTargetPlayer(state, bot.id, target.id));
  }

  const rowId = pending.step === "CARD" ? pending.firstPlayerId : pending.secondPlayerId;
  const row = pub.players.find((player) => player.id === rowId);
  if (!row) return [];
  // Swap's first card leaves the bot's row before the second one arrives.
  const mine = numbersOf(bot).filter((card) => card.id !== pending.firstCardId);
  const value = (card: Card) => (pending.type === "DISCARD" ? worth(card) : takeValue(card, mine));
  // From its own row: shed what is worth least (The Zero, then a minus modifier). From a rival's: take what is worth
  // most, so a minus modifier only before a card that would bust it.
  const ordered = row.id === bot.id
    ? rowCards(row).sort((a, b) => worth(a) - worth(b))
    : rowCards(row).sort((a, b) => value(b) - value(a));
  return ordered.map((card) => () => pickTargetCard(state, bot.id, row.id, card.id));
}

/** Plays one decision for the bot on the clock; null when the player on the clock is not a bot. */
export function playBotTurn(state: Flip7EngineState): Flip7EngineState | null {
  const bot = actorOf(state.public);
  if (!bot?.bot) return null;
  for (const move of candidates(state, bot)) {
    try {
      return move();
    } catch (error) {
      if (!(error instanceof Flip7RuleError)) throw error;
    }
  }
  return null;
}
