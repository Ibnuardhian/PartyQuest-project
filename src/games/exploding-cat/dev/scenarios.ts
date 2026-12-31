import { mustAct, skipTime, type AdapterSandbox, type DevScenario } from "@/dev/adapter-sandbox";
import type { Card, CardType } from "@/games/exploding-cat/cards";
import { syncTable, type GameState } from "@/games/exploding-cat/engine/engine";

/**
 * Ready-made situations for `/dev`. Cards are only moved (draw pile, unused box, hands, discard), never made up,
 * and the plays themselves go through the adapter, so every state is one the rules can produce.
 */

/** Scenario decisions wait this long, so a tester is not racing the 5 second Nope window. */
const PATIENCE_MS = 10 * 60_000;

/** Changes the engine state and keeps the public copy and its counts in step. */
function rig(sandbox: AdapterSandbox, change: (game: GameState) => void): AdapterSandbox {
  const secretState = structuredClone(sandbox.secretState) as { game: GameState; names: Record<string, string> };
  const { game } = secretState;
  change(game);
  syncTable(game);
  const publicState = { ...game.public, names: secretState.names };
  return { ...sandbox, secretState, publicState: publicState as unknown as AdapterSandbox["publicState"] };
}

const patient = (sandbox: AdapterSandbox) => rig(sandbox, (game) => {
  game.public.deadline = Date.now() + sandbox.clockOffset + PATIENCE_MS;
});

const seat = (sandbox: AdapterSandbox, index: number) => (sandbox.secretState as { game: GameState }).game.public.players[index]!.id;

/** Moves one card that fits into the player's hand: from the draw pile, else the unused box, else another hand. */
function give(game: GameState, playerId: string, fits: (card: Card) => boolean) {
  const { drawPile, removed, hands, stash = [] } = game.secret;
  const others = Object.entries(hands).filter(([id]) => id !== playerId).map(([, hand]) => hand);
  for (const pile of [drawPile, removed, stash, ...others]) {
    const index = pile.findIndex(fits);
    if (index >= 0) {
      hands[playerId]!.push(...pile.splice(index, 1));
      return;
    }
  }
  throw new Error("Kartu yang dibutuhkan tidak ada di edisi ini.");
}

/** Ends with the player holding these titles (as many of each as listed); a dealt copy counts. */
const giveTypes = (game: GameState, playerId: string, types: readonly CardType[]) => {
  types.forEach((type, index) => {
    const wanted = types.slice(0, index + 1).filter((other) => other === type).length;
    if (game.secret.hands[playerId]!.filter((card) => card.type === type).length < wanted) give(game, playerId, (card) => card.type === type);
  });
};

/** The first seat is on turn and holds these cards. */
function holding(fresh: AdapterSandbox, types: readonly CardType[], also?: (game: GameState, me: string) => void) {
  const me = seat(fresh, 0);
  const sandbox = rig(fresh, (game) => {
    giveTypes(game, me, types);
    also?.(game, me);
  });
  return { sandbox: patient(sandbox), viewerId: me };
}

/** The second seat is on turn and has just played `type`; the first seat (the viewer) is the one answering. */
function answering(fresh: AdapterSandbox, type: CardType, mine: readonly CardType[], choice: { targetId?: string } = {}) {
  const me = seat(fresh, 0);
  const actor = seat(fresh, 1);
  let cardId = "";
  const ready = rig(fresh, (game) => {
    giveTypes(game, me, mine);
    giveTypes(game, actor, [type]);
    game.public.currentPlayerIndex = 1;
    cardId = game.secret.hands[actor]!.findLast((card) => card.type === type)!.id;
  });
  return { sandbox: mustAct(ready, actor, { type: "play", actionId: "skenario", cardId, ...choice }), viewerId: me };
}

/** Lets the Nope window close, so the play takes effect. */
const resolved = (sandbox: AdapterSandbox) => skipTime(sandbox, (sandbox.settings as { nopeSeconds: number }).nopeSeconds + 2);

/** Every edition has a different card list; Party Pack has all the cards most of these situations use. */
const scenario = (name: string, build: DevScenario["build"]): DevScenario => ({ name, settings: { profile: "party-pack", imploding: false }, build });

