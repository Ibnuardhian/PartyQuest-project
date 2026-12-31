import { NOPE_GRACE_MS } from "../rules";
import { describe, expect, it } from "vitest";
import { createExplodingCatOnline } from "../server/online";
import { chooseBotMove } from "../bot";
import { DEFAULT_SETTINGS, type ExplodingCatView } from "../contract";
import type { GameState } from "../engine/engine";
import { cardId, rig } from "../engine/testing";
import { nopeConcernsMe, shuffledSince, announces, attackNotice, hitLine, hitStage, incomingHit, bombsInPile, dangerPercent, duelLine, fireLevel, forgetsPeek, gapAt, lostNotice, nopeLine, positionLabel, receivedLine, receivedNotice, defuseCards, describePending, onlyVoteChanged, topSheet, attackTurns, holdLeft, nopeCard, playBlocked, sightLine, outOpen, timerState, nopeDialogOpen, riskStage, mutedAfterPress, outLabel } from "./screen";
import { draftOf } from "./draft";

describe("outLabel", () => {
  it("names what put the player out", () => {
    expect([outLabel({ bomb: { type: "bomb" } }), outLabel({ bomb: { type: "imploding" } }), outLabel({ bomb: null })]).toEqual(["Exploded", "Imploded", "Gugur"]);
  });
});

describe("timerState", () => {
  it("warns before it turns critical, later in a Nope window", () => {
    expect([11, 10, 6, 5, 0].map((seconds) => timerState(seconds, false))).toEqual(["", "is-warn", "is-warn", "is-critical", "is-critical"]);
    expect([4, 3, 2, 1].map((seconds) => timerState(seconds, true))).toEqual(["", "is-warn", "is-warn", "is-critical"]);
  });
});

describe("nopeDialogOpen", () => {
  it("shows once per question: not under the pop-up, not after an answer, and again when the answer failed", () => {
    const open = { canNope: true, hitOpen: false, answering: false };
    expect(nopeDialogOpen(open)).toBe(true);
    expect(nopeDialogOpen({ ...open, canNope: false })).toBe(false);
    expect(nopeDialogOpen({ ...open, hitOpen: true })).toBe(false);
    expect(nopeDialogOpen({ ...open, answering: true })).toBe(false);
  });
});

const quiet = { mine: false, nope: false, peek: false, panel: false };

describe("topSheet", () => {
  it("never lets an optional sheet cover something on a clock", () => {
    const all = { mine: true, nope: true, peek: true, panel: true };
    expect(topSheet({ ...all, phase: "defuse" })).toBe("decision");
    expect(topSheet({ ...all, mine: false, phase: "pending" })).toBeNull();
    expect(topSheet({ ...quiet, mine: true, panel: true, peek: true, phase: "favor" })).toBeNull();
    expect(topSheet({ ...quiet, panel: true, peek: true, phase: "turn" })).toBe("peek");
    expect(topSheet({ ...quiet, panel: true, phase: "defuse" })).toBe("panel");
  });
});

describe("defuseCards", () => {
  it("offers the gold charm even behind two Defuses", () => {
    const hand = [{ id: "1", type: "defuse" as const }, { id: "2", type: "defuse" as const }, { id: "3", type: "gold-charm" as const }];
    expect(defuseCards(hand).map((card) => card.id)).toEqual(["1", "3"]);
  });
});

describe("describePending", () => {
  const nameOf = (id: string) => id.toUpperCase();
  const pending = { id: 1, actorId: "a", type: null, combo: "triple" as const, targetId: "b", named: "defuse" as const, discardId: null, nopes: 1, lastNoperId: "b" };

  it("names the card asked for and who noped", () => {
    expect(describePending({ pending, discardPile: [] }, nameOf)).toBe("A memainkan Kombo kembar 3, meminta Defuse ke B. Nope terakhir dari B.");
  });

  it("names the card a five-card combo takes", () => {
    const five = { ...pending, combo: "five" as const, targetId: null, named: null, discardId: "d", nopes: 0, lastNoperId: null };
    expect(describePending({ pending: five, discardPile: [{ id: "d", type: "skip" }] }, nameOf)).toBe("A memainkan Kombo 5 berbeda, mengambil Skip.");
  });
});

