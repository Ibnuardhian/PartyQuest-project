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
import { bombsInPile, dangerPercent, explodingCats, implodingCats, inDeck } from "./rules";

/** A bot "thinks" this long before it moves, so people can follow what it does (and answer it). */
export const BOT_THINK_MS = 1500;

/**
 * What the bot gives away first; anything not listed is an action card in between. A held Exploding Cat goes first of
 * all (whoever receives it blows up), and the Streaking Cat that hides it last.
 */
const KEEP_VALUE: Partial<Record<CardType, number>> = { bomb: -1, streaking: 10, "gold-charm": 9, defuse: 8, zombie: 8, nope: 7, skip: 5, "super-skip": 5, reverse: 5, attack: 5, "targeted-attack": 5, barking: 6 };
/** A cat with a twin in the hand is half a steal, so a lone cat goes first. */
const keepValue = (card: Card, hand: readonly Card[]) =>
  CARDS[card.type].timing === "combo" ? (hand.some((other) => other !== card && other.type === card.type) ? 2 : 1) : (KEEP_VALUE[card.type] ?? 3);
/** The card to part with. */
const spare = (hand: readonly Card[]) => [...hand].sort((a, b) => keepValue(a, hand) - keepValue(b, hand))[0]!;

function hashOf(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

/** A repeatable die: the same view and seed always gives the same answer, so polling again never re-rolls a decision. */
function die(view: ExplodingCatView, seed: string, salt: string, sides: number): number {
  return hashOf(`${seed}|${view.meId}|${view.public.log.at(-1)?.seq ?? 0}|${view.public.drawPileCount}|${view.blind?.length ?? 0}|${salt}`) % sides;
}

/**
 * Not every bot is sharp about "I'll Take That": one in two per round reckons with it. The others draw and put Cats back
 * as if no trap lay anywhere, and set theirs on anybody.
 */
export const knowsTakeThat = (meId: string, seed: string): boolean => (hashOf(`${seed}|${meId}|take-that`) >>> 16) % 2 === 0;

/**
 * Zombie Kittens: some bots have the nerve to play dead, keeping their cards and counting on somebody's Zombie Kitten
 * to bring them back. One bot in four per round, so a round may well have none. It does so once, and only while two
 * others play on and a Kitten can still turn up.
 */
function playsDead({ public: table, meId }: ExplodingCatView, seed: string, playedDead: boolean): boolean {
  // The high bits: the low ones of this hash follow the last characters too closely.
  return !playedDead && !!table.zombie && table.danger?.source === "bomb" && (hashOf(`${seed}|${meId}|play-dead`) >>> 16) % 4 === 0
    && table.players.filter((player) => player.alive && player.id !== meId).length >= 2
    && !table.log.some((event) => event.kind === "out" && event.playerId === meId)
    // One Kitten per player is in the game and this bot holds one: with all the others used, nobody could revive it.
    && table.discardPile.filter((card) => card.type === "zombie").length < table.players.length - 1;
}

/**
 * Who has the Godcat, from what the whole table saw: Armageddon names the holder, and a pair aimed at the holder takes
 * it, since its back is gold. A card asked for by name leaves it where it is.
 */
function charmHolder({ playmat, lastDuel, log }: ExplodingCatView["public"]): string | undefined {
  if (playmat.some((card) => card.type === "gold-charm")) return undefined;
  const duel = log.findLastIndex((item) => item.kind === "duel");
  // The last Armageddon is kept beside the log, for when its line has scrolled out.
  let holder = duel < 0 ? lastDuel?.goldHolderId : log[duel]!.targetId;
  for (const event of log.slice(duel + 1)) {
    if (event.kind === "take" && event.targetId === holder && (!event.cards || event.cards[0] === "gold-charm")) holder = event.playerId;
  }
  return holder;
}

function nextAliveAfter(view: ExplodingCatView, id: string): string | undefined {
  const { players, direction } = view.public;
  return players[seatAfter(players, players.findIndex((player) => player.id === id), direction)]?.id;
}

/** Whether drawing this known card takes the drawer out (or costs a Defuse). A face-down Imploding Cat does neither. */
const lethal = (card: Card | undefined) => card?.type === "bomb" || card?.faceUp === true;

/** The card on top of the discard pile, which "Clone" copies. */
const under = (view: ExplodingCatView) => view.public.discardPile.at(-1)?.type;
const isCurrent = (view: ExplodingCatView) => view.public.players[view.public.currentPlayerIndex]!.id === view.meId;

/** A card of this title, or on its own turn a "Clone" lying over one. */
const cardFor = (view: ExplodingCatView, type: CardType): Card | undefined =>
  view.hand.find((card) => card.type === type) ?? (isCurrent(view) && under(view) === type ? view.hand.find((card) => card.type === "clone") : undefined);

/** The top cards this seat knows, top first: its own look (also what is left of it after draws), or what everyone was shown. */
const knownTop = (view: ExplodingCatView): Card[] =>
  view.peek ?? ((view.recall?.length ?? 0) > view.public.revealed.length ? view.recall! : view.public.revealed);

/**
 * Whether the public log says a bomb slipped back into the pile may still be at the top or the bottom. Draws and a
 * shuffle make that stale. Its own reinsert does not make the top suspect at once (it never puts a bomb where it
 * draws), only after somebody else has played: they may have skipped their draw and left the bomb on top. The bottom,
 * which it may have chosen as a trap, is suspect from the start. A face-up Imploding Cat that is not on top may be at
 * the bottom until a shuffle (also when its reinsert has dropped off the log).
 */
function suspects({ public: table, meId }: ExplodingCatView): { top: boolean; bottom: boolean; hidden: number; own: boolean } {
  const { log, implodingFaceUp, implodingOnTop } = table;
  /** With several Cats in the game, one coming out does not say it was this seat's. */
  const lone = explodingCats(table, table.players.length) === 1;
  let implodingBelow = true;
  let top = false;
  let bottom = false;
  let fromBottom = false;
  let ownOnTop = false;
  /** Bombs slipped back and not seen since. */
  let hidden = 0;
  /** Its own Cat went off from the hand, so the turn's draw was still owed when it put it back. */
  let blown = false;
  /** A Cat this seat slipped back or buried itself (a buried card is not named, so any counts) and not seen since. */
  let own = false;
  log.forEach((event, index) => {
    switch (event.kind) {
      case "explode":
        blown ||= event.playerId === meId;
        break;
      case "reinsert":
        top ||= event.playerId !== meId || blown;
        ownOnTop = event.playerId === meId;
        // The only Cat, slipped back by somebody else, has come out since (handed on by a trap, say).
        own = ownOnTop || (own && !lone);
        if (event.playerId === meId) blown = false;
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
        // "Catomic Bomb" shows what it put on top, so nothing is left to suspect elsewhere.
        if (type === "shuffle" || type === "shuffle-now" || type === "garbage" || type === "grave-robber" || type === "catomic") {
          top = bottom = ownOnTop = implodingBelow = own = false;
          hidden = 0;
        }
        if (type === "swap-ends") [top, bottom, implodingBelow] = [bottom, top, true];
        if (type === "draw-bottom" || type === "raising-heck") {
          bottom = false;
          fromBottom = true;
        }
        break;
      }
      // Potluck covers whatever was on top; Bury moves the top card somewhere unknown.
      case "potluck":
        top = ownOnTop = false;
        break;
      case "bury":
        top = ownOnTop = false;
        implodingBelow = true;
        own ||= event.playerId === meId;
        break;
      case "draw":
      case "take-that":
      case "imploding":
      case "imploded":
      case "bomb":
        if (event.kind === "bomb" && lone) own = false;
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
  return { top, hidden, own, bottom: bottom || (implodingBelow && implodingFaceUp && !implodingOnTop) };
}

function answer(view: ExplodingCatView, seed: string): ExplodingCatMove | null {
  const pending = view.public.pending!;
  const nope = cardFor(view, "nope");
  const me = view.public.players.find((player) => player.id === view.meId)!;
  if (!nope || (pending.lastNoperId ?? pending.actorId) === view.meId) return null;
  const cancelled = pending.nopes % 2 === 1;
  const holds = (type: CardType | null) => view.hand.some((card) => card.type === type);
  // A triple asking for a card it does not hold costs it nothing.
  // "Feed the Dead" costs the living a card each; the dead player it names only gains.
  const hurtsMe = pending.type === "feed-dead"
    ? me.alive && me.handCount > 0
    : (pending.targetId === view.meId && (pending.combo !== "triple" || holds(pending.named)))
      || ((pending.type === "attack" || pending.type === "attack-dead") && nextAliveAfter(view, pending.actorId) === view.meId);
  // Under its own "I'll Take That" the Cat would come back to it from their draw, so they are welcome to get away.
  // It is the player on turn who draws, whoever played the card.
  const boomerang = knowsTakeThat(view.meId, seed) && !view.public.implodingOnTop && view.public.players[view.public.currentPlayerIndex]!.takeThat?.by === view.meId;
  // It knows a bomb is on top: whoever tries to get out of drawing it, or to move it away, is stopped.
  const trap = !boomerang && (view.public.implodingOnTop || lethal(knownTop(view)[0])) && (["skip", "super-skip", "reverse", "attack", "targeted-attack", "draw-bottom", "shuffle", "swap-ends", "garbage", "bury", "potluck", "attack-dead", "dig-deeper", "shuffle-now", "grave-robber"] as (CardType | null)[]).includes(pending.type);
  const wanted = pending.actorId === view.meId ? cancelled : !cancelled && (hurtsMe || trap);
  const must = trap || (hurtsMe && (pending.named === "defuse" || pending.named === "zombie"));
  if (!wanted || (!must && die(view, seed, `nope${pending.id}.${pending.nopes}`, 10) >= 6)) return null;
  return { type: "nope", cardId: nope.id, playId: pending.id, nopes: pending.nopes };
}

function takeTurn(view: ExplodingCatView, seed: string): ExplodingCatMove {
  const table = view.public;
  const opponents = table.players.filter((player) => player.alive && player.id !== view.meId);
  // Turning a card over blind mostly wastes it, and drawing is what ends the curse.
  if (view.blind) return { type: "draw" };
  const withCards = [...opponents].filter((player) => player.handCount > 0).sort((a, b) => b.handCount - a.handCount);
  const victim = withCards[0]?.id;
  const find = (type: CardType) => view.hand.find((card) => card.type === type);
  const me = table.players.find((player) => player.id === view.meId)!;
  const play = (type: CardType, choice: { targetId?: string } = {}): ExplodingCatMove | null => {
    const card = cardFor(view, type);
    return card ? { type: "play", cardId: card.id, ...choice } : null;
  };
  const dead = table.players.filter((player) => !player.alive).sort((a, b) => a.handCount - b.handCount);
  // What "Clairvoyance" showed holds only while nothing but Nopes has happened since.
  const sight = view.sight && view.sight.count === table.drawPileCount && !table.log.some((event) => event.seq > view.sight!.seq && event.kind !== "nope") ? view.sight : null;

  const known = knownTop(view);
  const top = known[0];
  const held = view.hand.filter((card) => card.type === "bomb").length;
  // With a free Streaking Cat the next Exploding Cat is simply kept.
  const hides = held === 0 && !!find("streaking");
  // The next card is known to be harmless: take it before anything changes the pile.
  if (top && !table.implodingOnTop && (!lethal(top) || (hides && top.type === "bomb"))) return { type: "draw" };
  // Under "I'll Take That" whatever it draws goes to somebody else, an Exploding Cat included.
  const knows = knowsTakeThat(view.meId, seed);
  if (knows && me.takeThat && !table.implodingOnTop && top?.type !== "imploding") return { type: "draw" };
  // Somebody else slipped Cats back with a Zombie Kitten: look where before drawing.
  const foresee = !top && !sight && view.foreseeable ? play("clairvoyance") : null;
  if (foresee) return foresee;
  const suspect = suspects(view);
  // A face-up Imploding Cat on top is plain to see; one further down is not the next draw.
  const bombOnTop = table.implodingOnTop || (top ? lethal(top) : (sight ? sight.positions.includes(0) || (suspect.hidden > sight.positions.length && suspect.top) : suspect.top) && !hides);
  const bombsSeen = held + view.marked.filter((item) => item.playerId !== view.meId && item.card.type === "bomb").length;
  const risk = hides ? 0 : dangerPercent(bombsInPile(table, bombsSeen), table.drawPileCount - (table.implodingFaceUp ? 1 : 0));
  if (bombOnTop || (!top && risk >= 25)) {
    // The one card not seen is the Imploding Cat when it is still in the game and not among the others.
    // Only with a single one: several say nothing about which card is which.
    const unseenImploding = implodingCats(table, table.players.length) === 1 && known.length === table.drawPileCount - 1 && !known.some((card) => card.type === "imploding")
      && !table.players.some((player) => player.bomb?.type === "imploding");
    // The last known card is the bottom one only when the whole pile is known.
    const bombBelow = known.length >= table.drawPileCount ? lethal(known.at(-1)) : unseenImploding ? table.implodingFaceUp : suspect.bottom;
    const wild = bombOnTop ? find("gold-charm") : undefined;
    const escape = (top || table.implodingOnTop ? null : (play("see-3") ?? play("see-5") ?? play("alter-3") ?? play("alter-5") ?? play("alter-now") ?? play("share-future") ?? play("reveal-3")))
      ?? (table.turnsOwed > 1 ? play("super-skip") : null) ?? play("skip") ?? play("reverse") ?? play("attack") ?? play("targeted-attack", { targetId: opponents[0]!.id }) ?? play("super-skip") ?? (dead.length > 0 ? play("attack-dead") : null) ?? (me.takeThat ? null : play("bury")) ?? play("dig-deeper")
      ?? (bombOnTop ? (play("shuffle") ?? play("shuffle-now") ?? (bombBelow ? null : (play("swap-ends") ?? play("draw-bottom") ?? play("raising-heck")))) : null)
      ?? (wild ? ({ type: "play", cardId: wild.id, as: "attack" } as const) : null);
    if (escape) return escape;
  }

  // "Catomic Bomb" with one turn left hands every Cat to the next player.
  if (table.turnsOwed === 1 && trapDepth(view, seed) === 0 && bombsInPile(table, bombsSeen) > 0 && die(view, seed, "catomic", 2) === 0) {
    const catomic = play("catomic");
    if (catomic) return catomic;
  }
  // Zombie Kittens: thin the others' hands into a dead one's, or take a card out of the dead's reach.
  if (dead.length > 0 && die(view, seed, "feed", 4) === 0) {
    const feed = play("feed-dead", { targetId: dead[0]!.id });
    if (feed) return feed;
  }
  if (dead.some((player) => player.handCount > 0) && die(view, seed, "rob", 4) === 0) {
    const rob = play("grave-robber");
    if (rob) return rob;
  }
  if (die(view, seed, "curse", 3) === 0) {
    const foe = opponents[die(view, seed, "cursed", opponents.length)]!;
    const curse = foe.cursed ? null : play("curse", { targetId: foe.id });
    if (curse) return curse;
    const unmarked = withCards.find((player) => player.handCount > view.marked.filter((item) => item.playerId === player.id).length);
    const mark = unmarked ? play("mark", { targetId: unmarked.id }) : null;
    if (mark) return mark;
  }
  if (die(view, seed, "garbage", 4) === 0) {
    const garbage = play("garbage");
    if (garbage) return garbage;
  }
  // Both Kittens face up (after a revival): the owner of one plays it on the other.
  const facing = me.barking ? opponents.find((player) => player.barking) : undefined;
  if (facing) return { type: "play", cardId: me.barking!.id, targetId: facing.id };
  // Barking pack. A Kitten is aimed when it can be, and otherwise set down to wait for its partner.
  const kitten = find("barking");
  if (kitten && die(view, seed, "bark", 2) === 0) {
    const pair = !!me.barking || view.hand.filter((card) => card.type === "barking").length > 1;
    return { type: "play", cardId: kitten.id, ...(pair && { targetId: opponents[die(view, seed, "barked", opponents.length)]!.id }) };
  }
  if (!table.stash?.ownerId && table.stash?.count) {
    const tower = play("tower");
    if (tower) return tower;
  }
  // "I'll Take That" sends a drawn Exploding Cat on to whoever set it, so a bot that knows better sets it neither while
  // a Cat it put back is still in the pile nor on somebody whose draws may reach a Cat it knows or suspects. With a
  // free Streaking Cat the Cat is simply kept.
  const catOnTop = !top && bombOnTop && !table.implodingOnTop;
  const mayDrawCat = (targetId: string) => {
    // Its own owed draws, then one for each seat up to the target's. Skips on the way only bring the Cat closer.
    let reach = table.turnsOwed;
    for (let id = nextAliveAfter(view, view.meId); id && id !== targetId && id !== view.meId; id = nextAliveAfter(view, id)) reach += 1;
    return catOnTop || known.slice(0, reach + 1).some((card) => card.type === "bomb") || !!sight?.positions.some((position) => position <= reach);
  };
  const open = opponents.filter((player) => !player.takeThat && (!knows || hides || (!suspect.own && !mayDrawCat(player.id))));
  if (open.length > 0 && die(view, seed, "take", 3) === 0) {
    const trap = play("take-that", { targetId: open[die(view, seed, "trapped", open.length)]!.id });
    if (trap) return trap;
  }
  if (die(view, seed, "potluck", 5) === 0) {
    const potluck = play("potluck");
    if (potluck) return potluck;
  }
  // Three own draws are only worth it while the pile is fairly safe.
  if (risk < 10 && die(view, seed, "personal", 8) === 0) {
    const personal = play("personal-attack");
    if (personal) return personal;
  }
  const cats = view.hand.filter((card) => CARDS[card.type].timing === "combo");
  const wild = cats.filter((card) => card.type === "cat-feral");
  // The Godcat is worth going after: a pair on its holder picks it by its back, three times out of four.
  // Not while it holds the Godcat itself: the public trail can be behind.
  const keeper = find("gold-charm") ? undefined : withCards.find((player) => player.id === charmHolder(table));
  if (keeper && die(view, seed, "hunt", 4) !== 0) {
    for (const card of cats) {
      const same = card.type === "cat-feral" ? wild : [...cats.filter((other) => other.type === card.type), ...wild];
      if (same.length >= 2) return { type: "combo", cardIds: same.slice(0, 2).map((other) => other.id), targetId: keeper.id };
    }
  }
  if (victim && die(view, seed, "steal", 3) === 0) {
    for (const card of cats) {
      const same = card.type === "cat-feral" ? wild : [...cats.filter((other) => other.type === card.type), ...wild];
      if (same.length >= 3) return { type: "combo", cardIds: same.slice(0, 3).map((other) => other.id), targetId: victim, named: (["zombie", "defuse", "nope", "skip"] as const).find((type) => inDeck(table, type)) ?? card.type };
      if (same.length === 2) return { type: "combo", cardIds: same.map((other) => other.id), targetId: victim };
    }
    const favor = play("favor", { targetId: victim });
    if (favor) return favor;
  }

  const lost = table.discardPile.find((card) => card.type === "defuse" || card.type === "zombie");
  if (lost && !find("defuse") && !find("zombie")) {
    // One of each cat title, then Feral Cats to fill the gaps. The gold charm is worth more in the hand.
    const five = [...new Map(cats.filter((card) => card.type !== "cat-feral").map((card) => [card.type, card])).values(), ...cats.filter((card) => card.type === "cat-feral")];
    if (five.length >= 5) return { type: "combo", cardIds: five.slice(0, 5).map((card) => card.id), discardId: lost.id };
  }
  if (die(view, seed, "duel", 4) === 0 && table.playmat.length === 2) {
    const armageddon = play("armageddon", { targetId: opponents[die(view, seed, "foe", opponents.length)]!.id });
    if (armageddon) return armageddon;
  }
  return { type: "draw" };
}

/**
 * How much deeper a Cat must go when the next draw after this seat's own lies under its own "I'll Take That" (one put
 * there comes back). With nobody else in between the draw after the trapped one is this seat's again, so two deeper.
 */
function trapDepth(view: ExplodingCatView, seed: string): number {
  const { players, currentPlayerIndex, turnsOwed } = view.public;
  const mine = isCurrent(view);
  const next = mine ? nextAliveAfter(view, view.meId)! : players[currentPlayerIndex]!.id;
  if (!knowsTakeThat(view.meId, seed) || players.find((player) => player.id === next)?.takeThat?.by !== view.meId) return 0;
  return nextAliveAfter(view, next) === view.meId && (mine || turnsOwed === 1) ? 2 : 1;
}

/**
 * "Alter the Future": safe cards on top for the turns it owes, then the bombs, so it just draws and the next player
 * meets the first one. No Skip or Attack is spent. With too few safe cards it draws those and gets out later.
 * Off turn ("Alter the Future Now") the turns owed are another player's, so the bombs go straight to them.
 * Now and then (one time in three) a bot with a Skip and one turn owed leaves the bombs on top instead and skips,
 * unless a free Streaking Cat would have it keep the Exploding Cat there rather than skip.
 */
function arrangeTop(view: ExplodingCatView, seed: string): string[] {
  const safe = view.peek!.filter((card) => !lethal(card));
  const bombs = view.peek!.filter(lethal);
  const depth = trapDepth(view, seed);
  const keeps = bombs[0]?.type === "bomb" && view.hand.some((card) => card.type === "streaking") && !view.hand.some((card) => card.type === "bomb");
  const skips = bombs.length > 0 && !keeps && isCurrent(view) && view.public.turnsOwed === 1 && depth === 0 && (!!cardFor(view, "skip") || (!!cardFor(view, "super-skip") && (["reverse", "attack", "targeted-attack"] as const).every((type) => !cardFor(view, type)))) && die(view, seed, "alter-skip", 3) === 0;
  // One safe card or two more when a Cat would come back through its own trap: the trapped draw then takes a safe one.
  const owed = skips ? 0 : (isCurrent(view) ? view.public.turnsOwed : 0) + (bombs.some((card) => card.type === "bomb") ? depth : 0);
  return [...safe.slice(0, owed), ...bombs, ...safe.slice(owed)].map((card) => card.id);
}

/**
 * Where the defused bomb goes. The turns it still owes draw from the top, so never above those: mostly the next
 * player's first draw, sometimes the very bottom (for whoever draws from there), sometimes anywhere in between.
 */
function hideBomb(view: ExplodingCatView, seed: string): number {
  const { drawPileCount: count, turnsOwed, danger, players, currentPlayerIndex } = view.public;
  // A Cat that went off from the hand ended no turn: on its own turn every owed draw is still to come.
  const stillOwed = danger?.source === "bomb" && danger.fromHand && players[currentPlayerIndex]!.id === view.meId;
  // Under its own "I'll Take That" the next player's first draw comes back, so a Cat goes deeper.
  const depth = danger?.source === "bomb" && danger.bomb.type === "bomb" ? trapDepth(view, seed) : 0;
  // Off turn under its own trap the turns owed are the trapped player's: only the trapped draws are skipped.
  const mine = players[currentPlayerIndex]!.id !== view.meId && depth ? 0 : turnsOwed - (stillOwed ? 0 : 1);
  const first = Math.min(mine + depth, count);
  const roll = die(view, seed, "gap", 10);
  return roll < 6 ? first : roll < 8 ? count : first + die(view, seed, "where", count - first + 1);
}

/**
 * A dead seat between actions (Zombie Kittens): it asks for cards to come back with, and now and then shuffles.
 * Blind (cursed) it sits still.
 */
function haunt(view: ExplodingCatView, seed: string): ExplodingCatMove | null {
  const feed = view.hand.find((card) => card.type === "feed-dead");
  if (feed && view.public.players.some((player) => player.alive && player.handCount > 0)) return { type: "play", cardId: feed.id, targetId: view.meId };
  const shuffle = view.hand.find((card) => card.type === "shuffle-now");
  return shuffle && die(view, seed, "haunt", 4) === 0 ? { type: "play", cardId: shuffle.id } : null;
}

/** The bot's move for the seat in `view`, or null when it has nothing to do (the window or the clock then runs out). */
export function chooseBotMove(view: ExplodingCatView, seed = "", playedDead = false): ExplodingCatMove | null {
  const table = view.public;
  const me = table.players.find((player) => player.id === view.meId)!;
  if (table.phase === "pending") {
    const { id, nopes, actorId, lastNoperId } = table.pending!;
    const asked = inDeck(table, "nope") && !view.passed && (lastNoperId ?? actorId) !== view.meId && (me.alive || table.zombie)
      && (view.blind ? view.blind.length > 0 : !!cardFor(view, "nope"));
    return answer(view, seed) ?? (asked ? { type: "nope-pass", playId: id, nopes } : null);
  }
  /** A face-down card while cursed, else the one it can best do without. */
  const giveAway = () => (view.blind ? view.blind[die(view, seed, "blind", view.blind.length)]!.id : spare(view.hand).id);
  if (table.phase === "garbage") {
    if (!table.garbage!.waiting.includes(view.meId)) return null;
    // "Feed the Dead" takes no Exploding Cat.
    const cardId = table.pending!.type === "feed-dead" && !view.blind ? spare(view.hand.filter((card) => card.type !== "bomb")).id : giveAway();
    return { type: "garbage", cardId, playId: table.pending!.id };
  }
  if (table.phase === "turn" && !me.alive) return table.zombie ? haunt(view, seed) : null;
  if (view.waitingOnId !== view.meId) return null;
  switch (table.phase) {
    case "turn":
      return takeTurn(view, seed);
    case "pick":
      // The gold charm shows by its back.
      // A marked card is chosen on its face: a Defuse or the Streaking Cat for preference, never an Exploding Cat.
      {
        const { charmAt, count, marked } = view.pick!;
        const wanted = marked.find((item) => item.type === "defuse" || item.type === "zombie" || item.type === "streaking");
        const safe = Array.from({ length: count }, (_, index) => index).filter((index) => !marked.some((item) => item.index === index && item.type === "bomb"));
        return { type: "pick-card", index: charmAt ?? wanted?.index ?? safe[die(view, seed, "pick", safe.length)] ?? 0 };
      }
    case "favor":
      return { type: "give", cardId: giveAway() };
    case "alter":
      return { type: "reorder", cardIds: arrangeTop(view, seed) };
    case "heck":
      return { type: "place-held", choice: "keep" };
    case "duel-place":
      return { type: "place-charms", keep: die(view, seed, "keep", 2) === 0 ? "gold-charm" : "burnt-charm" };
    case "duel-swap":
      return { type: "answer-duel", swap: die(view, seed, "swap", 2) === 0 };
    case "defuse": {
      if (view.blind) return { type: "defuse", cardId: giveAway() };
      const card = view.hand.find((other) => other.type === "defuse") ?? view.hand.find((other) => other.type === "gold-charm") ?? cardFor(view, "zombie");
      return card && !playsDead(view, seed, playedDead) ? { type: "defuse", cardId: card.id } : { type: "give-up" };
    }
    case "revive": {
      // The one with the fewest cards is the least trouble.
      const [back] = table.players.filter((player) => !player.alive).sort((a, b) => a.handCount - b.handCount);
      return { type: "revive", targetId: back!.id };
    }
    case "dig":
      return { type: "dig", choice: lethal(view.peek?.[0]) ? "deeper" : "keep" };
    case "reinsert":
      return { type: "reinsert", position: hideBomb(view, seed) };
    case "bury": {
      // A Cat goes under the turns this seat still owes, so it is the next player's first draw.
      const count = table.drawPileCount;
      const owed = Math.min(table.turnsOwed - 1 + (view.held?.type === "bomb" ? trapDepth(view, seed) : 0), count);
      return { type: "bury", position: lethal(view.held ?? undefined) ? owed : die(view, seed, "bury", count + 1) };
    }
    default:
      // "target": a bot always names its target with the play, so there is nothing of its own to finish.
      return null;
  }
}
