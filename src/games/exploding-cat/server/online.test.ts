import { AUTO_DRAW_MS, AUTO_DRAW_PEEK_MS, NOPE_GRACE_MS, timers, UNTIMED_MS } from "../rules";
import { describe, expect, it } from "vitest";
import { act, createAdapterSandbox, isDevError, isFinished, skipTime, stepBots, type AdapterSandbox } from "@/dev/adapter-sandbox";
import { OnlineGameError, type StoredSession } from "@/games/online-game";
import type { CardType, ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatTvView, type ExplodingCatView } from "@/games/exploding-cat/contract";
import { explodingCatBots } from "@/games/exploding-cat/dev/bots";
import { describeStep } from "@/games/exploding-cat/dev/describe";
import type { GameState } from "@/games/exploding-cat/engine/engine";
import { cardId, rig } from "@/games/exploding-cat/engine/testing";
import { refusalsToCancel } from "@/games/exploding-cat/rules";
import { TAKEOVER_MS } from "@/games/online-game";
import { explodingCatOnline as server, LEAVE_COOLDOWN_MS, LEAVE_VOTE_MS, OFFLINE_MS } from "@/games/exploding-cat/server/online";

/** A hand-picked table as the platform would store it; seats are "p1".."pN" and the clock starts at 0. */
function table(hands: CardType[][], drawPile: CardType[], profile: ProfileId = "original") {
  const game = rig(profile, hands, drawPile);
  const ids = game.public.players.map((player) => player.id);
  const names = Object.fromEntries(ids.map((id) => [id, id.toUpperCase()]));
  const session: StoredSession = { publicState: {}, secretState: { game, names, bots: [], done: [], actorId: ids[0], actorSince: 0 }, settings: DEFAULT_SETTINGS };
  return { game, ids, session };
}
const gameOf = (state: { secretState?: unknown }) => (state.secretState as { game: GameState }).game;
const ctx = (userId: string, now = 100) => ({ userId, isHost: false, now, onlineUserIds: [] });
const view = (session: StoredSession, userId: string) => server.view(session, { userId, isHost: false }) as ExplodingCatView | null;
const apply = (session: StoredSession, userId: string, intent: object, now?: number) => ({ ...session, ...server.applyIntent(session, intent, ctx(userId, now)) }) as StoredSession;
const refused = (action: () => unknown) => expect(action).toThrow(OnlineGameError);

/** The same table as a `/dev` sandbox, which applies the actions route's version rule. */
function sandboxOf({ ids, session }: ReturnType<typeof table>): AdapterSandbox {
  return { game: server, members: ids.map((userId) => ({ userId, displayName: userId })), settings: DEFAULT_SETTINGS, publicState: { phase: "turn", players: [] }, secretState: session.secretState, version: 1, clockOffset: 100 - Date.now() };
}

