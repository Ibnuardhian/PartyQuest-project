import { describe, expect, it } from "vitest";
import type { StoredSession } from "@/games/online-game";
import type { CardType, ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatView } from "@/games/exploding-cat/contract";
import { chooseBotMove, knowsTakeThat } from "@/games/exploding-cat/bot";
import { advance, drawCard, placeCharms, playCard, reorderTop, syncTable, type GameState, type LogEvent } from "@/games/exploding-cat/engine/engine";
import { cardId, randomCustomDeck, rig, seeded } from "@/games/exploding-cat/engine/testing";
import { RECIPE_IDS, RECIPES, type CustomDeck, type RecipeChoice } from "@/games/exploding-cat/recipes";
import { explodingCats } from "@/games/exploding-cat/rules";
import { createExplodingCatOnline } from "@/games/exploding-cat/server/online";

const gameOf = (session: StoredSession) => (session.secretState as { game: GameState }).game;

/** Everything a view holds that looks like a card id must be a card this viewer is allowed to see. */
function expectNoLeak(game: GameState, view: ExplodingCatView) {
  const { public: table, secret } = game;
  const me = view.meId;
  const allowed = [
    ...secret.hands[me]!,
    ...table.discardPile,
    ...table.players.flatMap((player) => [...(player.barking ? [player.barking] : []), ...(player.takeThat ? [player.takeThat.card] : [])]),
    ...table.playmat,
    ...table.revealed,
    ...table.players.flatMap((player) => [...(player.bomb ? [player.bomb] : []), ...(player.kittens ?? [])]),
    ...(table.danger?.source === "bomb" ? [table.danger.bomb, ...(table.danger.also ?? [])] : []),
    ...(secret.peek?.playerId === me || secret.peek?.sharedWith === me ? secret.peek!.cards : []),
    ...(secret.recall?.playerId === me ? secret.recall.cards : []),
    // "Mark" turns a card face up.
    ...Object.values(secret.hands).flat().filter((card) => card.marked),
    ...(secret.held && table.pending?.actorId === me ? [secret.held] : []),
    ...(secret.lost?.[me] ? [secret.lost[me].card] : []),
  ].map((card) => card.id);
  if (table.pending?.discardId) allowed.push(table.pending.discardId);
  for (const [, id] of JSON.stringify(view).matchAll(/"(c\d+)"/g)) expect(allowed).toContain(id);
  // A cursed player is sent no card of their own at all.
  if (table.players.find((player) => player.id === me)!.cursed) {
    expect(view.hand).toEqual([]);
    for (const card of secret.hands[me]!) if (!table.revealed.includes(card)) expect(JSON.stringify(view)).not.toContain(`"${card.id}"`);
  }
}

/** A room of bots only, driven the way the view route does it: `advance` on every poll. */
function autoplay(profile: ProfileId, count: number, seed: number, imploding = false, streaking = false, seen?: Set<string>, barking = false, zombie = false, recipe?: RecipeChoice, custom?: CustomDeck) {
  const server = createExplodingCatOnline(seeded(seed));
  const members = Array.from({ length: count }, (_, index) => ({ userId: `bot-${seed}-${index}`, displayName: `Bot ${index}`, isBot: true }));
  const round = server.createRound(members, { ...DEFAULT_SETTINGS, profile, imploding, streaking, barking, zombie, recipe, custom });
  let session: StoredSession = { publicState: round.publicState, secretState: round.secretState, settings: null };
  let now = gameOf(session).public.deadline! - 30_000;
  let moves = 0;
  for (let poll = 0; gameOf(session).public.phase !== "game-over"; poll += 1) {
    expect(poll).toBeLessThan(5000);
    now += 500;
    const next = server.advance(session, now);
    if (!next) continue;
    session = { ...session, ...next };
    moves += 1;
    const game = gameOf(session);
    // A bot that stalls would be moved by the clock instead.
    expect(game.public.log.filter((event) => event.kind === "timeout")).toEqual([]);
    for (const event of game.public.log) {
      seen?.add(event.kind);
      if (event.kind === "play") for (const card of event.cards!) seen?.add(`play:${card}`);
    }
    const { public: table, secret } = game;
    if (table.phase !== "game-over") {
      const inPlay = [...secret.drawPile, ...Object.values(secret.hands).flat(), ...(secret.fuse ?? []).map((item) => item.card), ...(table.danger?.source === "bomb" ? [table.danger.bomb, ...(table.danger.also ?? [])] : []), ...(secret.held ? [secret.held] : [])];
      expect(inPlay.filter((card) => card.type === "bomb").length).toBe(explodingCats(table, count) - table.players.filter((player) => player.bomb?.type === "bomb").length);
      if (table.phase === "turn") expect(secret.drawPile.length).toBeGreaterThan(0);
    }
    for (const member of members) expectNoLeak(game, server.view(session, { userId: member.userId, isHost: false }) as ExplodingCatView);
  }
  const { players, winnerId } = gameOf(session).public;
  expect(players.filter((player) => player.alive).map((player) => player.id)).toEqual([winnerId]);
  return moves;
}

describe("bots play whole games with the Streaking pack", () => {
  const seen = new Set<string>();

  it.each([["original", 2, false], ["original", 5, false], ["party-pack", 3, false], ["party-pack", 10, false], ["original", 6, true], ["party-pack", 2, true], ["party-pack", 10, true]] as const)(
    "%s with %i players (Imploding: %s), 20 seeds, always ends, no stall and no leak", (profile, count, imploding) => {
      for (let seed = 1; seed <= 20; seed += 1) expect(autoplay(profile, count, seed, imploding, true, seen)).toBeGreaterThan(0);
    }, 120_000);

  it("used the new cards along the way", () => {
    expect(["explode", "flip", "mark", "curse", "lift", "garbage", "catomic"].filter((kind) => !seen.has(kind))).toEqual([]);
  });
});

describe("bots play whole games with the Barking pack", () => {
  const seen = new Set<string>();

  it.each([["original", 2, false, false], ["original", 5, false, false], ["party-pack", 3, false, true], ["party-pack", 10, false, false], ["party-pack", 10, true, true]] as const)(
    "%s with %i players (Imploding: %s, Streaking: %s), 20 seeds, always ends, no stall and no leak", (profile, count, imploding, streaking) => {
      for (let seed = 1; seed <= 20; seed += 1) expect(autoplay(profile, count, seed, imploding, streaking, seen, true)).toBeGreaterThan(0);
    }, 180_000);

  it("used the new cards along the way", () => {
    expect(["bark", "barked", "bury", "share", "crown", "stash", "take-that", "potluck"].filter((kind) => !seen.has(kind))).toEqual([]);
  });
});

