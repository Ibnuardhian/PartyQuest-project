/**
 * The computer player: pure, no timing and no I/O. Its only input is the view of its own seat, the same one a person
 * gets, so it cannot read the draw pile or another hand. It remembers a look at the top card only while the view
 * still shows it. Choices left to chance also take a per-game secret `seed`: everything in the view is public or
 * known to opponents, so without it they could work out where the bot put the bomb back. What it "remembers" about
 * a bomb slipped back into the pile is re-read from the public log each time.
 */

import { CARDS, type Card, type CardType } from "./cards";
import type { ExplodingCatMove, ExplodingCatView } from "./contract";
import { seatAfter } from "./engine/engine";
import { bombsInPile, dangerPercent } from "./rules";

/** A bot "thinks" this long before it moves, so people can follow what it does (and answer it). */
export const BOT_THINK_MS = 1500;

/** What the bot gives away first; anything not listed is an action card in between. */
const KEEP_VALUE: Partial<Record<CardType, number>> = { "gold-charm": 9, defuse: 8, nope: 7, skip: 5, reverse: 5, attack: 5, "targeted-attack": 5 };
/** A cat with a twin in the hand is half a steal, so a lone cat goes first. */
const keepValue = (card: Card, hand: readonly Card[]) =>
  CARDS[card.type].timing === "combo" ? (hand.some((other) => other !== card && other.type === card.type) ? 2 : 1) : (KEEP_VALUE[card.type] ?? 3);

