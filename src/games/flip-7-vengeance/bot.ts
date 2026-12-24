/**
 * The computer player for Online Room (docs/README.md §4): pure, no timing and no I/O. It only knows what every player can see
 * (all cards are face up), never the draw pile order. Each decision is a list of candidates in order of preference;
 * the first one the engine accepts is played, so the bot can never be stuck on a move the rules refuse.
 */

import type { Card, NumberCard, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { chooseFlip7Bonus, Flip7RuleError, hit, pickTargetCard, pickTargetPlayer, stay, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { actorOf } from "@/games/flip-7-vengeance/motion";
import { canStay, liveRoundScore, scoreline, wouldBust } from "@/games/flip-7-vengeance/rules";

/** A bot banks its row from this many number cards, or this round score. */
const STAY_CARDS = 4;
const STAY_SCORE = 18;

type Move = () => Flip7EngineState;

const numbersOf = (player: PlayerPublicState) => player.numberCards.filter((card): card is NumberCard => card.kind === "NUMBER");
const valueOf = (card: Card) => (card.kind === "NUMBER" ? card.value : 0);

function candidates(state: Flip7EngineState, bot: PlayerPublicState): Move[] {
  const pub = state.public;
  if (pub.phase === "PENDING_BRUTAL_FLIP7_CHOICE") return [() => chooseFlip7Bonus(state, bot.id, "self")];

  if (pub.phase === "DRAWING") {
    const numbers = numbersOf(bot);
    const enough = numbers.length >= STAY_CARDS || liveRoundScore(bot, pub.brutalMode) >= STAY_SCORE;
    const bank: Move[] = numbers.length > 0 && canStay(numbers) && enough ? [() => stay(state, bot.id)] : [];
    return [...bank, () => hit(state, bot.id)];
  }

  const pending = pub.pendingAction;
  if (!pending) return [];
  // Harm the leading opponent first and itself last; every one of these actions is bad for its target.
  const total = (player: PlayerPublicState) => scoreline(player, pub.phase, pub.brutalMode).total;
  const rivals = pub.players.filter((player) => player.id !== bot.id).sort((a, b) => total(b) - total(a));

  if (pub.phase === "PENDING_TARGET_PLAYER") {
    // A Swap starts from the bot's own row (it gives a low card away) and ends on a rival's.
    const order = pending.type === "SWAP" && pending.step === "PLAYER" ? [bot, ...rivals] : [...rivals, bot];
    return order.map((target) => () => pickTargetPlayer(state, bot.id, target.id));
  }

  const rowId = pending.step === "CARD" ? pending.firstPlayerId : pending.secondPlayerId;
  const row = pub.players.find((player) => player.id === rowId);
  if (!row) return [];
  const cards = [...row.numberCards, ...(pending.type === "DISCARD" ? row.modifiers : [])];
  const mine = numbersOf(bot);
  const busts = (card: Card) => (card.kind === "NUMBER" && row.id !== bot.id && pending.type !== "DISCARD" && wouldBust(mine, card) ? 1 : 0);
  // From its own row: shed a modifier or the smallest number. From a rival's: the biggest card that does not bust it.
  const ordered = row.id === bot.id
    ? cards.sort((a, b) => valueOf(a) - valueOf(b))
    : cards.sort((a, b) => busts(a) - busts(b) || valueOf(b) - valueOf(a));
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