describe("bots play whole games", () => {
  it.each([["original", 2], ["original", 6], ["party-pack", 3], ["party-pack", 10]] as const)("%s + Imploding with %i players, 10 seeds, no stall and no leak", (profile, count) => {
    for (let seed = 1; seed <= 10; seed += 1) expect(autoplay(profile, count, seed, true)).toBeGreaterThan(0);
  }, 120_000);

  it.each([
    ["original", 2], ["original", 5], ["party-pack", 2], ["party-pack", 5], ["party-pack", 10], ["good-vs-evil", 2], ["good-vs-evil", 5],
  ] as const)("%s with %i players, 25 seeds, no stall and no leak", (profile, count) => {
    for (let seed = 1; seed <= 25; seed += 1) expect(autoplay(profile, count, seed)).toBeGreaterThan(0);
  }, 120_000);
});

describe("bots play whole games with Zombie Kittens", () => {
  const seen = new Set<string>();

  it.each(["original", "party-pack"].flatMap((profile) => [2, 3, 4, 5].flatMap((count) => [[profile, count, false], [profile, count, true]] as const)))(
    "%s with %i players (all packs: %s), 10 seeds, always ends, no stall and no leak", (profile, count, packs) => {
      for (let seed = 1; seed <= 10; seed += 1) expect(autoplay(profile as ProfileId, count, seed, packs, packs, seen, packs, true)).toBeGreaterThan(0);
    }, 120_000);

  it("used the new cards along the way, dead players included", () => {
    const wanted = ["revive", "dig", "play:attack-dead", "play:shuffle-now", "play:feed-dead", "play:clone", "play:grave-robber", "play:dig-deeper", "play:clairvoyance", "nope"];
    expect(wanted.filter((kind) => !seen.has(kind))).toEqual([]);
  });
});

describe("bots play whole games of every recipe", () => {
  const tables = RECIPE_IDS.flatMap((recipe) => Array.from({ length: RECIPES[recipe].maxPlayers - RECIPES[recipe].minPlayers + 1 }, (_, index) => [recipe, RECIPES[recipe].minPlayers + index] as const));

  it.each(tables)("%s with %i players, 10 seeds, always ends, no stall and no leak", (recipe, count) => {
    for (let seed = 1; seed <= 10; seed += 1) expect(autoplay("recipes", count, seed, false, false, undefined, false, false, recipe)).toBeGreaterThan(0);
  }, 120_000);
});

describe("bots play whole games of random custom decks", () => {
  it.each([2, 3, 4, 5])("%i players, 100 decks, always ends, no stall and no leak", (count) => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const custom = randomCustomDeck(seeded(seed * 31 + count), count);
      try {
        expect(autoplay("recipes", count, seed, false, false, undefined, false, false, "custom", custom)).toBeGreaterThan(0);
      } catch (cause) {
        throw new Error(`seed ${seed}, deck ${JSON.stringify(custom)}: ${(cause as Error).message}`);
      }
    }
  }, 180_000);
});

describe("bot decisions", () => {
  it("does not trust the top after putting back a Cat that blew up on its own turn", () => {
    // Twelve cards and two Cats, so the meter alone (under 25%) does not make it get out of the draw.
    const game = rig("party-pack", [["skip"], []], ["favor", "see-3", "nope", "attack", "shuffle", "see-5", "mark", "curse", "favor", "see-3", "nope", "attack"], false, true);
    game.public.log = [{ seq: 1, kind: "reinsert", playerId: "p1" }];
    const seatView = () => createExplodingCatOnline(seeded()).view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: [], botSeed: "s", done: [], actorId: "p1", actorSince: 0 } }, { userId: "p1", isHost: false }) as ExplodingCatView;
    // Its own ordinary reinsert leaves the top safe.
    expect(chooseBotMove(seatView())).toEqual({ type: "draw" });
    game.public.log = [{ seq: 1, kind: "explode", playerId: "p1" }, { seq: 2, kind: "reinsert", playerId: "p1" }];

    expect(chooseBotMove(seatView())).toMatchObject({ type: "play" });
  });

  it("still suspects the Cat on top after a revived player's Barking Kitten goes back", () => {
    const game = rig("party-pack", [["skip"], []], ["favor", "see-3", "nope", "attack", "shuffle", "see-5", "mark", "curse", "favor", "see-3", "nope", "attack"], false, true);
    game.public.log = [{ seq: 1, kind: "reinsert", playerId: "p2" }, { seq: 2, kind: "kitten-back", playerId: "p2" }];
    const view = createExplodingCatOnline(seeded()).view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: [], botSeed: "s", done: [], actorId: "p1", actorSince: 0 } }, { userId: "p1", isHost: false }) as ExplodingCatView;
    expect(chooseBotMove(view)).toMatchObject({ type: "play" });
  });

  it("believes what Clairvoyance showed over its own suspicion", () => {
    const game = rig("party-pack", [["skip"], []], ["favor", "see-3", "nope", "attack", "shuffle", "see-5", "mark", "curse", "favor", "see-3", "nope", "attack"], false, true, false, true);
    game.public.log = [{ seq: 1, kind: "reinsert", playerId: "p2" }];
    const seatView = () => createExplodingCatOnline(seeded()).view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: [], botSeed: "s", done: [], actorId: "p1", actorSince: 0 } }, { userId: "p1", isHost: false }) as ExplodingCatView;
    expect(chooseBotMove(seatView())).toMatchObject({ type: "play" });
    game.secret.sight = { p1: { seq: 1, positions: [2], count: 12 } };
    expect(chooseBotMove(seatView())).toEqual({ type: "draw" });
    // The look covers the latest defuse only: an earlier Cat may still be on top.
    game.public.log = [{ seq: 1, kind: "reinsert", playerId: "p2" }, { seq: 2, kind: "reinsert", playerId: "p2" }];
    expect(chooseBotMove(seatView())).toMatchObject({ type: "play" });
  });

  it("never puts a Cat that blew up from its hand where its own owed draw is", () => {
    const game = rig("party-pack", [["defuse"], []], ["skip", "favor", "nope", "see-3"], false, true);
    const bomb = game.secret.removed.find((card) => card.type === "bomb")!;
    game.public.phase = "reinsert";
    game.public.danger = { playerId: "p1", source: "bomb", bomb, fromHand: true };
    const view = createExplodingCatOnline(seeded()).view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: [], botSeed: "s", done: [], actorId: "p1", actorSince: 0 } }, { userId: "p1", isHost: false }) as ExplodingCatView;
    for (let seed = 0; seed < 50; seed += 1) {
      const move = chooseBotMove(view, `${seed}`)!;
      expect(move.type === "reinsert" && move.position).toBeGreaterThanOrEqual(1);
    }
  });

  const seat = (game: GameState, id: string) => createExplodingCatOnline(seeded()).view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: [], botSeed: "s", done: [], actorId: id, actorSince: 0 } }, { userId: id, isHost: false }) as ExplodingCatView;

  it("cannot be swayed by what it cannot see", () => {
    const one = rig("original", [["skip", "attack", "favor"], ["nope", "defuse"]], ["bomb", "shuffle", "see-3", "favor"]);
    const other = structuredClone(one);
    other.secret.drawPile.reverse();
    other.secret.hands.p2!.reverse();
    other.secret.hands.p2![0] = { id: other.secret.hands.p2![0]!.id, type: "attack" };
    expect(chooseBotMove(seat(other, "p1"))).toEqual(chooseBotMove(seat(one, "p1")));
  });

  it("saves itself with a Defuse and waits when it is not its decision", () => {
    const game = rig("original", [["defuse"], ["skip"]], ["shuffle", "favor"]);
    expect(chooseBotMove(seat(game, "p2"))).toBeNull();
    game.public.phase = "defuse";
    game.public.danger = { playerId: "p1", source: "burnt-charm" };
    expect(chooseBotMove(seat(game, "p1"))).toEqual({ type: "defuse", cardId: cardId(game, "p1", "defuse") });
  });

  it("cannot have its secret choices worked out from what an opponent sees", () => {
    const game = rig("original", [["defuse"], ["skip"]], ["shuffle", "favor", "skip", "see-3", "attack"]);
    game.public.phase = "reinsert";
    game.public.danger = { playerId: "p1", source: "burnt-charm" };
    const view = seat(game, "p1");
    const choices = new Set(Array.from({ length: 50 }, (_, seed) => JSON.stringify(chooseBotMove(view, `${seed}`))));
    expect(choices.size).toBeGreaterThan(1);
    expect(chooseBotMove(view, "7")).toEqual(chooseBotMove(view, "7"));
  });
});

