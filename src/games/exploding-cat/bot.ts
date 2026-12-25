/**
 * The computer player: pure, no timing and no I/O. Its only input is the view of its own seat, the same one a person
 * gets, so it cannot read the draw pile or another hand. It remembers a look at the top card only while the view
 * still shows it. Choices left to chance also take a per-game secret `seed`: everything in the view is public or
 * known to opponents, so without it they could work out where the bot put the bomb back.
 */

import { CARDS, type Card, type CardType } from "./cards";
import type { ExplodingCatMove, ExplodingCatView } from "./contract";

/** A bot "thinks" this long before it moves, so people can follow what it does (and answer it). */
export const BOT_THINK_MS = 1500;

/** What the bot gives away first; anything not listed is an action card in between. */
const KEEP_VALUE: Partial<Record<CardType, number>> = { "gold-charm": 9, defuse: 8, nope: 7, skip: 5, attack: 5, "targeted-attack": 5 };
const keepValue = (card: Card) => (CARDS[card.type].timing === "combo" ? 1 : (KEEP_VALUE[card.type] ?? 3));

/** A repeatable die: the same view and seed always gives the same answer, so polling again never re-rolls a decision. */
function die(view: ExplodingCatView, seed: string, salt: string, sides: number): number {
  let hash = 2166136261;
  for (const char of `${seed}|${view.meId}|${view.public.log.at(-1)?.seq ?? 0}|${view.public.drawPileCount}|${salt}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % sides;
}

function nextAliveAfter(view: ExplodingCatView, id: string): string | undefined {
  const { players } = view.public;
  const from = players.findIndex((player) => player.id === id);
  return players.map((_, step) => players[(from + step + 1) % players.length]!).find((player) => player.alive)?.id;
}

function answer(view: ExplodingCatView, seed: string): ExplodingCatMove | null {
  const pending = view.public.pending!;
  const nope = view.hand.find((card) => card.type === "nope");
  if (!nope || (pending.lastNoperId ?? pending.actorId) === view.meId) return null;
  const cancelled = pending.nopes % 2 === 1;
  const hurtsMe = pending.targetId === view.meId || (pending.type === "attack" && nextAliveAfter(view, pending.actorId) === view.meId);
  const wanted = pending.actorId === view.meId ? cancelled : !cancelled && hurtsMe;
  if (!wanted || die(view, seed, `nope${pending.id}.${pending.nopes}`, 10) >= 6) return null;
  return { type: "nope", cardId: nope.id, playId: pending.id, nopes: pending.nopes };
}

function takeTurn(view: ExplodingCatView, seed: string): ExplodingCatMove {
  const table = view.public;
  const opponents = table.players.filter((player) => player.alive && player.id !== view.meId);
  const withCards = [...opponents].filter((player) => player.handCount > 0).sort((a, b) => b.handCount - a.handCount);
  const victim = withCards[0]?.id;
  const find = (type: CardType) => view.hand.find((card) => card.type === type);
  const play = (type: CardType, choice: { targetId?: string } = {}): ExplodingCatMove | null => {
    const card = find(type);
    return card ? { type: "play", cardId: card.id, ...choice } : null;
  };

  // Both facts are public: one bomb per seat but one, minus those that already took a player out.
  const bombs = table.players.length - 1 - table.players.filter((player) => player.bomb).length;
  const top = view.peek?.[0] ?? table.revealed[0];
  const danger = top ? top.type === "bomb" : bombs / table.drawPileCount >= 0.25;
  if (danger) {
    const escape = (top ? null : (play("see-3") ?? play("alter-3")))
      ?? play("skip") ?? play("attack") ?? play("targeted-attack", { targetId: opponents[0]!.id })
      ?? (top ? (play("shuffle") ?? play("draw-bottom") ?? play("raising-heck")) : null);
    if (escape) return escape;
  }

  if (victim && die(view, seed, "steal", 3) === 0) {
    const sparks = view.hand.filter((card) => CARDS[card.type].timing === "combo");
    const wild = sparks.filter((card) => card.type === "spark-wild");
    for (const card of sparks) {
      const same = card.type === "spark-wild" ? wild : [...sparks.filter((other) => other.type === card.type), ...wild];
      if (same.length >= 3) return { type: "combo", cardIds: same.slice(0, 3).map((other) => other.id), targetId: victim, named: "defuse" };
      if (same.length === 2) return { type: "combo", cardIds: same.map((other) => other.id), targetId: victim };
    }
    const favor = play("favor", { targetId: victim });
    if (favor) return favor;
  }

  const lost = table.discardPile.find((card) => card.type === "defuse");
  if (lost && !find("defuse")) {
    const titles = new Map(view.hand.filter((card) => !["defuse", "gold-charm", "spark-wild"].includes(card.type)).map((card) => [card.type, card.id]));
    if (titles.size >= 5) return { type: "combo", cardIds: [...titles.values()].slice(0, 5), discardId: lost.id };
  }
  if (die(view, seed, "duel", 4) === 0 && table.playmat.length === 2) {
    const armageddon = play("armageddon", { targetId: opponents[die(view, seed, "foe", opponents.length)]!.id });
    if (armageddon) return armageddon;
  }
  return { type: "draw" };
}

/** The bot's move for the seat in `view`, or null when it has nothing to do (the window or the clock then runs out). */
export function chooseBotMove(view: ExplodingCatView, seed = ""): ExplodingCatMove | null {
  const table = view.public;
  if (table.phase === "pending") return answer(view, seed);
  if (view.waitingOnId !== view.meId) return null;
  switch (table.phase) {
    case "turn":
      return takeTurn(view, seed);
    case "favor":
      return { type: "give", cardId: [...view.hand].sort((a, b) => keepValue(a) - keepValue(b))[0]!.id };
    case "alter":
      // It draws next: bombs go to the back.
      return { type: "reorder", cardIds: [...view.peek!].sort((a, b) => Number(a.type === "bomb") - Number(b.type === "bomb")).map((card) => card.id) };
    case "heck":
      return { type: "place-held", choice: "keep" };
    case "duel-place":
      return { type: "place-charms", keep: die(view, seed, "keep", 2) === 0 ? "gold-charm" : "burnt-charm" };
    case "duel-swap":
      return { type: "answer-duel", swap: die(view, seed, "swap", 2) === 0 };
    case "defuse": {
      const card = view.hand.find((other) => other.type === "defuse") ?? view.hand.find((other) => other.type === "gold-charm");
      return card ? { type: "defuse", cardId: card.id } : { type: "give-up" };
    }
    case "reinsert":
      return { type: "reinsert", position: die(view, seed, "gap", 3) === 0 ? die(view, seed, "where", table.drawPileCount + 1) : 0 };
    default:
      // "target": a bot always names its target with the play, so there is nothing of its own to finish.
      return null;
  }
}