describe("positionLabel", () => {
  it("names both ends and counts one more place than there are cards", () => {
    expect(positionLabel(0, 11)).toBe("Paling atas (posisi 1 dari 12)");
    expect(positionLabel(2, 11)).toBe("Posisi 3 dari 12");
    expect(positionLabel(11, 11)).toBe("Paling bawah (posisi 12 dari 12)");
  });
});

describe("nope and receipt lines", () => {
  const nameOf = (id: string) => id.toUpperCase();
  const pending = { id: 1, actorId: "a", type: "skip" as const, combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };

  it("says whether the Nope cancels or restores", () => {
    expect(nopeLine(pending, "b", nameOf)).toBe("Nope membatalkan Skip milik A.");
    expect(nopeLine({ ...pending, nopes: 1 }, "a", nameOf)).toBe("Nope memulihkan Skip milikmu yang sedang dibatalkan.");
  });

  it("says where a card came from", () => {
    expect(receivedLine({ how: "draw" }, nameOf)).toBe("Kamu menarik");
    expect(receivedLine({ how: "favor", fromId: "a" }, nameOf)).toBe("A memberimu");
    expect(receivedLine({ how: "steal", fromId: "a" }, nameOf)).toBe("Kamu mengambil dari A");
  });
});

describe("received card notice", () => {
  const got = { seq: 3, card: { id: "c1", type: "defuse" as const }, how: "steal" as const, fromId: "a" };

  it("names the card and where it came from", () => {
    expect(receivedNotice(got, () => "Ani")).toEqual({ line: "Kamu mengambil dari Ani", name: "Defuse" });
  });

  it("only records what the first view carries", () => {
    expect(announces(undefined, "3:c1")).toBe(false);
    expect(announces(null, "3:c1")).toBe(true);
    expect(announces("3:c1", "3:c1")).toBe(false);
    expect(announces("3:c1", null)).toBe(false);
  });
});

describe("forgetsPeek", () => {
  const pending = { id: 4, actorId: "a", type: "see-3" as const, combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };
  const next = { meId: "a", peek: [{ id: "c1", type: "skip" as const }], public: { pending: null } };

  it("shows a second look again, also at the same cards", () => {
    expect(forgetsPeek(null, { ...next, peek: null })).toBe(true);
    expect(forgetsPeek(pending, next)).toBe(true);
  });

  it("stays seen on polls, a cancelled look, and somebody else's", () => {
    expect(forgetsPeek(null, next)).toBe(false);
    expect(forgetsPeek(pending, { ...next, public: { pending } })).toBe(false);
    expect(forgetsPeek({ ...pending, nopes: 1 }, next)).toBe(false);
    expect(forgetsPeek({ ...pending, actorId: "b" }, next)).toBe(false);
  });
});

describe("onlyVoteChanged", () => {
  it("is true only while nothing a move answers to differs", () => {
    const view = { public: { phase: "turn", deadline: 10, log: [] }, hand: [{ id: "c1", type: "skip" }], blind: null } as unknown as Parameters<typeof onlyVoteChanged>[0];
    expect(onlyVoteChanged(view, { ...structuredClone(view), leave: { yes: 2 } } as typeof view)).toBe(true);
    expect(onlyVoteChanged(view, { ...view, hand: [] })).toBe(false);
    expect(onlyVoteChanged(view, { ...view, public: { ...view.public, deadline: 11 } })).toBe(false);
  });
});