describe("settings and seats", () => {
  it("accepts the three editions and the Nope and turn lengths", () => {
    for (const profile of ["original", "party-pack", "good-vs-evil"]) expect(server.parseSettings({ profile, nopeSeconds: 3, turnSeconds: 60 })).toMatchObject({ profile });
    expect(server.parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(server.parseSettings({ ...DEFAULT_SETTINGS, nopeSeconds: 10, turnSeconds: 0 })).toMatchObject({ nopeSeconds: 10, turnSeconds: 0 });
    expect(server.parseSettings({ ...DEFAULT_SETTINGS, nopeSeconds: 2 })).toMatchObject({ nopeSeconds: 2 });
    for (const bad of [{ ...DEFAULT_SETTINGS, profile: "zombie" }, { ...DEFAULT_SETTINGS, nopeSeconds: 4 }, { ...DEFAULT_SETTINGS, turnSeconds: 5 }, { ...DEFAULT_SETTINGS, extra: 1 }]) refused(() => server.parseSettings(bad));
  });

  it.each([["original", 5], ["party-pack", 10], ["good-vs-evil", 5]] as const)("%s takes 2 to %i players", (profile, max) => {
    const members = (count: number) => Array.from({ length: count }, (_, index) => ({ userId: `u${index}`, displayName: `U${index}` }));
    const settings = { ...DEFAULT_SETTINGS, profile };
    for (const count of [2, max]) expect(server.createRound(members(count), settings).publicState.players).toHaveLength(count);
    refused(() => server.createRound(members(1), settings));
    refused(() => server.createRound(members(max + 1), settings));
  });
});

describe("Imploding pack", () => {
  const on = { ...DEFAULT_SETTINGS, profile: "original", imploding: true } as const;
  const members = (count: number) => Array.from({ length: count }, (_, index) => ({ userId: `u${index}`, displayName: `U${index}` }));

  it("reads settings stored without it as off, and refuses it with Good vs Evil", () => {
    expect(server.parseSettings({ profile: "original", nopeSeconds: 3, turnSeconds: 30 })).toMatchObject({ imploding: false });
    expect(server.createRound(members(2), { profile: "original", nopeSeconds: 3, turnSeconds: 30 }).publicState).toMatchObject({ imploding: false, direction: 1 });
    expect(() => server.parseSettings({ ...on, profile: "good-vs-evil" })).toThrow("Good vs Evil");
    expect(server.createRound(members(6), on).publicState.players).toHaveLength(6);
    refused(() => server.createRound(members(7), on));
  });

  it("tells everyone only that the face-up card is on top, never where it lies", () => {
    const game = rig("original", [["skip"], ["skip"]], ["imploding", "shuffle", "favor", "nope"], true);
    let { session } = table([["skip"], ["skip"]], ["shuffle"]);
    session = { ...session, secretState: { ...(session.secretState as object), game } };
    session = apply(session, "p1", { type: "draw", actionId: "a" });
    session = apply(session, "p1", { type: "reinsert", actionId: "b", position: 2 });
    const hidden = gameOf(session).secret.drawPile.map((card) => card.id);
    for (const userId of ["p1", "p2"]) {
      const seen = view(session, userId)!;
      expect(seen.public).toMatchObject({ implodingFaceUp: true, implodingOnTop: false, danger: null });
      const json = JSON.stringify(seen);
      for (const id of hidden) expect(json).not.toContain(`"${id}"`);
      expect(json).not.toContain("position");
    }
  });
});

describe("Streaking views", () => {
  const streaking = (hands: CardType[][], drawPile: CardType[]) => {
    const game = rig("party-pack", hands, drawPile, false, true);
    const names = { p1: "P1", p2: "P2" };
    const session: StoredSession = { publicState: {}, secretState: { game, names, bots: [], done: [], actorId: "p1", actorSince: 0 }, settings: DEFAULT_SETTINGS };
    return { game, session };
  };

  it("never sends a cursed player the identity of their own cards, the marked one included", () => {
    const { game, session } = streaking([["skip", "defuse", "favor"], ["nope"]], ["shuffle", "see-3"]);
    game.public.players[0]!.cursed = true;
    game.secret.hands.p1![0]!.marked = true;
    game.secret.received = {};
    const mine = view(session, "p1")!;
    expect(mine.hand).toEqual([]);
    expect(mine.blind!.map((card) => card.id)).toEqual(["x0-0", "x0-1", "x0-2"]);
    expect(mine.blind!.filter((card) => card.marked)).toHaveLength(1);
    expect(mine.marked).toEqual([]);
    for (const card of game.secret.hands.p1!) expect(JSON.stringify(mine)).not.toContain(`"${card.id}"`);
    // The others see the marked card face up.
    expect(view(session, "p2")!.marked).toEqual([{ playerId: "p1", card: game.secret.hands.p1![0] }]);
    // An id learnt before the curse is refused; a face-down position is taken.
    refused(() => apply(session, "p1", { type: "play", actionId: "a", cardId: game.secret.hands.p1![0]!.id }));
    expect(gameOf(apply(session, "p1", { type: "play", actionId: "b", cardId: "x0-0" })).secret.hands.p1!.length).toBeLessThanOrEqual(3);
  });

  it("tells nobody else about a held Cat", () => {
    const { game, session } = streaking([["streaking"], ["skip"]], ["bomb", "skip"]);
    const after = apply(session, "p1", { type: "draw", actionId: "a" });
    const held = gameOf(after).secret.hands.p1!.find((card) => card.type === "bomb")!;
    expect(view(after, "p1")!.hand).toContainEqual(held);
    expect(JSON.stringify(view(after, "p2"))).not.toContain(`"${held.id}"`);
    expect(view(after, "p2")!.public.log.at(-1)).toMatchObject({ kind: "draw" });
    expect(game.public.streaking).toBe(true);
  });

  it("accepts Garbage choices from the same version and refuses one for another Garbage", () => {
    const { session } = streaking([["garbage", "skip"], ["favor", "nope"]], ["see-3", "shuffle"]);
    let next = apply(session, "p1", { type: "play", actionId: "a", cardId: cardId(gameOf(session), "p1", "garbage") });
    next = { ...next, ...server.advance(next, 100 + 7000)! };
    const playId = gameOf(next).public.pending!.id;
    expect(view(next, "p1")!.waitingOnId).toBeNull();
    const intent = { type: "garbage", actionId: "b", cardId: cardId(gameOf(next), "p2", "favor"), playId };
    expect(server.retryOnConflict!(intent)).toBe(true);
    refused(() => apply(next, "p2", { ...intent, playId: playId + 1 }, 6200));
    next = apply(next, "p2", intent, 6200);
    expect(view(next, "p1")!.public.garbage!.waiting).toEqual(["p1"]);
    expect(JSON.stringify(view(next, "p1"))).not.toContain(`"${intent.cardId}"`);
  });

  it("cuts Garbage short only when everyone still choosing is offline", () => {
    const { session } = streaking([["garbage", "skip"], ["favor", "nope"]], ["see-3", "shuffle"]);
    let next = apply(session, "p1", { type: "play", actionId: "a", cardId: cardId(gameOf(session), "p1", "garbage") });
    // Room for the offline rule to bite before the turn clock does.
    gameOf(next).public.settings.turnMs = 120_000;
    next = { ...next, ...server.advance(next, 100 + 7000)! };
    const later = 100 + 7000 + OFFLINE_MS;
    expect(server.advance(next, later, { lastSeenAt: { p1: later, p2: 0 } })).toBeNull();
    const done = { ...next, ...server.advance(next, later, { lastSeenAt: { p1: 0, p2: 0 } })! };
    expect(gameOf(done).public).toMatchObject({ phase: "turn", drawPileCount: 4 });
  });

  it("cancels the vote after one refusal up to four humans, two from five", () => {
    expect([1, 2, 3, 4, 5, 10].map(refusalsToCancel)).toEqual([1, 1, 1, 1, 2, 2]);
    for (const [players, refusals] of [[3, 1], [4, 1], [5, 2], [7, 2]] as const) {
      let next = table(Array.from({ length: players }, () => ["skip"] as CardType[]), ["see-3"], "party-pack").session;
      const host = { userId: "p1", isHost: true, now: 100, onlineUserIds: [] };
      next = { ...next, ...server.applyIntent(next, { type: "leave-propose", actionId: "a" }, host) } as StoredSession;
      for (let no = 1; no <= refusals; no += 1) {
        expect(view(next, "p1")!.leave).not.toBeNull();
        next = apply(next, `p${no + 1}`, { type: "leave-vote", actionId: `n${no}`, proposal: 1, agree: false });
      }
      expect(view(next, "p1")).toMatchObject({ leave: null, leaveReadyAt: 100 + LEAVE_COOLDOWN_MS });
    }
  });

  it("sends a cursed player no receipt, so a card given away is not told apart", () => {
    const { game, session } = streaking([["skip", "favor"], ["nope"]], ["see-3", "shuffle"]);
    game.public.players[0]!.cursed = true;
    game.secret.received = { p1: { seq: 1, card: game.secret.hands.p1![0]!, how: "favor", fromId: "p2" } };
    expect(view(session, "p1")!.received).toBeNull();
  });

  it("allows the pack with Original and Party Pack only", () => {
    expect(server.parseSettings({ ...DEFAULT_SETTINGS, streaking: true })).toMatchObject({ streaking: true });
    expect(server.parseSettings({ profile: "original", nopeSeconds: 5, turnSeconds: 30 })).toMatchObject({ streaking: false });
    refused(() => server.parseSettings({ ...DEFAULT_SETTINGS, profile: "good-vs-evil", streaking: true }));
  });
});

describe("view", () => {
  it("shows a player their own hand and nothing else hidden", () => {
    const { session, game } = table([["skip", "defuse"], ["nope", "attack"]], ["bomb", "shuffle", "favor", "see-3"]);
    const mine = view(session, "p1")!;
    expect(mine.hand).toEqual(game.secret.hands.p1);
    const json = JSON.stringify(mine);
    for (const card of [...game.secret.hands.p2!, ...game.secret.drawPile, ...game.secret.removed]) expect(json).not.toContain(`"${card.id}"`);
    expect(Object.keys(mine).sort()).toEqual(["blind", "duelKeep", "hand", "held", "isHost", "leave", "leaveReadyAt", "lost", "marked", "meId", "passed", "peek", "pick", "players", "public", "received", "staged", "waitingOnId"]);
    expect(view(session, "stranger")).toBeNull();
  });

  it("keeps a look at the top cards with the one who looked", () => {
    let { session } = table([["see-3"], ["skip"]], ["bomb", "shuffle", "favor", "nope"]);
    session = apply(session, "p1", { type: "play", actionId: "a", cardId: cardId(gameOf(session), "p1", "see-3") });
    session = { ...session, ...server.advance(session, 7000)! } as StoredSession;
    expect(view(session, "p1")!.peek!.map((card) => card.type)).toEqual(["bomb", "shuffle", "favor"]);
    expect(view(session, "p2")!.peek).toBeNull();
    const json = JSON.stringify(view(session, "p2"));
    for (const card of gameOf(session).secret.drawPile) expect(json).not.toContain(`"${card.id}"`);
  });

  it("keeps an unfinished play, and both charms' places, to the players entitled to them", () => {
    const { session } = table([["favor"], ["skip"]], ["shuffle"]);
    const staged = apply(session, "p1", { type: "play", actionId: "a", cardId: cardId(gameOf(session), "p1", "favor") });
    expect(view(staged, "p1")!.staged).toMatchObject({ type: "favor" });
    expect(view(staged, "p2")!.staged).toBeNull();

    let duel = table([["armageddon"], ["favor"]], ["shuffle"], "good-vs-evil").session;
    duel = apply(duel, "p1", { type: "play", actionId: "a", cardId: cardId(gameOf(duel), "p1", "armageddon"), targetId: "p2" });
    duel = { ...duel, ...server.advance(duel, 7000)! } as StoredSession;
    duel = apply(duel, "p1", { type: "place-charms", actionId: "b", keep: "burnt-charm" }, 6100);
    expect(view(duel, "p1")!.duelKeep).toBe("burnt-charm");
    expect(view(duel, "p2")!.duelKeep).toBeNull();
    for (const card of gameOf(duel).secret.duel) for (const id of ["p1", "p2"]) expect(JSON.stringify(view(duel, id))).not.toContain(`"${card.id}"`);
  });
});

describe("nothing hidden reaches another player", () => {
  it("gives the same view whatever the hidden cards are", () => {
    const one = table([["skip", "defuse"], ["nope", "attack"], ["favor"]], ["bomb", "shuffle", "see-3", "favor"]);
    const other = table([["skip", "defuse"], ["nope", "attack"], ["favor"]], ["bomb", "shuffle", "see-3", "favor"]);
    const { hands, drawPile } = other.game.secret;
    other.game.secret.drawPile = drawPile.toReversed();
    [hands.p2, hands.p3] = [[hands.p3![0]!, hands.p2![1]!], [hands.p2![0]!]];
    expect(view(other.session, "p1")).toEqual(view(one.session, "p1"));
  });

  it("does not tell where the bomb was put back", () => {
    const base = table([["defuse"], ["skip"]], ["bomb", "shuffle", "favor", "see-3"]);
    let session = apply(base.session, "p1", { type: "draw", actionId: "a" });
    session = apply(session, "p1", { type: "defuse", actionId: "b", cardId: cardId(gameOf(session), "p1", "defuse") });
    const [top, bottom] = [0, 3].map((position) => apply(session, "p1", { type: "reinsert", actionId: "c", position }));
    expect(gameOf(top!).secret.drawPile).not.toEqual(gameOf(bottom!).secret.drawPile);
    expect(top!.publicState).toEqual(bottom!.publicState);
    for (const id of ["p1", "p2"]) expect(view(top!, id)).toEqual(view(bottom!, id));
  });

  it("shows the card taken by Raising Heck to its taker only", () => {
    const base = table([["raising-heck"], ["nope"]], ["shuffle", "favor"], "good-vs-evil");
    let session = apply(base.session, "p1", { type: "play", actionId: "a", cardId: cardId(base.game, "p1", "raising-heck") });
    session = { ...session, ...server.advance(session, 7000)! } as StoredSession;
    const held = gameOf(session).secret.held!;
    expect(view(session, "p1")!.held).toEqual(held);
    expect(view(session, "p2")!.held).toBeNull();
    expect(JSON.stringify([view(session, "p2"), session.publicState])).not.toContain(`"${held.id}"`);
  });

  it("refuses another player's card exactly like a card that does not exist", () => {
    const { session, game } = table([["skip"], ["attack"]], ["shuffle"]);
    const refusal = (cardId: string) => {
      try {
        apply(session, "p1", { type: "play", actionId: "a", cardId });
      } catch (error) {
        return (error as OnlineGameError).message;
      }
      return "accepted";
    };
    expect(refusal(game.secret.hands.p2![0]!.id)).toBe(refusal("c999"));
    expect(refusal(game.secret.drawPile[0]!.id)).toBe(refusal("c999"));
  });
});

describe("reconnect", () => {
  it("a refreshed phone gets its unfinished decision back, on the same clock", () => {
    const base = table([["favor"], ["skip"]], ["shuffle"]);
    const session = apply(base.session, "p1", { type: "play", actionId: "a", cardId: cardId(base.game, "p1", "favor") });
    const before = view(session, "p1")!;
    expect(before.staged).toMatchObject({ type: "favor" });
    expect(server.advance(session, 20_000, { lastSeenAt: { p1: 20_000, p2: 20_000 } })).toBeNull();
    expect(view(session, "p1")).toEqual(before);
    // Choosing a target stays on the turn's clock.
    expect(before.public.deadline).toBe(30_000);
  });

  it("does not let the offline rule close a Nope window early", () => {
    const base = table([["skip"], ["nope"]], ["shuffle"]);
    const session = apply(base.session, "p1", { type: "play", actionId: "a", cardId: cardId(base.game, "p1", "skip") });
    gameOf(session).public.deadline = 120_000;
    expect(server.advance(session, OFFLINE_MS * 2, { lastSeenAt: {} })).toBeNull();
  });

  it("gives a card for an offline Favor target, counted from when they were asked", () => {
    const base = table([["favor"], ["skip", "attack"]], ["shuffle"]);
    let session = apply(base.session, "p1", { type: "play", actionId: "a", cardId: cardId(base.game, "p1", "favor"), targetId: "p2" });
    session = { ...session, ...server.advance(session, 7000)! } as StoredSession;
    gameOf(session).public.deadline = 120_000;
    const presence = { lastSeenAt: { p1: 60_000, p2: 0 } };
    expect(server.advance(session, 7000 + OFFLINE_MS - 1, presence)).toBeNull();
    expect(gameOf(server.advance(session, 7000 + OFFLINE_MS, presence)!).secret.hands.p2).toHaveLength(1);
  });
});

describe("repeats and races", () => {
  const nopeTable = () => {
    const base = table([["skip"], ["nope", "nope"], ["nope"]], ["shuffle", "favor"]);
    const sandbox = act(sandboxOf(base), "p1", { type: "play", actionId: "play", cardId: cardId(base.game, "p1", "skip") }, 1).sandbox;
    const game = gameOf(sandbox);
    const nope = (userId: string, actionId: string) => ({ type: "nope", actionId, cardId: cardId(gameOf(sandbox), userId, "nope"), playId: game.public.pending!.id, nopes: 0 });
    return { sandbox, nope };
  };

  it("a double tap of a turn move acts once: the second has a stale version, or a used actionId", () => {
    const base = table([["defuse"], ["defuse"]], ["shuffle", "favor", "see-3"]);
    const draw = { type: "draw", actionId: "tap" };
    const first = act(sandboxOf(base), "p1", draw, 1).sandbox;
    expect(act(first, "p1", draw, 1).error).toMatchObject({ status: 409, code: "version_conflict" });
    const again = act(first, "p1", draw, first.version);
    expect(again.error).toMatchObject({ status: 409, code: "version_conflict" });
    expect(gameOf(again.sandbox)).toEqual(gameOf(first));
  });

  it("a double tap of a Nope spends one Nope", () => {
    const { sandbox, nope } = nopeTable();
    const tap = nope("p2", "tap");
    const once = act(sandbox, "p2", tap, 2).sandbox;
    const twice = act(once, "p2", tap, 2);
    expect(twice.error).toMatchObject({ status: 409, code: "version_conflict" });
    expect(gameOf(twice.sandbox).public.pending!.nopes).toBe(1);
    expect(gameOf(twice.sandbox).secret.hands.p2).toHaveLength(1);
  });

  it("of two Nopes sent at once only the first counts; the other keeps its card", () => {
    const { sandbox, nope } = nopeTable();
    const [second, third] = [nope("p2", "x"), nope("p3", "y")];
    const after = act(sandbox, "p2", second, 2).sandbox;
    const late = act(after, "p3", third, 2);
    expect(late.error).toMatchObject({ status: 409, code: "invalid_action" });
    expect(gameOf(late.sandbox).public.pending!.nopes).toBe(1);
    expect(gameOf(late.sandbox).secret.hands.p3).toHaveLength(1);
  });

  it("asks only Nope holders, and runs the play at once when all of them say Tidak", () => {
    const { session, game } = table([["shuffle"], ["nope"], ["nope"], []], ["see-3"]);
    const played = apply(session, "p1", { type: "play", actionId: "1", cardId: cardId(game, "p1", "shuffle") }, 0);
    const answer = { type: "nope-pass", playId: gameOf(played).public.pending!.id, nopes: 0 };
    const one = apply(played, "p2", { ...answer, actionId: "2" }, 100);
    // Somebody has not answered yet, and the clock is not restarted by the first answer.
    expect(gameOf(one).public).toMatchObject({ phase: "pending", deadline: gameOf(played).public.deadline });
    refused(() => apply(one, "p2", { ...answer, actionId: "3" }, 200));
    refused(() => apply(one, "p1", { ...answer, actionId: "4" }, 200));
    refused(() => apply(one, "p4", { ...answer, actionId: "6" }, 200));
    // Only the one who answered is told so.
    expect(["p1", "p2", "p3"].map((id) => (server.view(one, { userId: id, isHost: false }) as ExplodingCatView).passed)).toEqual([false, true, false]);
    expect(JSON.stringify(one.publicState)).not.toContain("passed");
    expect(gameOf(apply(one, "p3", { ...answer, actionId: "5" }, 300)).public.phase).toBe("turn");
  });

  it("asks again after a Nope", () => {
    const { session, game } = table([["shuffle", "nope"], ["nope", "nope"], ["nope"]], ["see-3"]);
    const played = apply(session, "p1", { type: "play", actionId: "1", cardId: cardId(game, "p1", "shuffle") }, 0);
    const playId = gameOf(played).public.pending!.id;
    const passed = apply(played, "p3", { type: "nope-pass", actionId: "2", playId, nopes: 0 }, 100);
    const noped = apply(passed, "p2", { type: "nope", actionId: "3", cardId: cardId(game, "p2", "nope"), playId, nopes: 0 }, 200);
    expect((server.view(noped, { userId: "p3", isHost: false }) as ExplodingCatView).passed).toBe(false);
    const one = apply(noped, "p3", { type: "nope-pass", actionId: "4", playId, nopes: 1 }, 300);
    expect(gameOf(one).public.phase).toBe("pending");
    expect(gameOf(apply(one, "p1", { type: "nope-pass", actionId: "5", playId, nopes: 1 }, 400)).public.phase).toBe("turn");
  });

  it("never runs out a turn without a limit, but keeps the Nope clock and moves an offline player on", () => {
    const { session, game } = table([["shuffle"], ["nope"]], ["see-3", "favor"]);
    game.public.settings = timers({ nopeSeconds: 10, turnSeconds: 0 });
    game.public.deadline = UNTIMED_MS;
    const later = 10 * 60_000;
    expect(server.advance(session, later, { lastSeenAt: { p1: later, p2: later } })).toBeNull();
    expect(server.advance(session, later, { lastSeenAt: { p1: 0, p2: later } })).not.toBeNull();
    const played = apply(session, "p1", { type: "play", actionId: "1", cardId: cardId(game, "p1", "shuffle") }, 0);
    expect(gameOf(played).public.deadline).toBe(10_000);
  });

  it("runs the play when a cursed player's wrong guess takes the last card that could answer", () => {
    const { session, game } = table([["shuffle"], ["nope"], ["favor"]], ["see-3"]);
    game.public.players[2]!.cursed = true;
    const played = apply(session, "p1", { type: "play", actionId: "1", cardId: cardId(game, "p1", "shuffle") }, 0);
    const playId = gameOf(played).public.pending!.id;
    const said = apply(played, "p2", { type: "nope-pass", actionId: "2", playId, nopes: 0 }, 100);
    expect(gameOf(said).public.phase).toBe("pending");
    const guessed = apply(said, "p3", { type: "nope", actionId: "3", cardId: (server.view(said, { userId: "p3", isHost: false }) as ExplodingCatView).blind![0]!.id, playId, nopes: 0 }, 200);
    expect(gameOf(guessed).public.phase).toBe("turn");
  });

  it("does not stretch the window with a Tidak in the grace, and keeps that Tidak final", () => {
    const { session, game } = table([["shuffle"], ["nope"], ["nope"]], ["see-3"]);
    const played = apply(session, "p1", { type: "play", actionId: "1", cardId: cardId(game, "p1", "shuffle") }, 0);
    const { deadline, pending } = gameOf(played).public;
    const pass = { type: "nope-pass", playId: pending!.id, nopes: 0 };
    const late = apply(played, "p3", { ...pass, actionId: "2" }, deadline! + NOPE_GRACE_MS - 1);
    expect(gameOf(late).public.deadline).toBe(deadline);
    const nope = { type: "nope", cardId: cardId(game, "p2", "nope"), playId: pending!.id, nopes: 0 };
    refused(() => apply(late, "p2", { ...nope, actionId: "3" }, deadline! + NOPE_GRACE_MS));
    const said = apply(played, "p2", { ...pass, actionId: "4" }, 100);
    refused(() => apply(said, "p2", { ...nope, actionId: "5" }, 200));
  });

  it("still counts a Nope that arrives just after the window's end", () => {
    const { session, game } = table([["shuffle"], ["nope"]], ["see-3"]);
    const played = apply(session, "p1", { type: "play", actionId: "1", cardId: cardId(game, "p1", "shuffle") }, 0);
    const { deadline, pending } = gameOf(played).public;
    const nope = { type: "nope", actionId: "2", cardId: cardId(game, "p2", "nope"), playId: pending!.id, nopes: 0 };
    expect(server.advance(played, deadline! + NOPE_GRACE_MS - 1)).toBeNull();
    expect(gameOf(apply(played, "p2", nope, deadline! + NOPE_GRACE_MS - 1)).public.pending!.nopes).toBe(1);
    refused(() => apply(played, "p2", nope, deadline! + NOPE_GRACE_MS));
  });

  it("a replayed Nope never makes a new version, or it could keep staling the current player's move", () => {
    const { sandbox, nope } = nopeTable();
    const tap = nope("p2", "tap");
    const once = act(sandbox, "p2", tap, 2).sandbox;
    // The window closes, the turn passes, and the old request is sent again.
    const later = skipTime(once, 7);
    expect(gameOf(later).public.phase).toBe("turn");
    const replay = act(later, "p2", tap, 2);
    expect(replay.error).toBeDefined();
    expect(replay.sandbox.version).toBe(later.version);
  });

  it("a Nope for an earlier play never lands on a later one", () => {
    const base = table([["skip"], ["nope", "skip"], ["nope"]], ["shuffle", "favor"]);
    let sandbox = act(sandboxOf(base), "p1", { type: "play", actionId: "1", cardId: cardId(base.game, "p1", "skip") }, 1).sandbox;
    const stale = { type: "nope", actionId: "late", cardId: cardId(base.game, "p3", "nope"), playId: gameOf(sandbox).public.pending!.id, nopes: 0 };
    sandbox = skipTime(sandbox, 7);
    sandbox = act(sandbox, "p2", { type: "play", actionId: "2", cardId: cardId(base.game, "p2", "skip") }, sandbox.version).sandbox;
    const late = act(sandbox, "p3", stale, 2);
    expect(late.error).toMatchObject({ status: 409, code: "invalid_action" });
    expect(gameOf(late.sandbox)).toEqual(gameOf(sandbox));
  });

  it("only Nope and Tidak are re-applied on a newer version", () => {
    expect(server.retryOnConflict!({ type: "nope-pass", actionId: "a", playId: 1, nopes: 0 })).toBe(true);
    expect(server.retryOnConflict!({ type: "nope", actionId: "a", cardId: "c1", playId: 1, nopes: 0 })).toBe(true);
    expect(server.retryOnConflict!({ type: "draw", actionId: "a" })).toBe(false);
    expect(server.retryOnConflict!({ type: "nope" })).toBe(false);
  });

  it("refuses intents without an actionId, out of turn, or with someone else's card", () => {
    const { session, game } = table([["skip"], ["attack"]], ["shuffle"]);
    refused(() => apply(session, "p1", { type: "draw" }));
    refused(() => apply(session, "p2", { type: "draw", actionId: "a" }));
    refused(() => apply(session, "p1", { type: "play", actionId: "a", cardId: game.secret.hands.p2![0]!.id }));
    refused(() => apply(session, "stranger", { type: "draw", actionId: "a" }));
  });
});

describe("server time", () => {
  it("applies a timeout only at the deadline", () => {
    const { session } = table([["defuse"], ["defuse"]], ["shuffle", "favor"]);
    expect(server.advance(session, 29_999)).toBeNull();
    expect(gameOf(server.advance(session, 30_000)!).public.log.map((event) => event.kind)).toEqual(["timeout", "draw"]);
  });

  it("times an offline player out early, counted from their turn or last heartbeat", () => {
    const { session, game } = table([["defuse"], ["defuse"]], ["shuffle", "favor"]);
    game.public.deadline = 120_000;
    const seen = (at: number) => ({ lastSeenAt: { p1: at, p2: OFFLINE_MS } });
    expect(server.advance(session, OFFLINE_MS - 1, seen(0))).toBeNull();
    expect(server.advance(session, OFFLINE_MS + 5000, seen(7000))).toBeNull();
    const next = gameOf(server.advance(session, OFFLINE_MS, seen(0))!);
    expect(next.public.log.at(-1)).toMatchObject({ kind: "draw", playerId: "p1" });
    expect(next.public.deadline).toBe(OFFLINE_MS + 30_000);
  });

  it("a finished game is stored as \"finished\" and scores the winner", () => {
    const { session } = table([[], ["skip"]], ["bomb"]);
    const done = apply(session, "p1", { type: "draw", actionId: "a" });
    expect((done.publicState as { phase: string }).phase).toBe("finished");
    expect(view(done, "p1")!.public.phase).toBe("game-over");
    expect(server.roundPoints!(done)).toEqual({ p2: 1 });
    expect(server.advance(done, 1_000_000)).toBeNull();
  });
});

describe("public log", () => {
  it("tells the story without naming a hidden card or a position", () => {
    let { session } = table([["skip"], ["favor", "defuse"], ["defuse", "cat-taco"]], ["see-3", "bomb", "shuffle"]);
    const lines: string[] = [];
    let seen: unknown = null;
    const step = (next: StoredSession) => {
      lines.push(...describeStep(seen, next.publicState));
      seen = next.publicState;
      session = next;
    };
    const window = () => ({ ...session, ...server.advance(session, gameOf(session).public.deadline! + NOPE_GRACE_MS)! }) as StoredSession;
    step(apply(session, "p1", { type: "draw", actionId: "1" }, 0));
    step(apply(session, "p2", { type: "play", actionId: "2", cardId: cardId(gameOf(session), "p2", "favor"), targetId: "p3" }, 0));
    step(window());
    step(apply(session, "p3", { type: "give", actionId: "3", cardId: cardId(gameOf(session), "p3", "cat-taco") }, 5001));
    step(apply(session, "p2", { type: "draw", actionId: "4" }, 5002));
    step(apply(session, "p2", { type: "defuse", actionId: "5", cardId: cardId(gameOf(session), "p2", "defuse") }, 5003));
    step(apply(session, "p2", { type: "reinsert", actionId: "6", position: 1 }, 5004));
    expect(lines).toEqual([
      "P1 menarik kartu.",
      "P2 memainkan Favor ke P3.",
      "P3 memberi satu kartu ke P2.",
      "P2 menarik Exploding Cat!",
      "P2 menjinakkan dengan Defuse.",
      "P2 menyelipkan Exploding Cat kembali ke tumpukan.",
    ]);
  });
});

describe("/dev bench", () => {
  it("finishes a round with the bench bots, and the log holds nothing secret", () => {
    const created = createAdapterSandbox(server, 5, DEFAULT_SETTINGS);
    if (isDevError(created)) throw new Error(created.message);
    let sandbox = created;
    const lines: string[] = [];
    for (let step = 0; step < 2000 && !isFinished(sandbox); step += 1) {
      const next = stepBots(sandbox, explodingCatBots, null);
      lines.push(...describeStep(sandbox.publicState, next.publicState));
      for (const event of (next.publicState as unknown as { log: object[] }).log) {
        expect(JSON.stringify(event)).not.toMatch(/"c\d+"|position/);
      }
      sandbox = next;
    }
    expect(isFinished(sandbox)).toBe(true);
    expect(lines.at(-1)).toMatch(/menang!$/);
    expect(lines.filter((line) => line.endsWith("gugur."))).toHaveLength(4);
    for (const line of lines) expect(line).not.toMatch(/undefined|null|c\d+/);
  });
});

describe("face-down pick", () => {
  const picking = (hand: CardType[], profile: ProfileId = "original") => {
    const base = table([["cat-taco", "cat-taco"], hand, ["favor"]], ["shuffle"], profile);
    const cardIds = base.game.secret.hands.p1!.map((card) => card.id);
    const session = apply(base.session, "p1", { type: "combo", actionId: "a", cardIds, targetId: "p2" });
    return { ...session, ...server.advance(session, 7000)! } as StoredSession;
  };

  it("shows the thief a count and the gold charm's place, and nobody else anything", () => {
    const session = picking(["gold-charm", "defuse", "favor"], "good-vs-evil");
    const theirs = gameOf(session).secret.hands.p2!;
    expect(view(session, "p1")!.pick).toEqual({ targetId: "p2", count: 3, charmAt: theirs.findIndex((card) => card.type === "gold-charm"), marked: [] });
    expect(view(session, "p2")!.pick).toBeNull();
    expect(view(session, "p3")!.pick).toBeNull();
    for (const id of ["p1", "p3"]) for (const card of theirs) expect(JSON.stringify(view(session, id))).not.toContain(`"${card.id}"`);
    expect(view(picking(["defuse"]), "p1")!.pick).toEqual({ targetId: "p2", count: 1, charmAt: null, marked: [] });
  });

  it("picks for an offline thief, and refuses anyone else", () => {
    const session = picking(["defuse", "favor"]);
    refused(() => apply(session, "p2", { type: "pick-card", actionId: "b", index: 0 }, 6100));
    refused(() => apply(session, "p1", { type: "pick-card", actionId: "b", index: 2 }, 6100));
    gameOf(session).public.deadline = 120_000;
    const next = server.advance(session, 7000 + OFFLINE_MS, { lastSeenAt: { p1: 0, p2: 60_000, p3: 60_000 } })!;
    expect(gameOf(next).public.phase).toBe("turn");
    expect(gameOf(next).secret.hands.p1).toHaveLength(1);
  });
});

it("names bots after scientists, within the name limit", () => {
  expect(server.botNames!.slice(0, 3)).toEqual(["Bot Arrhenius", "Bot Bohr", "Bot Curie"]);
  expect(new Set(server.botNames).size).toBe(26);
  for (const name of server.botNames!) expect([...name].length).toBeLessThanOrEqual(24);
});

describe("received card", () => {
  it("is told to the receiver alone, and only while still held", () => {
    let { session } = table([["favor"], ["skip", "attack"]], ["shuffle", "nope"]);
    session = apply(session, "p1", { type: "play", actionId: "a", cardId: cardId(gameOf(session), "p1", "favor"), targetId: "p2" });
    session = { ...session, ...server.advance(session, 7000)! } as StoredSession;
    const given = cardId(gameOf(session), "p2", "attack");
    session = apply(session, "p2", { type: "give", actionId: "b", cardId: given }, 6100);
    expect(view(session, "p1")!.received).toMatchObject({ card: { id: given }, how: "favor", fromId: "p2" });
    expect(view(session, "p2")!.received).toBeNull();
    expect(JSON.stringify(session.publicState)).not.toContain(given);
    session = apply(session, "p1", { type: "draw", actionId: "c" }, 6200);
    expect(view(session, "p1")!.received).toMatchObject({ card: { type: "shuffle" }, how: "draw" });
    expect(view(session, "p2")!.received).toBeNull();
  });

  it.each([["pair", ["cat-taco", "cat-taco"]], ["triple", ["cat-taco", "cat-taco", "cat-taco"]]] as const)("a %s steal is told to the thief, and the victim's view stays clean", (combo, cats) => {
    const base = table([[...cats], ["defuse"]], ["shuffle"]);
    const cardIds = gameOf(base.session).secret.hands.p1!.map((card) => card.id);
    const stolen = cardId(gameOf(base.session), "p2", "defuse");
    let session = apply(base.session, "p1", { type: "combo", actionId: "a", cardIds, targetId: "p2", ...(combo === "triple" && { named: "defuse" }) });
    session = { ...session, ...server.advance(session, 7000)! } as StoredSession;
    if (combo === "pair") session = apply(session, "p1", { type: "pick-card", actionId: "b", index: 0 }, 6100);
    expect(view(session, "p1")!.received).toMatchObject({ card: { id: stolen }, how: "steal", fromId: "p2" });
    expect(view(session, "p1")!.lost).toBeNull();
    expect(view(session, "p2")!.received).toBeNull();
    expect(view(session, "p2")!.hand).toEqual([]);
    expect(view(session, "p2")!.lost).toMatchObject({ card: { id: stolen, type: "defuse" }, how: "steal", byId: "p1" });
    expect(JSON.stringify(session.publicState)).not.toContain(`"${stolen}"`);
  });

  it("tells a five-card combo which card came off the discard pile", () => {
    const base = table([["cat-taco", "cat-melon", "cat-potato", "cat-beard", "cat-rainbow"], ["skip"]], ["see-3", "see-3"]);
    const taken = base.game.secret.removed.find((card) => card.type === "defuse")!;
    base.game.public.discardPile = [taken];
    const cardIds = base.game.secret.hands.p1!.map((card) => card.id);
    let session = apply(base.session, "p1", { type: "combo", actionId: "a", cardIds, discardId: taken.id });
    session = { ...session, ...server.advance(session, 7000)! } as StoredSession;
    expect(view(session, "p1")!.received).toMatchObject({ card: { id: taken.id }, how: "discard" });
    expect(view(session, "p2")!.received).toBeNull();
  });

  it("tells the asker about the card a timed-out Favor took", () => {
    const base = table([["favor"], ["skip", "attack"]], ["shuffle"]);
    let session = apply(base.session, "p1", { type: "play", actionId: "a", cardId: cardId(base.game, "p1", "favor"), targetId: "p2" });
    session = { ...session, ...server.advance(session, 7000)! } as StoredSession;
    session = { ...session, ...server.advance(session, gameOf(session).public.deadline!)! } as StoredSession;
    const [given] = view(session, "p1")!.hand;
    expect(view(session, "p1")!.received).toMatchObject({ card: given, how: "favor", fromId: "p2" });
    expect(view(session, "p2")!.received).toBeNull();
    expect(view(session, "p2")!.lost).toMatchObject({ card: given, how: "favor", byId: "p1" });
    expect(view(session, "p1")!.lost).toBeNull();
  });

  it("reads a round stored before receipts existed", () => {
    const { session, game } = table([["skip"], ["nope"]], ["shuffle"]);
    delete game.secret.received;
    expect(view(session, "p1")!.received).toBeNull();
    const after = apply(session, "p1", { type: "draw", actionId: "a" });
    expect(view(after, "p1")!.received).toMatchObject({ how: "draw" });
  });
});

describe("leaving to the lobby by majority", () => {
  const humans = (bots: string[] = []) => {
    const base = table([["skip"], ["skip"], ["skip"], ["skip"]], ["shuffle", "favor"]);
    return { ...base.session, secretState: { ...(base.session.secretState as object), bots } } as StoredSession;
  };
  let next = 0;
  const send = (session: StoredSession, userId: string, move: object, now = 100, isHost = userId === "p1") =>
    ({ ...session, ...server.applyIntent(session, { actionId: `v${next += 1}`, ...move }, { ...ctx(userId, now), isHost }) }) as StoredSession;
  const propose = (session: StoredSession, now?: number) => send(session, "p1", { type: "leave-propose" }, now);
  const answer = (session: StoredSession, userId: string, agree: boolean, proposal = 1, now?: number) => send(session, userId, { type: "leave-vote", proposal, agree }, now);

  it("passes with more than half of the humans, with no winner and no points", () => {
    let session = propose(humans());
    expect(view(session, "p2")!.leave).toEqual({ id: 1, deadline: 100 + LEAVE_VOTE_MS, yes: 1, total: 4, mine: null });
    session = answer(session, "p2", true);
    // Two of four is not more than half.
    expect(gameOf(session).public.phase).toBe("turn");
    session = answer(session, "p3", true);
    expect(gameOf(session).public).toMatchObject({ phase: "game-over", winnerId: null, deadline: null });
    expect((session.publicState as { phase: string }).phase).toBe("finished");
    expect(server.roundPoints!(session)).toBeNull();
    expect(view(session, "p4")!.leave).toBeNull();
    refused(() => answer(session, "p4", true));
  });

  it("is cancelled by one refusal among four, then makes the host wait", () => {
    const session = answer(propose(humans()), "p2", false);
    expect(view(session, "p1")).toMatchObject({ leave: null, leaveReadyAt: 100 + LEAVE_COOLDOWN_MS });
    refused(() => propose(session, 100 + LEAVE_COOLDOWN_MS - 1));
    expect(view(propose(session, 100 + LEAVE_COOLDOWN_MS), "p1")!.leave!.id).toBe(2);
  });

  it("takes one answer per human, for the open proposal only, and only the host proposes", () => {
    const start = humans(["p4"]);
    refused(() => send(start, "p2", { type: "leave-propose" }));
    refused(() => answer(start, "p2", true));
    const session = propose(start);
    expect(view(session, "p2")!.leave!.total).toBe(3);
    refused(() => propose(session));
    refused(() => answer(session, "p1", true));
    refused(() => answer(session, "p4", true));
    refused(() => answer(session, "stranger", true));
    refused(() => answer(session, "p2", true, 2));
    refused(() => answer(session, "p2", true, 1, 100 + LEAVE_VOTE_MS));
    expect(gameOf(answer(session, "p2", true)).public.phase).toBe("game-over");
  });

  it("lets eliminated players vote, and passes at once for a lone human", () => {
    const start = humans();
    gameOf(start).public.players[1]!.alive = false;
    expect(answer(propose(start), "p2", true).secretState).toBeDefined();
    expect(gameOf(propose(humans(["p2", "p3", "p4"]))).public).toMatchObject({ phase: "game-over", winnerId: null });
  });

  it("lapses after 30 seconds, and votes may be re-applied on a newer version", () => {
    const session = propose(humans());
    const later = { ...session, ...server.advance!(session, 100 + LEAVE_VOTE_MS)! } as StoredSession;
    expect(view(later, "p2")).toMatchObject({ leave: null, leaveReadyAt: 100 + LEAVE_VOTE_MS + LEAVE_COOLDOWN_MS });
    expect(server.retryOnConflict!({ type: "leave-vote", actionId: "a", proposal: 1, agree: true })).toBe(true);
    expect(server.retryOnConflict!({ type: "draw", actionId: "a" })).toBe(false);
  });

  it("counts two answers that were sent from the same version", () => {
    const built = table([["skip"], ["skip"], ["skip"], ["skip"]], ["shuffle"]);
    const sandbox = sandboxOf(built);
    const opened = act({ ...sandbox, secretState: propose(built.session).secretState }, "p2", { type: "leave-vote", actionId: "x", proposal: 1, agree: true }, sandbox.version);
    const second = act(opened.sandbox, "p3", { type: "leave-vote", actionId: "y", proposal: 1, agree: true }, sandbox.version);
    expect([opened.error, second.error]).toEqual([undefined, undefined]);
    expect(isFinished(second.sandbox)).toBe(true);
  });
});

describe("empty hand", () => {
  it("draws by itself after a moment, and only on that player's turn", () => {
    const { session } = table([[], ["skip"]], ["shuffle", "favor"]);
    expect(server.advance(session, AUTO_DRAW_MS - 1)).toBeNull();
    const done = gameOf(server.advance(session, AUTO_DRAW_MS)!);
    expect(done.secret.hands.p1).toHaveLength(1);
    expect(view({ ...session, ...server.advance(session, AUTO_DRAW_MS)! } as StoredSession, "p1")!.waitingOnId).toBe("p2");
  });

  it("waits again for every turn still owed", () => {
    const { game, session } = table([[], ["skip"]], ["shuffle", "favor", "nope"]);
    game.public.turnsOwed = 2;
    const once = { ...session, ...server.advance(session, AUTO_DRAW_MS)! } as StoredSession;
    // The first draw filled the hand; empty it again, as a Defuse or a taken card would.
    gameOf(once).secret.hands.p1 = [];
    gameOf(once).public.players[0]!.handCount = 0;
    expect(server.advance(once, AUTO_DRAW_MS * 2 - 1)).toBeNull();
    expect(server.advance(once, AUTO_DRAW_MS * 2)).not.toBeNull();
  });

  it("gives more time while a look at the pile is open", () => {
    const { game, session } = table([[], ["skip"]], ["shuffle", "favor"]);
    game.secret.peek = { playerId: "p1", cards: [...game.secret.drawPile] };
    expect(server.advance(session, AUTO_DRAW_PEEK_MS - 1)).toBeNull();
    expect(server.advance(session, AUTO_DRAW_PEEK_MS)).not.toBeNull();
  });

  it("leaves two face-up Barking Kittens to the player", () => {
    const { game, session } = table([[], []], ["shuffle", "favor"]);
    for (const player of game.public.players) player.barking = { id: `k-${player.id}`, type: "barking" };
    expect(server.advance(session, AUTO_DRAW_MS * 2)).toBeNull();
  });

  it("leaves a turn with cards to the player", () => {
    const { session } = table([["skip"], []], ["shuffle", "favor"]);
    expect(server.advance(session, AUTO_DRAW_MS * 2)).toBeNull();
  });
});

describe("shuffle", () => {
  it("is logged once it goes through, for the screens to animate", () => {
    const base = table([["shuffle"], ["skip"]], ["favor", "nope"]);
    const played = apply(base.session, "p1", { type: "play", actionId: "a", cardId: cardId(base.game, "p1", "shuffle") });
    expect(gameOf(played).public.log.map((event) => event.kind)).not.toContain("shuffle");
    const done = gameOf(server.advance(played, 100 + 7000)!);
    expect(done.public.log.at(-1)).toMatchObject({ kind: "shuffle", playerId: "p1" });
  });
});

describe("the TV", () => {
  it("shows the same table whatever the hands and the pile order are", () => {
    const one = table([["skip", "defuse"], ["nope", "attack"], ["favor"]], ["bomb", "shuffle", "see-3", "favor"]);
    const other = table([["skip", "defuse"], ["nope", "attack"], ["favor"]], ["bomb", "shuffle", "see-3", "favor"]);
    const { hands, drawPile } = other.game.secret;
    other.game.secret.drawPile = drawPile.toReversed();
    [hands.p2, hands.p3] = [[hands.p3![0]!, hands.p2![1]!], [hands.p2![0]!]];
    expect(server.publicView!(other.session)).toEqual(server.publicView!(one.session));
    expect(server.publicView!(one.session)).not.toHaveProperty("hand");
  });

  it("leaves out a cursed player's marked cards, which that player could read there", () => {
    const { game, session } = table([["skip"], ["nope"]], ["shuffle", "favor"]);
    game.secret.hands.p1![0]!.marked = true;
    game.secret.hands.p2![0]!.marked = true;
    game.public.players[0]!.cursed = true;
    expect((server.publicView!(session) as ExplodingCatTvView).marked.map((item) => item.playerId)).toEqual(["p2"]);
  });
});

describe("takeover of an absent player", () => {
  it("draws for them at bot pace, and stops once they are back", () => {
    const base = table([["skip"], ["skip"]], ["shuffle", "attack"]);
    gameOf(base.session).public.deadline = 30_000 + TAKEOVER_MS;
    const now = TAKEOVER_MS + 1;
    expect(server.advance(base.session, now, { lastSeenAt: { p1: now, p2: now } })).toBeNull();
    const next = gameOf(server.advance(base.session, now, { lastSeenAt: { p1: 1, p2: now } })!);
    expect(next.secret.hands.p1).toHaveLength(gameOf(base.session).secret.hands.p1!.length + 1);
    expect(next.public.log.length).toBeGreaterThan(gameOf(base.session).public.log.length);
  });
});