describe("smarter bot", () => {
  const seat = (game: GameState, id: string) => createExplodingCatOnline(seeded()).view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: [], botSeed: "s", done: [], actorId: id, actorSince: 0 } }, { userId: id, isHost: false }) as ExplodingCatView;
  const safePile: CardType[] = ["shuffle", "favor", "nope", "see-3", "favor", "nope", "attack", "shuffle"];
  const after = (game: GameState, ...events: Array<Omit<LogEvent, "seq">>) => {
    game.public.log = events.map((event, index) => ({ seq: index + 1, ...event }));
    return game;
  };
  const reinsert: Omit<LogEvent, "seq"> = { kind: "reinsert", playerId: "p2" };
  const played = (game: GameState, type: CardType) => ({ type: "play", cardId: cardId(game, "p1", type) });
  /** The move on p1's turn after these events; stealing is off the table with an empty-handed opponent. */
  const turn = (hand: CardType[], events: Array<Omit<LogEvent, "seq">>, profile: ProfileId = "original") => {
    const game = after(rig(profile, [hand, []], safePile.filter((type) => profile === "original" || type !== "see-3")), ...events);
    return { game, move: chooseBotMove(seat(game, "p1")) };
  };

  it("does not draw blind after someone else slips a bomb back", () => {
    expect(turn(["skip"], []).move).toEqual({ type: "draw" });
    const looked = turn(["see-3", "skip"], [reinsert]);
    expect(looked.move).toEqual(played(looked.game, "see-3"));
    for (const type of ["skip", "attack", "shuffle"] as const) {
      const { game, move } = turn([type], [reinsert], "party-pack");
      expect(move).toEqual(played(game, type));
    }
    const wild = turn(["gold-charm"], [reinsert], "good-vs-evil");
    expect(wild.move).toEqual({ ...played(wild.game, "gold-charm"), as: "attack" });
    // Its own reinsert is never where it draws.
    expect(turn(["skip"], [{ kind: "reinsert", playerId: "p1" }]).move).toEqual({ type: "draw" });
    // Unless somebody else then played out of their draw and left it there.
    const own: Omit<LogEvent, "seq"> = { kind: "reinsert", playerId: "p1" };
    const skipped: Omit<LogEvent, "seq"> = { kind: "play", playerId: "p2", cards: ["skip"] };
    const left = turn(["skip"], [own, skipped]);
    expect(left.move).toEqual(played(left.game, "skip"));
    expect(turn(["skip"], [own, skipped, { kind: "draw", playerId: "p2" }]).move).toEqual({ type: "draw" });
  });

  it("stops suspecting the top once it has been drawn or shuffled away", () => {
    expect(turn(["skip"], [reinsert, { kind: "draw", playerId: "p2" }]).move).toEqual({ type: "draw" });
    expect(turn(["skip"], [reinsert, { kind: "play", playerId: "p2", cards: ["shuffle"] }]).move).toEqual({ type: "draw" });
    // A cancelled shuffle changes nothing, and a draw from the bottom leaves the top.
    const cancelled = turn(["skip"], [reinsert, { kind: "play", playerId: "p2", cards: ["shuffle"] }, { kind: "nope", playerId: "p1" }, { kind: "cancelled", playerId: "p2" }]);
    expect(cancelled.move).toEqual(played(cancelled.game, "skip"));
    const bottom = turn(["skip"], [reinsert, { kind: "play", playerId: "p2", cards: ["draw-bottom"] }, { kind: "draw", playerId: "p2" }]);
    expect(bottom.move).toEqual(played(bottom.game, "skip"));
  });

  it("does not draw from a bottom that may hold the bomb", () => {
    expect(turn(["draw-bottom"], [reinsert], "party-pack").move).toEqual({ type: "draw" });
    // Once the slipped-back bomb has come off the top, the bottom is safe again.
    const found = turn(["draw-bottom"], [reinsert, { kind: "bomb", playerId: "p2" }, { kind: "reinsert", playerId: "p1" }], "party-pack");
    expect(found.move).toEqual({ type: "draw" });
    const fresh = turn(["draw-bottom"], [reinsert, { kind: "play", playerId: "p2", cards: ["draw-bottom"] }, { kind: "draw", playerId: "p2" }], "party-pack");
    expect(fresh.move).toEqual(played(fresh.game, "draw-bottom"));
  });

  it("puts the bomb back below its own turns: mostly on the next player, sometimes at the bottom or in between", () => {
    const positions = (turnsOwed: number) => {
      const game = rig("original", [["defuse"], ["skip"]], safePile);
      game.public.phase = "reinsert";
      game.public.turnsOwed = turnsOwed;
      game.public.danger = { playerId: "p1", source: "bomb", bomb: { id: "x", type: "bomb" } };
      const view = seat(game, "p1");
      return Array.from({ length: 300 }, (_, seed) => (chooseBotMove(view, `${seed}`) as { position: number }).position);
    };
    for (const turnsOwed of [1, 3]) {
      const chosen = positions(turnsOwed);
      expect(Math.min(...chosen)).toBe(turnsOwed - 1);
      expect(chosen.filter((position) => position === turnsOwed - 1).length).toBeGreaterThan(120);
      expect(chosen.filter((position) => position === safePile.length).length).toBeGreaterThan(30);
      expect(new Set(chosen).size).toBeGreaterThan(3);
    }
  });

  it("puts a bomb right under the cards it owes, so it draws without spending a Skip", () => {
    const alter = (turnsOwed: number) => {
      // No Skip in hand, so it cannot choose to leave the bomb on top.
      const game = rig("party-pack", [["nope"], []], ["skip", "bomb", "favor", "nope"]);
      game.public.phase = "alter";
      game.public.turnsOwed = turnsOwed;
      game.public.pending = { id: 1, actorId: "p1", type: "alter-3", combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };
      game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, 3) };
      const bomb = game.secret.drawPile[1]!.id;
      return (chooseBotMove(seat(game, "p1")) as { cardIds: string[] }).cardIds.indexOf(bomb);
    };
    expect(alter(1)).toBe(1);
    expect(alter(2)).toBe(2);
    // Only two safe cards for three turns: both are drawn first, and it has to get out after them.
    expect(alter(3)).toBe(2);
  });

  it("gives the bomb to the player whose turn it is when it arranges off turn", () => {
    const game = rig("party-pack", [["skip"], []], ["skip", "bomb", "favor", "nope"]);
    game.public.phase = "alter";
    game.public.currentPlayerIndex = 1;
    game.public.pending = { id: 1, actorId: "p1", type: "alter-now", combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };
    game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, 3) };
    expect((chooseBotMove(seat(game, "p1")) as { cardIds: string[] }).cardIds.indexOf(game.secret.drawPile[1]!.id)).toBe(0);
  });

  it("remembers the rest of its look after drawing, until the pile changes", () => {
    let game = rig("party-pack", [["skip"], ["skip"]], ["favor", "nope", "bomb", "shuffle"]);
    game.public.turnsOwed = 2;
    game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, 3) };
    game = drawCard(game, "p1", game.public.deadline! - 1);
    expect(seat(game, "p1").peek).toBeNull();
    expect(seat(game, "p1").recall?.map((card) => card.type)).toEqual(["nope", "bomb"]);
    expect(seat(game, "p2").recall).toBeUndefined();
    for (let salt = 0; salt < 20; salt += 1) expect(chooseBotMove(seat(game, "p1"), `${salt}`)).toEqual({ type: "draw" });
    game = drawCard(game, "p1", game.public.deadline! - 1);
    expect(seat(game, "p1").recall?.map((card) => card.type)).toEqual(["bomb"]);
  });

  it("draws under \"I'll Take That\" with an Exploding Cat on top, never an Imploding one", () => {
    const trapped = (topCard: CardType) => {
      const game = rig("party-pack", [["skip"], []], [topCard, "favor"], true);
      game.public.players[0]!.takeThat = { by: "p2", card: { id: "trap", type: "take-that" } };
      if (topCard === "imploding") game.secret.drawPile[0]!.faceUp = true;
      game.public.implodingFaceUp = game.public.implodingOnTop = topCard === "imploding";
      game.public.revealed = game.secret.drawPile.slice(0, 1);
      return { game, move: chooseBotMove(seat(game, "p1"), knowing) };
    };
    expect(trapped("bomb").move).toEqual({ type: "draw" });
    const imploding = trapped("imploding");
    expect(imploding.move).toEqual(played(imploding.game, "skip"));
  });

  const seeds = Array.from({ length: 400 }, (_, seed) => `${seed}`);
  const knowingSeeds = seeds.filter((seed) => knowsTakeThat("p1", seed));
  const knowing = knowingSeeds[0]!;
  const unaware = seeds.find((seed) => !knowsTakeThat("p1", seed))!;
  const trapBy = (game: GameState, seatIndex: number) => { game.public.players[seatIndex]!.takeThat = { by: "p1", card: { id: "trap", type: "take-that" } }; return game; };
  const pendingPlay = (type: CardType, actorId: string) => ({ id: 1, actorId, type, combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null });

  it("deals the \"I'll Take That\" trick to about half of the bots", () => {
    expect(knowingSeeds.length).toBeGreaterThan(160);
    expect(knowingSeeds.length).toBeLessThan(240);
  });

  it("does not set \"I'll Take That\" on a player whose draws may reach a Cat it knows", () => {
    /** Targets it traps over many seeds. */
    const trapped = (hand: CardType[] = ["take-that"], extra: Partial<ExplodingCatView> = {}, events: Array<Omit<LogEvent, "seq">> = [], top: CardType = "favor") => {
      const game = after(rig("party-pack", [hand, ["nope"], ["nope"]], [top, "nope", "shuffle", "attack"], false, hand.includes("streaking"), true), ...events);
      if (top === "bomb") game.public.revealed = game.secret.drawPile.slice(0, 1);
      const view = { ...seat(game, "p1"), ...extra };
      const targets = knowingSeeds.map((seed) => chooseBotMove(view, seed))
        .flatMap((move) => (move?.type === "play" && move.cardId === cardId(game, "p1", "take-that") ? [move.targetId] : []));
      return [...new Set(targets)].sort();
    };
    expect(trapped()).toEqual(["p2", "p3"]);
    // Somebody may have left a Cat on top, or it is plainly there and there is no way out of drawing it.
    expect(trapped(["take-that"], {}, [reinsert])).toEqual([]);
    expect(trapped(["take-that"], {}, [], "bomb")).toEqual([]);
    // Seen third from the top: within p3's reach, beyond p2's.
    expect(trapped(["take-that"], { sight: { seq: 0, count: 4, positions: [2] } })).toEqual(["p2"]);
    // With a Streaking Cat it would simply keep the Cat.
    expect(trapped(["take-that", "streaking"], {}, [reinsert])).toEqual(["p2", "p3"]);
  });

  it("sets no trap while a Cat it put back or buried is still in the pile", () => {
    const sets = (seedList: string[], ...events: Array<Omit<LogEvent, "seq">>) => {
      const game = after(rig("party-pack", [["take-that"], ["nope"], ["nope"]], ["favor", "nope", "shuffle", "attack"], false, false, true), ...events);
      return seedList.some((seed) => chooseBotMove(seat(game, "p1"), seed)?.type === "play");
    };
    const own: Omit<LogEvent, "seq"> = { kind: "reinsert", playerId: "p1" };
    const shuffle: Omit<LogEvent, "seq"> = { kind: "play", playerId: "p2", cards: ["shuffle"] };
    expect(sets(knowingSeeds, own)).toBe(false);
    expect(sets(knowingSeeds, { kind: "bury", playerId: "p1" })).toBe(false);
    expect(sets(knowingSeeds, own, shuffle)).toBe(true);
    // Three players have two Cats, so a Cat coming out may not be its own.
    expect(sets(knowingSeeds, own, { kind: "bomb", playerId: "p2" })).toBe(false);
    // With two there is only one.
    const pair = after(rig("party-pack", [["take-that"], ["nope"]], ["favor", "nope", "shuffle", "attack"], false, false, true), own, { kind: "bomb", playerId: "p2" });
    expect(knowingSeeds.some((seed) => chooseBotMove(seat(pair, "p1"), seed)?.type === "play")).toBe(true);
    // The only Cat left by somebody's trap, which logs no bomb, and they slipped it back.
    pair.public.log = [{ seq: 1, ...own }, { seq: 2, kind: "take-that", playerId: "p2", targetId: "p1" }, { seq: 3, kind: "reinsert", playerId: "p2" }, { seq: 4, kind: "draw", playerId: "p2" }];
    expect(knowingSeeds.some((seed) => chooseBotMove(seat(pair, "p1"), seed)?.type === "play")).toBe(true);
    expect(sets(seeds.filter((seed) => !knowsTakeThat("p1", seed)), own)).toBe(true);
  });

  it("counts the draws to its own when it hides a Cat from its trap", () => {
    /** The shallowest place it ever picks. */
    const shallowest = (players: number, { turnsOwed = 1, direction = 1 as 1 | -1, seedList = knowingSeeds } = {}) => {
      const game = rig("party-pack", [["defuse"], ["skip"], ["skip"]].slice(0, players) as CardType[][], safePile);
      // The seat after this one, whichever way the turns go.
      trapBy(game, direction === 1 ? 1 : players - 1);
      game.public.direction = direction;
      game.public.turnsOwed = turnsOwed;
      game.public.phase = "reinsert";
      game.public.danger = { playerId: "p1", source: "bomb", bomb: { id: "x", type: "bomb" } };
      return Math.min(...seedList.map((seed) => (chooseBotMove(seat(game, "p1"), seed) as { position: number }).position));
    };
    expect(shallowest(2)).toBe(2);
    expect(shallowest(3)).toBe(1);
    expect(shallowest(3, { direction: -1 })).toBe(1);
    expect(shallowest(3, { turnsOwed: 3 })).toBe(3);
    // Its Cat went off on the trapped player's turn: their second owed draw is already safe for it.
    const offTurn = trapBy(rig("party-pack", [["defuse"], ["skip"]], safePile), 1);
    offTurn.public.phase = "reinsert";
    offTurn.public.currentPlayerIndex = 1;
    offTurn.public.turnsOwed = 2;
    offTurn.public.danger = { playerId: "p1", source: "bomb", bomb: { id: "x", type: "bomb" }, fromHand: true };
    expect(Math.min(...knowingSeeds.map((seed) => (chooseBotMove(seat(offTurn, "p1"), seed) as { position: number }).position))).toBe(1);
    expect(shallowest(2, { seedList: seeds.filter((seed) => !knowsTakeThat("p1", seed)) })).toBe(0);
  });

  it("arranges and buries deeper under its own trap, on and off its turn", () => {
    const arranged = (players: number, offTurn: boolean, seed = knowing) => {
      const game = rig("party-pack", [["nope"], ["skip"], ["skip"]].slice(0, players) as CardType[][], ["skip", "bomb", "favor", "nope", "shuffle", "attack"]);
      trapBy(game, 1);
      game.public.phase = "alter";
      game.public.currentPlayerIndex = offTurn ? 1 : 0;
      game.public.pending = pendingPlay(offTurn ? "alter-now" : "alter-5", "p1");
      game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, 5) };
      return (chooseBotMove(seat(game, "p1"), seed) as { cardIds: string[] }).cardIds.indexOf(game.secret.drawPile[1]!.id);
    };
    expect(arranged(3, false)).toBe(2);
    expect(arranged(2, false)).toBe(3);
    expect(arranged(3, true)).toBe(1);
    expect(arranged(2, true)).toBe(2);
    expect(arranged(2, true, unaware)).toBe(0);

    const buried = (players: number) => {
      const game = rig("party-pack", [["nope"], ["skip"], ["skip"]].slice(0, players) as CardType[][], safePile);
      trapBy(game, 1);
      game.public.phase = "bury";
      game.public.pending = pendingPlay("bury", "p1");
      const view = { ...seat(game, "p1"), waitingOnId: "p1", held: { id: "x", type: "bomb" as const } };
      return chooseBotMove(view, knowing);
    };
    expect(buried(3)).toEqual({ type: "bury", position: 1 });
    expect(buried(2)).toEqual({ type: "bury", position: 2 });
  });

  it("does not send its Cats round with \"Catomic Bomb\" into its own trap", () => {
    const fired = (seedList: string[]) => {
      const game = trapBy(rig("party-pack", [["catomic"], ["skip"], ["skip"]], [...safePile, "bomb"], false, true), 1);
      return seedList.some((seed) => {
        const move = chooseBotMove(seat(game, "p1"), seed);
        return move?.type === "play" && move.cardId === cardId(game, "p1", "catomic");
      });
    };
    expect(fired(knowingSeeds)).toBe(false);
    expect(fired(seeds.filter((seed) => !knowsTakeThat("p1", seed)))).toBe(true);
  });

  it("lets a player it trapped get away from a Cat on top", () => {
    const game = trapBy(rig("party-pack", [["nope"], ["skip"], []], ["bomb", "favor"]), 1);
    game.public.phase = "pending";
    game.public.currentPlayerIndex = 1;
    game.public.pending = pendingPlay("skip", "p2");
    game.public.revealed = game.secret.drawPile.slice(0, 1);
    expect(chooseBotMove(seat(game, "p1"), knowing)).toMatchObject({ type: "nope-pass" });
    expect(chooseBotMove(seat(game, "p1"), unaware)).toMatchObject({ type: "nope" });
    // Somebody else's "Shuffle Now" also saves the trapped player on turn.
    game.public.pending = pendingPlay("shuffle-now", "p3");
    expect(chooseBotMove(seat(game, "p1"), knowing)).toMatchObject({ type: "nope-pass" });
    // An Imploding Cat is not handed on, so nobody gets away from it.
    game.public.pending = pendingPlay("skip", "p2");
    game.secret.drawPile[0] = { id: game.secret.drawPile[0]!.id, type: "imploding", faceUp: true };
    game.public.revealed = game.secret.drawPile.slice(0, 1);
    game.public.implodingFaceUp = game.public.implodingOnTop = true;
    expect(chooseBotMove(seat(game, "p1"), knowing)).toMatchObject({ type: "nope" });
  });

  it("gets out of drawing a Cat under somebody's trap when it does not know the trick", () => {
    const game = rig("party-pack", [["skip"], []], ["bomb", "favor"]);
    game.public.players[0]!.takeThat = { by: "p2", card: { id: "trap", type: "take-that" } };
    game.public.revealed = game.secret.drawPile.slice(0, 1);
    expect(chooseBotMove(seat(game, "p1"), unaware)).toEqual(played(game, "skip"));
  });

  it("sometimes leaves the Cat on top after \"Alter the Future\" and skips", () => {
    const build = (trap: boolean) => {
      const game = rig("party-pack", [["skip"], ["favor"], ["favor"]], ["shuffle", "bomb", "favor", "nope"]);
      if (trap) trapBy(game, 1);
      game.public.phase = "alter";
      game.public.pending = pendingPlay("alter-3", "p1");
      game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, 3) };
      return game;
    };
    const game = build(false);
    const bomb = game.secret.drawPile[1]!.id;
    const orders = (from: GameState, seedList: string[]) => seedList.map((seed) => (chooseBotMove(seat(from, "p1"), seed) as { cardIds: string[] }).cardIds);
    const all = orders(game, seeds);
    const onTop = all.filter((cardIds) => cardIds[0] === bomb);
    expect(onTop.length).toBeGreaterThan(90);
    expect(onTop.length).toBeLessThan(180);
    // Having left it there, it gets out of drawing it.
    const reordered = reorderTop(game, "p1", onTop[0]!, game.public.deadline! - 1);
    expect(chooseBotMove(seat(reordered, "p1"))).toEqual(played(reordered, "skip"));
    // A bot that knows the trick does not skip the Cat to somebody it trapped, who would hand it straight back.
    const trapped = build(true);
    expect(orders(trapped, knowingSeeds).filter((cardIds) => cardIds[0] === bomb)).toEqual([]);
    expect(orders(trapped, seeds.filter((seed) => !knowsTakeThat("p1", seed))).some((cardIds) => cardIds[0] === bomb)).toBe(true);
  });

  it("leaves no Cat on top when something else would be played for it than the Skip it counted on", () => {
    const tops = (hand: CardType[]) => {
      const game = rig("party-pack", [hand, ["favor"], ["favor"]], ["shuffle", "bomb", "favor", "nope"], true, true);
      game.public.phase = "alter";
      game.public.pending = pendingPlay("alter-3", "p1");
      game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, 3) };
      const bomb = game.secret.drawPile[1]!.id;
      return seeds.some((seed) => (chooseBotMove(seat(game, "p1"), seed) as { cardIds: string[] }).cardIds[0] === bomb);
    };
    expect(tops(["super-skip"])).toBe(true);
    for (const other of ["reverse", "attack", "targeted-attack"] as const) expect(tops(["super-skip", other])).toBe(false);
    // With a free Streaking Cat it would draw and keep the Cat instead of skipping.
    expect(tops(["super-skip", "streaking"])).toBe(false);
    expect(tops(["skip", "streaking"])).toBe(false);
  });

  it("does not hide a Cat where its own \"I'll Take That\" brings it back", () => {
    const trap = (game: GameState) => { game.public.players[1]!.takeThat = { by: "p1", card: { id: "trap", type: "take-that" } }; return game; };
    const defused = trap(rig("party-pack", [["defuse"], ["skip"], ["skip"]], ["favor", "nope", "shuffle", "attack"]));
    defused.public.phase = "reinsert";
    defused.public.danger = { playerId: "p1", source: "bomb", bomb: { id: "x", type: "bomb" } };
    const view = seat(defused, "p1");
    const chosen = knowingSeeds.map((seed) => (chooseBotMove(view, seed) as { position: number }).position);
    expect(Math.min(...chosen)).toBe(1);

    const altering = trap(rig("party-pack", [["skip"], ["skip"]], ["skip", "bomb", "favor", "nope"]));
    altering.public.phase = "alter";
    altering.public.pending = { id: 1, actorId: "p1", type: "alter-3", combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };
    altering.secret.peek = { playerId: "p1", cards: altering.secret.drawPile.slice(0, 3) };
    expect((chooseBotMove(seat(altering, "p1"), knowing) as { cardIds: string[] }).cardIds.indexOf(altering.secret.drawPile[1]!.id)).toBe(2);
  });

  it("Nopes whoever tries to get away from a bomb it knows is on top", () => {
    const game = rig("original", [["nope"], ["skip"]], ["bomb", "favor"]);
    game.public.phase = "pending";
    game.public.currentPlayerIndex = 1;
    game.public.pending = { id: 1, actorId: "p2", type: "skip", combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };
    for (let seed = 0; seed < 20; seed += 1) expect(chooseBotMove(seat(game, "p1"), `${seed}`)).toMatchObject({ type: "nope-pass" });
    game.public.revealed = game.secret.drawPile.slice(0, 1);
    for (let seed = 0; seed < 20; seed += 1) expect(chooseBotMove(seat(game, "p1"), `${seed}`)).toMatchObject({ type: "nope" });
    // A triple asking for what it does not hold costs nothing.
    game.public.revealed = [];
    game.public.pending = { ...game.public.pending, type: null, combo: "triple", targetId: "p1", named: "defuse" };
    for (let seed = 0; seed < 20; seed += 1) expect(chooseBotMove(seat(game, "p1"), `${seed}`)).toMatchObject({ type: "nope-pass" });
  });

  it("goes after the Godcat with a pair, and follows it when somebody else takes it", () => {
    const moves = (...events: Array<Omit<LogEvent, "seq">>) => {
      const game = after(rig("good-vs-evil", [["cat-taco", "cat-taco"], ["favor"], ["gold-charm", "defuse"]], ["shuffle", "nope", "favor"]), ...events);
      game.public.playmat = game.public.playmat.filter((card) => card.type !== "gold-charm");
      return Array.from({ length: 40 }, (_, seed) => chooseBotMove(seat(game, "p1"), `${seed}`)!);
    };
    const aimedAt = (list: ReturnType<typeof moves>, id: string) => list.filter((move) => move.type === "combo" && move.cardIds.length === 2 && move.targetId === id).length;
    const duel: Omit<LogEvent, "seq"> = { kind: "duel", playerId: "p2", targetId: "p3" };
    expect(aimedAt(moves(duel), "p3")).toBeGreaterThan(20);
    expect(aimedAt(moves(duel, { kind: "take", playerId: "p2", targetId: "p3" }), "p2")).toBeGreaterThan(20);
    // A card asked for by name is not the Godcat, so it stays where it was.
    expect(aimedAt(moves(duel, { kind: "take", playerId: "p2", targetId: "p3", cards: ["nope"] }), "p3")).toBeGreaterThan(20);
  });

  it("plays dead in some Zombie rounds only, and never when that would end the game", () => {
    const moves = (players: number, zombie: boolean, used = 0, playedDead = false) => {
      const game = rig("party-pack", [[zombie ? "zombie" : "defuse"], [], []].slice(0, players) as CardType[][], ["shuffle", "bomb"], false, false, false, zombie);
      game.public.phase = "defuse";
      game.public.danger = { playerId: "p1", source: "bomb", bomb: game.secret.drawPile[1]! };
      game.public.discardPile = Array.from({ length: used }, (_, index) => ({ id: `used${index}`, type: "zombie" as const }));
      return Array.from({ length: 200 }, (_, seed) => chooseBotMove(seat(game, "p1"), `${seed * 7919}.${seed}`, playedDead)!.type);
    };
    const gaveUp = (list: string[]) => list.filter((type) => type === "give-up").length;
    expect(gaveUp(moves(3, true))).toBeGreaterThan(20);
    expect(gaveUp(moves(3, true))).toBeLessThan(90);
    expect(gaveUp(moves(2, true))).toBe(0);
    expect(gaveUp(moves(3, false))).toBe(0);
    // Both other players' Kittens are used up, so nobody could bring it back.
    expect(gaveUp(moves(3, true, 2))).toBe(0);
    // Once per round, also after the log has forgotten it.
    expect(gaveUp(moves(3, true, 0, true))).toBe(0);
  });

  it("picks the gold charm by its back, and gives away a lone cat before a pair", () => {
    const game = rig("good-vs-evil", [["cat-taco", "cat-taco"], ["defuse", "gold-charm"]], ["shuffle"]);
    game.public.phase = "pick";
    game.public.pending = { id: 1, actorId: "p1", type: null, combo: "pair", targetId: "p2", named: null, discardId: null, nopes: 0, lastNoperId: null };
    expect(chooseBotMove(seat(game, "p1"))).toEqual({ type: "pick-card", index: 1 });

    const favor = rig("original", [["cat-taco", "cat-taco", "cat-melon", "defuse"], ["favor"]], ["shuffle"]);
    favor.public.phase = "favor";
    favor.public.pending = { id: 1, actorId: "p2", type: "favor", combo: null, targetId: "p1", named: null, discardId: null, nopes: 0, lastNoperId: null };
    const view = { ...seat(favor, "p1"), waitingOnId: "p1" };
    expect(chooseBotMove(view)).toEqual({ type: "give", cardId: cardId(favor, "p1", "cat-melon") });
  });
});