/** Armageddon is in Good vs Evil only, which seats at most five. */
const armageddon = (name: string, build: DevScenario["build"]): DevScenario => ({ name, players: 4, settings: { profile: "good-vs-evil", imploding: false }, build });

/** With the Imploding pack on; Party Pack, so any table size fits. */
const imploding = (name: string, build: DevScenario["build"]): DevScenario => ({ name, settings: { profile: "party-pack", imploding: true }, build });

/** With the Streaking pack on. */
const streaking = (name: string, build: DevScenario["build"]): DevScenario => ({ name, settings: { profile: "party-pack", imploding: false, streaking: true }, build });

/** With the Barking pack on. */
const barking = (name: string, build: DevScenario["build"]): DevScenario => ({ name, settings: { profile: "party-pack", imploding: false, streaking: false, barking: true }, build });

/** Zombie Kittens seats five at most; four leaves every expansion card in. */
const zombie = (name: string, build: DevScenario["build"]): DevScenario => ({ name, players: 4, settings: { profile: "party-pack", imploding: false, streaking: false, barking: false, zombie: true }, build });

/** Recipes for Disaster: the one recipe with several Imploding Cats and no Defuse. */
const blackHole = (name: string, build: DevScenario["build"]): DevScenario => ({ name, players: 4, settings: { profile: "recipes", recipe: "black-hole", imploding: false, streaking: false, barking: false, zombie: false }, build });

/** Recipes for Disaster with a host's own deck: all Imploding and Exploding Cats mixed, no Nope. */
const ownDeck = (name: string, build: DevScenario["build"]): DevScenario => ({ name, players: 4, settings: { profile: "recipes", recipe: "custom", custom: { hand: 5, defuse: true, spareDefuses: 1, implodingCats: 1, cards: { skip: 4, attack: 4, "see-3": 4, streaking: 1, "cat-zombie": 4, "cat-feral": 4, reverse: 3 } }, imploding: false, streaking: false, barking: false, zombie: false }, build });

/** The player at `index` draws a Cat with nothing to save them, through the adapter; the turn moves on. */
function killed(fresh: AdapterSandbox, index: number): AdapterSandbox {
  const id = seat(fresh, index);
  const ready = rig(fresh, (game) => {
    const hand = game.secret.hands[id]!;
    game.secret.removed.push(...hand.filter((card) => card.type === "zombie"));
    game.secret.hands[id] = hand.filter((card) => card.type !== "zombie");
    const [bomb] = game.secret.drawPile.splice(game.secret.drawPile.findIndex((card) => card.type === "bomb"), 1);
    game.secret.drawPile.unshift(bomb!);
    game.public.currentPlayerIndex = index;
  });
  return mustAct(ready, id, { type: "draw", actionId: `skenario-gugur-${index}` });
}

/** The second seat is out, and the viewer is on turn holding these cards. */
function withDead(fresh: AdapterSandbox, types: readonly CardType[]) {
  const dead = killed(fresh, 1);
  return holding(rig(dead, (game) => { game.public.currentPlayerIndex = 0; }), types);
}

/** Moves the Imploding Cat to the top of the draw pile. */
function implodingToTop(game: GameState, faceUp: boolean) {
  const [card] = game.secret.drawPile.splice(game.secret.drawPile.findIndex((other) => other.type === "imploding"), 1);
  game.secret.drawPile.unshift(faceUp ? { ...card!, faceUp } : card!);
}

/** `actor` (seat 0 or 1) is on turn and has played Armageddon on the other of the two; the viewer is seat 0. */
function duel(fresh: AdapterSandbox, actor: 0 | 1) {
  const actorId = seat(fresh, actor);
  let cardId = "";
  const ready = rig(fresh, (game) => {
    giveTypes(game, actorId, ["armageddon"]);
    game.public.currentPlayerIndex = actor;
    cardId = game.secret.hands[actorId]!.findLast((card) => card.type === "armageddon")!.id;
  });
  const played = mustAct(ready, actorId, { type: "play", actionId: "skenario", cardId, targetId: seat(fresh, 1 - actor) });
  return { sandbox: patient(resolved(played)), viewerId: seat(fresh, 0) };
}