describe("danger meter", () => {
  it("handles an empty pile", () => {
    expect(dangerPercent(1, 0)).toBe(0);
    expect(dangerPercent(3, 20)).toBe(15);
  });

  it("stays right in Good vs Evil when Armageddon eliminates a player without a bomb", () => {
    const server = createExplodingCatOnline(() => 0);
    let game = rig("good-vs-evil", [["armageddon"], ["favor"], ["nope"]], ["bomb", "bomb", "shuffle"]);
    const session = () => ({ publicState: {}, secretState: { game, names: {}, bots: [], done: [], actorId: "p1", actorSince: 0 }, settings: DEFAULT_SETTINGS });
    const run = (userId: string, intent: object, now: number) => {
      game = (server.applyIntent(session(), intent, { userId, isHost: false, now, onlineUserIds: [] }).secretState as { game: GameState }).game;
    };
    const check = () => expect(bombsInPile(game.public)).toBe(game.secret.drawPile.filter((card) => card.type === "bomb").length);
    run("p1", { type: "play", actionId: "a", cardId: cardId(game, "p1", "armageddon"), targetId: "p2" }, 100);
    game = (server.advance!(session(), 7000)!.secretState as { game: GameState }).game;
    run("p1", { type: "place-charms", actionId: "b", keep: "burnt-charm" }, 7100);
    check();
    run("p2", { type: "answer-duel", actionId: "c", swap: false }, 7200);
    expect(game.public.players.find((player) => player.id === "p1")).toMatchObject({ alive: false, bomb: null });
    check();
  });

  it("counts the bombs that are really in the pile, at every step of whole bot games", () => {
    let seed = 7;
    const random = (max: number) => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) % max;
    const server = createExplodingCatOnline(random);
    for (let round = 0; round < 20; round += 1) {
      const members = Array.from({ length: 4 }, (_, index) => ({ userId: `u${index}`, displayName: `U${index}` }));
      let stored = server.createRound(members, DEFAULT_SETTINGS);
      let now = Date.now();
      for (let turn = 0; turn < 600; turn += 1) {
        const session = { ...stored, settings: DEFAULT_SETTINGS };
        const { game } = stored.secretState as { game: GameState };
        if (game.public.phase === "game-over") break;
        expect(bombsInPile(game.public)).toBe(game.secret.drawPile.filter((card) => card.type === "bomb").length);
        const mover = members.map(({ userId }) => ({ userId, move: chooseBotMove(server.view(session, { userId, isHost: false }) as ExplodingCatView, "s") })).find((entry) => entry.move);
        now += 100;
        const next = mover ? server.applyIntent(session, { ...mover.move!, actionId: `${round}.${turn}` }, { userId: mover.userId, isHost: false, now, onlineUserIds: [] })
          : server.advance!(session, (now = game.public.deadline! + NOPE_GRACE_MS));
        stored = { ...stored, ...next! };
      }
      expect((stored.secretState as { game: GameState }).game.public.phase).toBe("game-over");
    }
  }, 30_000);
});

describe("lostNotice", () => {
  const nameOf = (id: string) => id.toUpperCase();
  const lost = { seq: 1, card: { id: "c", type: "nope" as const }, how: "steal" as const, byId: "dimas" };

  it("says who took which card, and keeps the name while the hand is hidden", () => {
    expect(lostNotice(lost, false, nameOf)).toEqual({ line: "DIMAS mengambil", name: "Nope", tail: "darimu" });
    expect(lostNotice(lost, true, nameOf).name).toBe("satu kartu");
    expect(lostNotice({ ...lost, how: "favor" }, false, nameOf)).toEqual({ line: "Kamu memberi", name: "Nope", tail: "ke DIMAS" });
  });
});