describe("the Imploding Cat", () => {
  const seen = (hands: CardType[][], drawPile: CardType[], faceUp: number | null, peek = 0) => {
    const game = rig("original", hands, drawPile, true);
    if (faceUp !== null) game.secret.drawPile[faceUp]!.faceUp = true;
    syncTable(game);
    if (peek) game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, peek) };
    const names = Object.fromEntries(game.public.players.map((player) => [player.id, player.id]));
    const session: StoredSession = { publicState: {}, secretState: { game, names, bots: ["p1"], done: [] }, settings: null };
    const view = createExplodingCatOnline(seeded()).view(session, { userId: "p1", isHost: false }) as ExplodingCatView;
    return { game, move: chooseBotMove(view) };
  };

  it("uses Reverse instead of drawing it face up", () => {
    const { game, move } = seen([["reverse"], ["skip"]], ["imploding", "shuffle"], 0);
    expect(move).toEqual({ type: "play", cardId: cardId(game, "p1", "reverse") });
  });

  it("draws while it lies face up further down and the risk is low", () => {
    expect(seen([["reverse", "skip"], ["skip"]], ["shuffle", "imploding", "bomb", "favor", "see-3", "nope", "attack"], 1).move).toEqual({ type: "draw" });
  });

  it("draws it face down when it has looked and seen it there", () => {
    expect(seen([["reverse", "skip"], ["skip"]], ["imploding", "shuffle", "favor"], null, 3).move).toEqual({ type: "draw" });
  });
});