/** Sidebar headings: the first pattern that matches the scenario's name wins; the rest are about cards in hand. */
const GROUPS: Array<[string, RegExp]> = [
  ["Imploding", /^(Imploding|Reverse|Black Hole)/],
  ["Streaking", /^Streaking/],
  ["Barking", /^Barking/],
  ["Zombie", /^Zombie/],
  ["Good vs Evil", /^(Armageddon|Reveal)/],
  ["Recipes", /^Recipes/],
  ["Serangan dan Nope", /Nope|Attack|Diserang/],
  ["Kombo dan minta kartu", /Kucing|curian|5 kartu|Favor/],
  ["Bom dan akhir game", /bom|Selipkan/],
];

const situations: DevScenario[] = [
  scenario("See the Future di tangan", (fresh) => holding(fresh, ["see-3"])),
  scenario("Alter the Future di tangan", (fresh) => holding(fresh, ["alter-3"])),
  scenario("Modal Alter terbuka", (fresh) => {
    const { sandbox, viewerId } = holding(fresh, ["alter-3"]);
    const cardId = (sandbox.secretState as { game: GameState }).game.secret.hands[viewerId]!.findLast((card) => card.type === "alter-3")!.id;
    return { sandbox: patient(resolved(mustAct(sandbox, viewerId, { type: "play", actionId: "skenario", cardId }))), viewerId };
  }),
  scenario("Kucing kembar 2 (curi)", (fresh) => holding(fresh, ["cat-taco", "cat-taco"])),
  scenario("Pilih kartu curian", (fresh) => {
    const { sandbox, viewerId } = holding(fresh, ["cat-taco", "cat-taco"]);
    const cardIds = (sandbox.secretState as { game: GameState }).game.secret.hands[viewerId]!.filter((card) => card.type === "cat-taco").slice(-2).map((card) => card.id);
    return { sandbox: patient(resolved(mustAct(sandbox, viewerId, { type: "combo", actionId: "skenario", cardIds, targetId: seat(fresh, 1) }))), viewerId };
  }),
  scenario("Kucing kembar 3", (fresh) => holding(fresh, ["cat-melon", "cat-melon", "cat-melon"])),
  scenario("5 kartu berbeda + buangan", (fresh) => holding(fresh, ["cat-taco", "cat-melon", "cat-potato", "cat-beard", "cat-rainbow"], (game) => {
    for (const type of ["see-3", "attack", "nope"] as const) {
      const index = game.secret.drawPile.findIndex((card) => card.type === type);
      if (index >= 0) game.public.discardPile.push(...game.secret.drawPile.splice(index, 1));
    }
    // A short draw pile may hold none of those; the combo still needs something to take.
    if (game.public.discardPile.length === 0) game.public.discardPile.push(...game.secret.drawPile.splice(game.secret.drawPile.findIndex((card) => card.type !== "bomb"), 1));
  })),
  scenario("Favor di tangan", (fresh) => holding(fresh, ["favor"])),
  scenario("Diminta Favor", (fresh) => {
    const { sandbox, viewerId } = answering(fresh, "favor", [], { targetId: seat(fresh, 0) });
    return { sandbox: patient(resolved(sandbox)), viewerId };
  }),
  scenario("Diserang, bisa Nope", (fresh) => {
    const { sandbox, viewerId } = answering(fresh, "targeted-attack", ["nope"], { targetId: seat(fresh, 0) });
    return { sandbox: patient(sandbox), viewerId };
  }),
  scenario("Jendela Nope (bisa Nope)", (fresh) => {
    const { sandbox, viewerId } = answering(fresh, "skip", ["nope"]);
    return { sandbox: patient(sandbox), viewerId };
  }),
  scenario("Tarik bom, punya Defuse", (fresh) => {
    const me = seat(fresh, 0);
    const ready = rig(fresh, (game) => {
      if (!game.secret.hands[me]!.some((card) => card.type === "defuse")) giveTypes(game, me, ["defuse"]);
      const [bomb] = game.secret.drawPile.splice(game.secret.drawPile.findIndex((card) => card.type === "bomb"), 1);
      game.secret.drawPile.unshift(bomb!);
    });
    return { sandbox: patient(mustAct(ready, me, { type: "draw", actionId: "skenario" })), viewerId: me };
  }),
  scenario("Tangan 20 kartu", (fresh) => holding(fresh, [], (game, me) => {
    const plain = (card: Card) => !["bomb", "defuse", "gold-charm", "burnt-charm"].includes(card.type);
    while (game.secret.hands[me]!.length < 20) give(game, me, plain);
  })),
  scenario("Akhir game, bom padat", (fresh) => holding(fresh, [], (game) => {
    const bombs = game.secret.drawPile.filter((card) => card.type === "bomb");
    const rest = game.secret.drawPile.filter((card) => card.type !== "bomb");
    const kept = rest.splice(0, Math.max(1, Math.floor(bombs.length / 2)));
    game.public.discardPile.push(...rest);
    // One safe card on top, so the first draw is not already a bomb.
    game.secret.drawPile = [...kept, ...bombs];
  })),
  scenario("Targeted Attack di tangan", (fresh) => holding(fresh, ["targeted-attack"])),
  scenario("Diserang, 6 kali tarik", (fresh) => holding(fresh, [], (game) => {
    game.public.turnsOwed = 6;
    game.public.attacked = true;
    // The attack itself in the public log, so the screen can say who and with what.
    const seq = (game.public.log.at(-1)?.seq ?? 0) + 1;
    game.public.log = [...game.public.log, { seq, kind: "play", playerId: game.public.players[1]!.id, cards: ["targeted-attack"], targetId: game.public.players[game.public.currentPlayerIndex]!.id }];
  })),
  scenario("Selipkan Exploding Cat", (fresh) => {
    const me = seat(fresh, 0);
    const ready = rig(fresh, (game) => {
      if (!game.secret.hands[me]!.some((card) => card.type === "defuse")) giveTypes(game, me, ["defuse"]);
      const [bomb] = game.secret.drawPile.splice(game.secret.drawPile.findIndex((card) => card.type === "bomb"), 1);
      game.secret.drawPile.unshift(bomb!);
    });
    const drawn = mustAct(ready, me, { type: "draw", actionId: "skenario" });
    const cardId = (drawn.secretState as { game: GameState }).game.secret.hands[me]!.find((card) => card.type === "defuse")!.id;
    return { sandbox: patient(mustAct(drawn, me, { type: "defuse", actionId: "skenario-2", cardId })), viewerId: me };
  }),
  imploding("Imploding: tarikan pertama", (fresh) => {
    const me = seat(fresh, 0);
    const ready = rig(fresh, (game) => implodingToTop(game, false));
    return { sandbox: patient(mustAct(ready, me, { type: "draw", actionId: "skenario" })), viewerId: me };
  }),
  imploding("Imploding terbuka di atas", (fresh) => holding(fresh, ["skip", "reverse"], (game) => implodingToTop(game, true))),
  imploding("Reverse di tangan", (fresh) => holding(fresh, ["reverse"])),
  streaking("Streaking: menyimpan Exploding Cat", (fresh) => holding(fresh, ["streaking", "bomb", "favor"])),
  streaking("Streaking: kamu terkutuk", (fresh) => holding(fresh, ["skip", "defuse"], (game, me) => {
    game.public.players.find((player) => player.id === me)!.cursed = true;
  })),
  streaking("Streaking: kartu bertanda", (fresh) => holding(fresh, ["cat-taco", "cat-taco", "mark"], (game, me) => {
    game.secret.hands[me]![0]!.marked = true;
    game.secret.hands[game.public.players[1]!.id]![0]!.marked = true;
  })),
  streaking("Streaking: Garbage Collection", (fresh) => {
    const { sandbox, viewerId } = holding(fresh, ["garbage"]);
    const cardId = (sandbox.secretState as { game: GameState }).game.secret.hands[viewerId]!.findLast((card) => card.type === "garbage")!.id;
    return { sandbox: patient(resolved(mustAct(sandbox, viewerId, { type: "play", actionId: "skenario", cardId }))), viewerId };
  }),
  streaking("Streaking: Alter 5 di tangan", (fresh) => holding(fresh, ["alter-5", "see-5", "catomic", "curse", "swap-ends", "super-skip"])),
  scenario("Tangan kosong (tarik otomatis)", (fresh) => {
    const me = seat(fresh, 0);
    return { sandbox: rig(fresh, (game) => { game.secret.drawPile.push(...game.secret.hands[me]!.splice(0)); }), viewerId: me };
  }),
  barking("Barking: kartu baru di tangan", (fresh) => holding(fresh, ["bury", "personal-attack", "share-future", "tower", "take-that", "potluck", "alter-now"])),
  barking("Barking: dua Kitten di tangan", (fresh) => holding(fresh, ["barking", "barking"])),
  barking("Barking: diserang Kitten", (fresh) => {
    const me = seat(fresh, 0);
    const actor = seat(fresh, 1);
    let cardId = "";
    const ready = rig(fresh, (game) => {
      // Both Kittens are placed by hand: `give` could take the second one back out of the first hand.
      const { drawPile, removed, hands, stash = [] } = game.secret;
      const kittens = [drawPile, removed, stash, ...Object.values(hands)].flatMap((pile) => {
        const found = pile.filter((card) => card.type === "barking");
        for (const card of found) pile.splice(pile.indexOf(card), 1);
        return found;
      });
      hands[me]!.push(kittens[0]!);
      hands[actor]!.push(kittens[1]!);
      game.public.currentPlayerIndex = 1;
      cardId = game.secret.hands[actor]!.findLast((card) => card.type === "barking")!.id;
    });
    return { sandbox: patient(mustAct(ready, actor, { type: "play", actionId: "skenario", cardId })), viewerId: me };
  }),
  ownDeck("Recipes: dek buatan sendiri", (fresh) => ({ sandbox: fresh, viewerId: seat(fresh, 0) })),
  blackHole("Black Hole: Imploding terbuka di atas", (fresh) => holding(fresh, ["skip", "reverse"], (game) => implodingToTop(game, true))),
  zombie("Zombie: pilih yang dihidupkan", (fresh) => {
    const { sandbox, viewerId } = withDead(fresh, ["zombie"]);
    const ready = rig(sandbox, (game) => {
      const [bomb] = game.secret.drawPile.splice(game.secret.drawPile.findIndex((card) => card.type === "bomb"), 1);
      game.secret.drawPile.unshift(bomb!);
    });
    const drawn = mustAct(ready, viewerId, { type: "draw", actionId: "skenario" });
    const cardId = (drawn.secretState as { game: GameState }).game.secret.hands[viewerId]!.find((card) => card.type === "zombie")!.id;
    return { sandbox: patient(mustAct(drawn, viewerId, { type: "defuse", actionId: "skenario-2", cardId })), viewerId };
  }),
  zombie("Zombie: kamu gugur, punya kartu NOW", (fresh) => {
    const me = seat(fresh, 0);
    const sandbox = rig(killed(fresh, 0), (game) => giveTypes(game, me, ["shuffle-now", "feed-dead", "clairvoyance", "nope"]));
    return { sandbox: patient(sandbox), viewerId: me };
  }),
  zombie("Zombie: Feed the Dead di tangan", (fresh) => withDead(fresh, ["feed-dead"])),
  zombie("Zombie: Grave Robber di tangan", (fresh) => withDead(fresh, ["grave-robber"])),
  zombie("Zombie: Attack of the Dead di tangan", (fresh) => withDead(fresh, ["attack-dead", "clone"])),
  zombie("Zombie: Dig Deeper", (fresh) => {
    const { sandbox, viewerId } = holding(fresh, ["dig-deeper"]);
    const cardId = (sandbox.secretState as { game: GameState }).game.secret.hands[viewerId]!.findLast((card) => card.type === "dig-deeper")!.id;
    return { sandbox: patient(resolved(mustAct(sandbox, viewerId, { type: "play", actionId: "skenario", cardId }))), viewerId };
  }),
  armageddon("Reveal the Future di tangan", (fresh) => holding(fresh, ["reveal-3"])),
  armageddon("Armageddon di tangan", (fresh) => holding(fresh, ["armageddon"])),
  armageddon("Armageddon: atur kartu", (fresh) => duel(fresh, 0)),
  armageddon("Armageddon: tukar atau tidak", (fresh) => {
    const built = duel(fresh, 1);
    return { ...built, sandbox: patient(mustAct(built.sandbox, seat(fresh, 1), { type: "place-charms", actionId: "skenario-2", keep: "burnt-charm" })) };
  }),
];

export const explodingCatScenarios = situations.map((item) => ({ ...item, group: GROUPS.find(([, pattern]) => pattern.test(item.name))?.[0] ?? "Intip dan tangan" }));