describe("fireLevel", () => {
  it("burns from the last owed turn and escalates at 4 and 6", () => {
    expect([1, 2, 3, 4, 5, 6, 12].map(fireLevel)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });
});

describe("attackNotice", () => {
  const players = [{ id: "a" }, { id: "b" }];
  const play = (seq: number, playerId: string, type: string) => ({ seq, kind: "play", playerId, cards: [type] });
  const table = (over: object) => ({ attacked: true, turnsOwed: 1, players, currentPlayerIndex: 1, pending: null, phase: "turn", log: [play(1, "a", "targeted-attack"), play(2, "b", "skip")], ...over }) as unknown as Parameters<typeof attackNotice>[0];

  it("names the attacker until the last owed turn, and nothing on an ordinary turn", () => {
    expect(attackNotice(table({}))).toEqual({ victimId: "b", attackerId: "a", card: "targeted-attack", turns: 1 });
    expect(attackNotice(table({ attacked: false }))).toBeNull();
    expect(attackNotice(table({ phase: "game-over" }))).toBeNull();
  });

  it("does not read a pair of Attacks as an attack", () => {
    const pair = { seq: 2, kind: "play", playerId: "b", cards: ["attack", "attack"] };
    expect(attackNotice(table({ log: [play(1, "a", "targeted-attack"), pair] }))).toMatchObject({ attackerId: "a", card: "targeted-attack" });
  });

  it("skips a cancelled attack and one still in its Nope window, and copes with a short log", () => {
    const log = [play(1, "a", "attack"), play(2, "b", "attack"), { seq: 3, kind: "cancelled", playerId: "b" }];
    expect(attackNotice(table({ log }))!.attackerId).toBe("a");
    expect(attackNotice(table({ log: [play(1, "a", "attack"), play(2, "b", "attack")], phase: "pending", pending: {} }))!.attackerId).toBe("a");
    expect(attackNotice(table({ log: [] }))).toMatchObject({ attackerId: null, card: null });
  });
});

describe("gapAt", () => {
  it("maps a finger on the pile to a gap, and stops at both ends", () => {
    expect([0, 100, 135, 200, 300, 999].map((y) => gapAt(y, 100, 200, 4))).toEqual([0, 0, 1, 2, 4, 4]);
    expect(gapAt(150, 100, 200, 0)).toBe(0);
  });
});

describe("duelLine", () => {
  it("says whether they swapped and who holds what", () => {
    const duel = { actorId: "a", targetId: "b", goldHolderId: "b", burntHolderId: "a", swapped: true };
    expect(duelLine(duel, (id) => id.toUpperCase())).toBe("Ditukar. B mendapat Godcat, A mendapat Devilcat.");
  });
});

describe("a play aimed at this player", () => {
  const players = [{ id: "a", alive: true }, { id: "b", alive: true }, { id: "c", alive: true }];
  const table = (pending: object, over: object = {}) => ({ phase: "pending", players, currentPlayerIndex: 0, direction: 1, log: [], pending: { id: 5, actorId: "a", type: "curse", combo: null, targetId: "b", named: null, nopes: 0, ...pending }, ...over }) as unknown as Parameters<typeof incomingHit>[0];

  it("flags only the player it is aimed at, a plain Attack meaning the next one", () => {
    expect(incomingHit(table({}), "b")?.playId).toBe(5);
    expect(incomingHit(table({}), "c")).toBeNull();
    expect(incomingHit(table({ type: "attack", targetId: null }), "b")).not.toBeNull();
    expect(incomingHit(table({ type: "attack", targetId: null }, { direction: -1 }), "c")).not.toBeNull();
    expect(incomingHit(table({ nopes: 1 }), "b")).toBeNull();
    expect(incomingHit(table({ actorId: "b" }), "b")).toBeNull();
  });

  it("knows whether it landed or was called off", () => {
    const hit = incomingHit(table({}), "b")!;
    expect(hitStage(hit, table({}))).toBe("pending");
    expect(hitStage(hit, table({}, { phase: "turn", pending: null, log: [{ seq: 5, kind: "play" }, { seq: 6, kind: "curse" }] }))).toBe("landed");
    expect(hitStage(hit, table({}, { phase: "turn", pending: null, log: [{ seq: 5, kind: "play" }, { seq: 7, kind: "cancelled" }] }))).toBe("off");
    // Trimmed from the capped log: nothing says how it ended, so nothing is said.
    expect(hitStage(hit, table({}, { phase: "turn", pending: null, log: [{ seq: 60, kind: "draw" }] }))).toBe("off");
  });

  it("promises no way to cancel in a deck without Nope", () => {
    const hit = incomingHit(table({ type: "attack", targetId: null }), "b")!;
    expect(hitLine(hit, "pending", "Ayu", 2)).toContain("Kalau tidak dibatalkan");
    expect(hitLine(hit, "pending", "Ayu", 2, false)).toBe("Ayu menyerangmu. Kamu harus jalan 2 giliran.");
  });

  it("says nothing after landing when the screen already shows it", () => {
    const hit = incomingHit(table({ type: "favor" }), "b")!;
    expect(hitLine(hit, "pending", "Ayu", 2)).toContain("meminta satu kartu");
    expect(hitLine(hit, "landed", "Ayu", 2)).toBeNull();
  });
});

describe("Zombie Kittens screen", () => {
  const hand = (...types: Parameters<typeof rig>[1][number]) => types.map((type, index) => ({ id: `${index}`, type }));
  const table = (alive: boolean) => ({ ...rig("party-pack", [["skip"], ["skip"], ["skip"]], ["skip"], false, false, false, true).public, players: [
    { id: "p0", alive: true, handCount: 1, bomb: null }, { id: "p1", alive, handCount: 1, bomb: null }, { id: "p2", alive: true, handCount: 1, bomb: null },
  ] });

  it("treats revive and dig as decisions on the clock", () => {
    for (const phase of ["revive", "dig"] as const) expect(topSheet({ ...quiet, mine: true, peek: true, phase })).toBe("decision");
  });

  it("lets a Clone save or Nope only on its holder's turn, over the right card", () => {
    expect(defuseCards(hand("zombie", "clone"), "zombie", true).map((card) => card.type)).toEqual(["zombie", "clone"]);
    expect(defuseCards(hand("clone"), "zombie", false)).toEqual([]);
    expect(defuseCards(hand("clone"), "skip", true)).toEqual([]);
    expect(nopeCard(hand("clone"), "nope", true)?.type).toBe("clone");
    expect(nopeCard(hand("clone", "nope"), "nope", true)?.type).toBe("nope");
    expect(nopeCard(hand("clone"), "nope", false)).toBeUndefined();
  });

  it("holds only the turn", () => {
    expect(holdLeft({ phase: "turn", holdUntil: 5000 }, 1000)).toBe(4000);
    expect(holdLeft({ phase: "turn", holdUntil: 5000 }, 6000)).toBe(0);
    expect(holdLeft({ phase: "pending", holdUntil: 5000 }, 1000)).toBe(0);
  });

  it("blocks turn cards while held, and dead-only plays with nobody dead", () => {
    const view = { public: table(true), meId: "p0", foreseeable: false };
    const draft = (type: "skip" | "shuffle-now" | "attack-dead" | "clairvoyance") => draftOf(hand(type), null);
    expect(playBlocked(draft("skip"), view, true)).toMatch(/ditahan/);
    expect(playBlocked(draft("shuffle-now"), view, true)).toBeNull();
    expect(playBlocked(draft("attack-dead"), view)).toMatch(/gugur/);
    expect(playBlocked(draft("attack-dead"), { ...view, public: table(false) })).toBeNull();
    expect(playBlocked(draft("clairvoyance"), view)).toMatch(/diintip/);
    expect(playBlocked(draft("clairvoyance"), { ...view, foreseeable: true })).toBeNull();
  });

  it("counts Attack of the Dead by the dead, and does not alarm the player being fed", () => {
    expect(attackTurns(table(false), "attack-dead")).toBe(3);
    expect(attackTurns({ ...table(false), attacked: true, turnsOwed: 2 }, "attack-dead")).toBe(5);
    expect(attackTurns(table(true), "attack")).toBe(2);
    const pending = { id: 1, actorId: "p0", type: "feed-dead" as const, combo: null, targetId: "p1", named: null, discardId: null, nopes: 0, lastNoperId: null };
    expect(incomingHit({ ...table(false), phase: "pending", pending }, "p1")).toBeNull();
    expect(incomingHit({ ...table(true), phase: "pending", pending: { ...pending, type: "attack-dead", targetId: null } }, "p1")).toMatchObject({ type: "attack-dead" });
  });

  it("says where Clairvoyance found the Cats, counted from the top", () => {
    expect(sightLine({ seq: 1, positions: [4, 0], count: 9 })).toBe("Cat yang diselipkan ada di posisi 1 dan 5 dari 9 kartu.\n(1 = teratas)");
    expect(sightLine({ seq: 1, positions: [], count: 9 })).toMatch(/Tidak ada/);
  });
});

describe("outOpen", () => {
  const out = { boom: true, over: false, out: true, leave: false, sheet: null, nope: false };

  it("never covers the Nope button of a player who is out", () => {
    expect(outOpen(out)).toBe(true);
    expect(outOpen({ ...out, nope: true })).toBe(false);
  });
});

describe("shuffledSince", () => {
  const log = [{ seq: 1, kind: "shuffle" as const, playerId: "p1" }, { seq: 2, kind: "draw" as const, playerId: "p1" }, { seq: 3, kind: "garbage" as const, playerId: "p2" }];
  it("finds the newest shuffle after what was already seen, and none otherwise", () => {
    expect(shuffledSince(log, 0)).toBe(3);
    expect(shuffledSince(log.slice(0, 2), 1)).toBeNull();
  });
});

describe("nopeConcernsMe", () => {
  const players = ["p1", "p2", "p3"].map((id) => ({ id, alive: true, handCount: 2, bomb: null }));
  const table = (pending: object, more: object = {}) => ({ players, currentPlayerIndex: 0, direction: 1 as const, turnsOwed: 1, log: [], pending: { id: 1, actorId: "p1", targetId: null, nopes: 0, ...pending } as never, ...more });
  it("is about the target, also after somebody Noped, and not about bystanders", () => {
    for (const nopes of [0, 1]) {
      expect(nopeConcernsMe(table({ type: "favor", targetId: "p2", nopes }), "p2")).toBe(true);
      expect(nopeConcernsMe(table({ type: "favor", targetId: "p2", nopes }), "p3")).toBe(false);
    }
    expect(nopeConcernsMe(table({ type: "attack" }), "p2")).toBe(true);
    expect(nopeConcernsMe(table({ type: "shuffle" }), "p2")).toBe(false);
  });
  it("is about a player whose own play was Noped, and everyone a card is taken from", () => {
    expect(nopeConcernsMe(table({ type: "shuffle", nopes: 1 }), "p1")).toBe(true);
    expect(nopeConcernsMe(table({ type: "garbage" }), "p3")).toBe(true);
    expect(nopeConcernsMe(table({ type: "grave-robber" }), "p3")).toBe(false);
    expect(nopeConcernsMe(table({ type: "potluck" }), "p3")).toBe(true);
    expect(nopeConcernsMe(table({ type: "feed-dead", targetId: "p2" }), "p3")).toBe(true);
    const dead = players.map((player) => ({ ...player, alive: player.id !== "p3" }));
    expect(nopeConcernsMe(table({ type: "grave-robber" }, { players: dead }), "p3")).toBe(true);
  });
  it("follows the direction of play, a Catomic on the next player, and a Nope of their own", () => {
    expect(nopeConcernsMe(table({ type: "attack" }, { direction: -1 }), "p3")).toBe(true);
    expect(nopeConcernsMe(table({ type: "catomic" }), "p2")).toBe(true);
    expect(nopeConcernsMe(table({ type: "catomic" }, { turnsOwed: 2 }), "p2")).toBe(false);
    const noped = [{ seq: 2, kind: "nope", playerId: "p3" }];
    expect(nopeConcernsMe(table({ type: "shuffle", nopes: 2 }, { log: noped }), "p3")).toBe(true);
    expect(nopeConcernsMe(table({ id: 5, type: "shuffle" }, { log: noped }), "p3")).toBe(false);
  });
});

describe("riskStage", () => {
  it("turns yellow at 25% and red at 50%", () => {
    expect([0, 24, 25, 49, 50, 100].map((percent) => riskStage(percent).key)).toEqual(["low", "low", "mid", "mid", "high", "high"]);
  });
});

describe("mutedAfterPress", () => {
  it("toggles once audio runs, and never mutes with the press that starts it", () => {
    expect([mutedAfterPress(false, true), mutedAfterPress(true, true), mutedAfterPress(false, false), mutedAfterPress(true, false)]).toEqual([true, false, false, false]);
  });
});