describe("the face-up Imploding Cat out of sight", () => {
  /** p1 is a bot; the Imploding Cat lies face up at the bottom of the pile and p1 has seen the top `peek` cards. */
  const move = (hand: CardType[], drawPile: CardType[], peek: number, log: LogEvent[] = [], alter = false) => {
    const game = rig("original", [hand, ["skip"]], drawPile, true);
    game.secret.drawPile.at(-1)!.faceUp = drawPile.at(-1) === "imploding";
    syncTable(game);
    game.secret.peek = { playerId: "p1", cards: game.secret.drawPile.slice(0, peek) };
    game.public.log = log;
    if (alter) {
      game.public.phase = "alter";
      game.public.pending = { id: 1, actorId: "p1", type: "alter-3", combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };
    }
    const session: StoredSession = { publicState: {}, secretState: { game, names: { p1: "p1", p2: "p2" }, bots: ["p1"], done: [] }, settings: null };
    const view = createExplodingCatOnline(seeded()).view(session, { userId: "p1", isHost: false }) as ExplodingCatView;
    return { game, move: chooseBotMove(view) };
  };
  const placed: LogEvent = { seq: 1, kind: "reinsert-imploding", playerId: "p2" };

  it("does not draw from the bottom when the one unseen card must be it", () => {
    expect(move(["draw-bottom"], ["bomb", "favor", "nope", "imploding"], 3).move).toEqual({ type: "draw" });
  });

  it("suspects the bottom after it was put back, until a shuffle", () => {
    const pile: CardType[] = ["bomb", "favor", "nope", "see-3", "imploding"];
    expect(move(["draw-bottom"], pile, 1, [placed]).move).toEqual({ type: "draw" });
    const shuffled = move(["draw-bottom"], pile, 1, [placed, { seq: 2, kind: "play", playerId: "p2", cards: ["shuffle"] }]);
    expect(shuffled.move).toEqual({ type: "play", cardId: cardId(shuffled.game, "p1", "draw-bottom") });
  });

  it("never leaves it on top of the card it draws itself", () => {
    const first = (hand: CardType[]) => {
      const built = move(hand, ["favor", "nope", "imploding"], 3, [], true);
      const top = (built.move as { cardIds: string[] }).cardIds[0];
      return built.game.secret.drawPile.find((card) => card.id === top)!.type;
    };
    expect(first(["defuse"])).toBe("favor");
    expect(first(["nope"])).toBe("favor");
  });
});