/** A repeatable die: the same view and seed always gives the same answer, so polling again never re-rolls a decision. */
function die(view: ExplodingCatView, seed: string, salt: string, sides: number): number {
  let hash = 2166136261;
  for (const char of `${seed}|${view.meId}|${view.public.log.at(-1)?.seq ?? 0}|${view.public.drawPileCount}|${salt}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0) % sides;
}

function nextAliveAfter(view: ExplodingCatView, id: string): string | undefined {
  const { players, direction } = view.public;
  return players[seatAfter(players, players.findIndex((player) => player.id === id), direction)]?.id;
}

/** Whether drawing this known card takes the drawer out (or costs a Defuse). A face-down Imploding Cat does neither. */
const lethal = (card: Card | undefined) => card?.type === "bomb" || card?.faceUp === true;

/** The top cards this seat knows, top first: its own look, or what "Reveal the Future" showed everyone. */
const knownTop = (view: ExplodingCatView): Card[] => view.peek ?? view.public.revealed;

/**
 * Whether the public log says a bomb slipped back into the pile may still be at the top or the bottom. Draws and a
 * shuffle make that stale. Its own reinsert does not make the top suspect at once (it never puts a bomb where it
 * draws), only after somebody else has played: they may have skipped their draw and left the bomb on top. The bottom,
 * which it may have chosen as a trap, is suspect from the start. A face-up Imploding Cat that is not on top may be at
 * the bottom until a shuffle (also when its reinsert has dropped off the log).
 */
function suspects({ public: { log, implodingFaceUp, implodingOnTop }, meId }: ExplodingCatView): { top: boolean; bottom: boolean } {
  let implodingBelow = true;
  let top = false;
  let bottom = false;
  let fromBottom = false;
  let ownOnTop = false;
  /** Bombs slipped back and not seen since. */
  let hidden = 0;
  log.forEach((event, index) => {
    switch (event.kind) {
      case "reinsert":
        top ||= event.playerId !== meId;
        ownOnTop = event.playerId === meId;
        bottom = true;
        hidden += 1;
        break;
      case "reinsert-imploding":
        implodingBelow = true;
        break;
      case "play": {
        if (ownOnTop && event.playerId !== meId) top = true;
        // A combo does not touch the pile, and neither does a cancelled play.
        const after = log.slice(index + 1);
        const next = after.findIndex((other) => other.kind === "play");
        if (event.cards!.length > 1 || after.slice(0, next < 0 ? after.length : next).some((other) => other.kind === "cancelled")) break;
        const type = event.as ?? event.cards![0]!;
        if (type === "shuffle") {
          top = bottom = ownOnTop = implodingBelow = false;
          hidden = 0;
        }
        if (type === "draw-bottom" || type === "raising-heck") {
          bottom = false;
          fromBottom = true;
        }
        break;
      }
      case "draw":
      case "imploding":
      case "imploded":
      case "bomb":
        // The only bomb slipped back has just come off the top, so it is not at the bottom.
        if (event.kind === "bomb" && !fromBottom && top && hidden === 1) {
          bottom = false;
          hidden = 0;
        }
        if (!fromBottom) top = ownOnTop = false;
        fromBottom = false;
        break;
      case "keep":
        fromBottom = false;
        break;
      case "put-top":
        fromBottom = top = ownOnTop = false;
        break;
    }
  });
  return { top, bottom: bottom || (implodingBelow && implodingFaceUp && !implodingOnTop) };
}

function answer(view: ExplodingCatView, seed: string): ExplodingCatMove | null {
  const pending = view.public.pending!;
  const nope = view.hand.find((card) => card.type === "nope");
  if (!nope || (pending.lastNoperId ?? pending.actorId) === view.meId) return null;
  const cancelled = pending.nopes % 2 === 1;
  const holds = (type: CardType | null) => view.hand.some((card) => card.type === type);
  // A triple asking for a card it does not hold costs it nothing.
  const hurtsMe = (pending.targetId === view.meId && (pending.combo !== "triple" || holds(pending.named)))
    || (pending.type === "attack" && nextAliveAfter(view, pending.actorId) === view.meId);
  // It knows a bomb is on top: whoever tries to get out of drawing it, or to shuffle it away, is stopped.
  const trap = (view.public.implodingOnTop || lethal(knownTop(view)[0])) && (["skip", "reverse", "attack", "targeted-attack", "draw-bottom", "shuffle"] as (CardType | null)[]).includes(pending.type);
  const wanted = pending.actorId === view.meId ? cancelled : !cancelled && (hurtsMe || trap);
  const must = trap || (hurtsMe && pending.named === "defuse");
  if (!wanted || (!must && die(view, seed, `nope${pending.id}.${pending.nopes}`, 10) >= 6)) return null;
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

  const known = knownTop(view);
  const top = known[0];
  const suspect = suspects(view);
  // A face-up Imploding Cat on top is plain to see; one further down is not the next draw.
  const bombOnTop = table.implodingOnTop || (top ? lethal(top) : suspect.top);
  const risk = dangerPercent(bombsInPile(table), table.drawPileCount - (table.implodingFaceUp ? 1 : 0));
  if (bombOnTop || (!top && risk >= 25)) {
    // The one card not seen is the Imploding Cat when it is still in the game and not among the others.
    const unseenImploding = table.imploding && known.length === table.drawPileCount - 1 && !known.some((card) => card.type === "imploding")
      && !table.players.some((player) => player.bomb?.type === "imploding");
    // The last known card is the bottom one only when the whole pile is known.
    const bombBelow = known.length >= table.drawPileCount ? lethal(known.at(-1)) : unseenImploding ? table.implodingFaceUp : suspect.bottom;
    const wild = bombOnTop ? find("gold-charm") : undefined;
    const escape = (top || table.implodingOnTop ? null : (play("see-3") ?? play("alter-3") ?? play("reveal-3")))
      ?? play("skip") ?? play("reverse") ?? play("attack") ?? play("targeted-attack", { targetId: opponents[0]!.id })
      ?? (bombOnTop ? (play("shuffle") ?? (bombBelow ? null : (play("draw-bottom") ?? play("raising-heck")))) : null)
      ?? (wild ? ({ type: "play", cardId: wild.id, as: "attack" } as const) : null);
    if (escape) return escape;
  }

  if (victim && die(view, seed, "steal", 3) === 0) {
    const cats = view.hand.filter((card) => CARDS[card.type].timing === "combo");
    const wild = cats.filter((card) => card.type === "cat-feral");
    for (const card of cats) {
      const same = card.type === "cat-feral" ? wild : [...cats.filter((other) => other.type === card.type), ...wild];
      if (same.length >= 3) return { type: "combo", cardIds: same.slice(0, 3).map((other) => other.id), targetId: victim, named: "defuse" };
      if (same.length === 2) return { type: "combo", cardIds: same.map((other) => other.id), targetId: victim };
    }
    const favor = play("favor", { targetId: victim });
    if (favor) return favor;
  }

  const lost = table.discardPile.find((card) => card.type === "defuse");
  if (lost && !find("defuse")) {
    const titles = new Map(view.hand.filter((card) => !["defuse", "gold-charm", "cat-feral"].includes(card.type)).map((card) => [card.type, card.id]));
    if (titles.size >= 5) return { type: "combo", cardIds: [...titles.values()].slice(0, 5), discardId: lost.id };
  }
  if (die(view, seed, "duel", 4) === 0 && table.playmat.length === 2) {
    const armageddon = play("armageddon", { targetId: opponents[die(view, seed, "foe", opponents.length)]!.id });
    if (armageddon) return armageddon;
  }
  return { type: "draw" };
}

/**
 * "Alter the Future": bombs go on top as a trap when it can get out of every turn it owes and has a way back if
 * that is stopped (a Nope or something to defuse with; only a Nope against the face-up Imploding Cat, which nothing
 * defuses); otherwise they go to the back.
 */
function arrangeTop(view: ExplodingCatView): string[] {
  const has = (...types: CardType[]) => view.hand.filter((card) => types.includes(card.type)).length;
  const trap = (has("attack", "targeted-attack") > 0 || has("skip", "reverse") >= view.public.turnsOwed) && (view.peek!.some((card) => card.faceUp) ? has("nope") : has("nope", "defuse", "gold-charm")) > 0;
  const rank = (card: Card) => Number(lethal(card)) * (trap ? -1 : 1);
  return [...view.peek!].sort((a, b) => rank(a) - rank(b)).map((card) => card.id);
}

/**
 * Where the defused bomb goes. The turns it still owes draw from the top, so never above those: mostly the next
 * player's first draw, sometimes the very bottom (for whoever draws from there), sometimes anywhere in between.
 */
function hideBomb(view: ExplodingCatView, seed: string): number {
  const { drawPileCount: count, turnsOwed } = view.public;
  const first = Math.min(turnsOwed - 1, count);
  const roll = die(view, seed, "gap", 10);
  return roll < 6 ? first : roll < 8 ? count : first + die(view, seed, "where", count - first + 1);
}

/** The bot's move for the seat in `view`, or null when it has nothing to do (the window or the clock then runs out). */
export function chooseBotMove(view: ExplodingCatView, seed = ""): ExplodingCatMove | null {
  const table = view.public;
  if (table.phase === "pending") return answer(view, seed);
  if (view.waitingOnId !== view.meId) return null;
  switch (table.phase) {
    case "turn":
      return takeTurn(view, seed);
    case "pick":
      // The gold charm shows by its back.
      return { type: "pick-card", index: view.pick!.charmAt ?? die(view, seed, "pick", view.pick!.count) };
    case "favor":
      return { type: "give", cardId: [...view.hand].sort((a, b) => keepValue(a, view.hand) - keepValue(b, view.hand))[0]!.id };
    case "alter":
      return { type: "reorder", cardIds: arrangeTop(view) };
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
      return { type: "reinsert", position: hideBomb(view, seed) };
    default:
      // "target": a bot always names its target with the play, so there is nothing of its own to finish.
      return null;
  }
}
