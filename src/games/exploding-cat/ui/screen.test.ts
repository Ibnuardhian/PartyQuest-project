import { describe, expect, it } from "vitest";
import { createExplodingCatOnline } from "../server/online";
import { chooseBotMove } from "../bot";
import { DEFAULT_SETTINGS, type ExplodingCatView } from "../contract";
import type { GameState } from "../engine/engine";
import { cardId, rig } from "../engine/testing";
import { announces, bombsInPile, dangerPercent, duelLine, fireLevel, forgetsPeek, lostNotice, reinsertGap, nopeLine, positionLabel, receivedLine, receivedNotice, defuseCards, describePending, topSheet } from "./screen";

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

  it("does not name the card while the hand is hidden", () => {
    expect(receivedNotice(got, true, () => "Ani")).toEqual({ line: "Kamu mengambil dari Ani", name: "satu kartu" });
    expect(receivedNotice(got, false, () => "Ani").name).toBe("Defuse");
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
    game = (server.advance!(session(), 6000)!.secretState as { game: GameState }).game;
    run("p1", { type: "place-charms", actionId: "b", keep: "burnt-charm" }, 6100);
    check();
    run("p2", { type: "answer-duel", actionId: "c", swap: false }, 6200);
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
          : server.advance!(session, (now = game.public.deadline!));
        stored = { ...stored, ...next! };
      }
      expect((stored.secretState as { game: GameState }).game.public.phase).toBe("game-over");
    }
  });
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
  it("burns only for more than one turn and escalates at 4 and 6", () => {
    expect([1, 2, 3, 4, 5, 6, 12].map(fireLevel)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});

describe("reinsertGap", () => {
  it("stays within the pile", () => {
    expect((["top", "middle", "bottom"] as const).map((preset) => reinsertGap(preset, 7))).toEqual([0, 3, 7]);
    expect(reinsertGap("random", 7, () => 0)).toBe(0);
    expect(reinsertGap("random", 7, () => 0.999)).toBe(7);
  });
});

describe("duelLine", () => {
  it("says whether they swapped and who holds what", () => {
    const duel = { actorId: "a", targetId: "b", goldHolderId: "b", burntHolderId: "a", swapped: true };
    expect(duelLine(duel, (id) => id.toUpperCase())).toBe("Ditukar. B mendapat Godcat, A mendapat Devilcat.");
  });
});