describe("Reveal the Future is public knowledge to bots", () => {
  const server = createExplodingCatOnline(seeded());
  const seat = (game: GameState, id: string) => server.view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: [id], done: [], actorId: id, actorSince: 0 } }, { userId: id, isHost: false }) as ExplodingCatView;

  it("draws a known safe top, also on a later turn, and still knows the card below it", () => {
    let game = rig("good-vs-evil", [["reveal-3", "favor"], ["favor"]], ["shuffle", "nope", "bomb", "bomb", "bomb"]);
    game = playCard(game, "p1", cardId(game, "p1", "reveal-3"), {}, 0);
    game = advance(game, game.public.deadline!, seeded());
    expect(game.public.lastReveal).toMatchObject({ cards: ["shuffle", "nope", "bomb"] });
    // The risk is high, but the top is known.
    for (let salt = 0; salt < 20; salt += 1) expect(chooseBotMove(seat(game, "p1"), `${salt}`)).toEqual({ type: "draw" });
    game = drawCard(game, "p1", game.public.deadline! - 1);
    expect(game.public.revealed.map((card) => card.type)).toEqual(["nope", "bomb"]);
    for (let salt = 0; salt < 20; salt += 1) expect(chooseBotMove(seat(game, "p2"), `${salt}`)).toEqual({ type: "draw" });
    game = drawCard(game, "p2", game.public.deadline! - 1);
    // Now the known bomb is on top.
    expect(chooseBotMove(seat(game, "p1"))).not.toEqual({ type: "draw" });
  });
});

describe("a bot does not know where Godcat and Devilcat are", () => {
  const server = createExplodingCatOnline(seeded());
  const view = (game: GameState, id: string) => server.view({ publicState: {}, settings: null, secretState: { game, names: {}, bots: ["p1", "p2"], done: [], actorId: id, actorSince: 0 } }, { userId: id, isHost: false }) as ExplodingCatView;

  it("answers Armageddon the same way whichever charm lies in front of it", () => {
    let game = rig("good-vs-evil", [["armageddon", "defuse"], ["defuse"]], ["shuffle", "favor"]);
    game = playCard(game, "p1", cardId(game, "p1", "armageddon"), { targetId: "p2" }, 0);
    game = advance(game, game.public.deadline!, seeded());
    for (const keep of ["gold-charm", "burnt-charm"] as const) {
      const placed = placeCharms(game, "p1", keep, game.public.deadline! - 1);
      const swapped = structuredClone(placed);
      swapped.secret.duel.reverse();
      expect(view(swapped, "p2")).toEqual(view(placed, "p2"));
      for (let salt = 0; salt < 20; salt += 1) expect(chooseBotMove(view(swapped, "p2"), `${salt}`)).toEqual(chooseBotMove(view(placed, "p2"), `${salt}`));
    }
  });

  it("cannot tell that an opponent holds Godcat", () => {
    const game = rig("good-vs-evil", [["favor", "nope"], ["gold-charm", "defuse"]], ["shuffle", "favor"]);
    const other = structuredClone(game);
    other.secret.hands.p2![0] = { id: other.secret.hands.p2![0]!.id, type: "skip" };
    expect(view(other, "p1")).toEqual(view(game, "p1"));
  });
});
