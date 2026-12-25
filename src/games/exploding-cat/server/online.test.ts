import { describe, expect, it } from "vitest";
import { act, createAdapterSandbox, isDevError, isFinished, stepBots, type AdapterSandbox } from "@/dev/adapter-sandbox";
import { OnlineGameError, type StoredSession } from "@/games/online-game";
import type { CardType, ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatView } from "@/games/exploding-cat/contract";
import { explodingCatBots } from "@/games/exploding-cat/dev/bots";
import { describeStep } from "@/games/exploding-cat/dev/describe";
import type { GameState } from "@/games/exploding-cat/engine/engine";
import { cardId, rig } from "@/games/exploding-cat/engine/testing";
import { explodingCatOnline as server, OFFLINE_MS } from "@/games/exploding-cat/server/online";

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

describe("view", () => {
  it("shows a player their own hand and nothing else hidden", () => {
    const { session, game } = table([["skip", "defuse"], ["nope", "attack"]], ["bomb", "shuffle", "favor", "see-3"]);
    const mine = view(session, "p1")!;
    expect(mine.hand).toEqual(game.secret.hands.p1);
    const json = JSON.stringify(mine);
    for (const card of [...game.secret.hands.p2!, ...game.secret.drawPile, ...game.secret.removed]) expect(json).not.toContain(`"${card.id}"`);
    expect(Object.keys(mine).sort()).toEqual(["duelKeep", "hand", "held", "isHost", "meId", "peek", "players", "public", "staged", "waitingOnId"]);
    expect(view(session, "stranger")).toBeNull();
    expect(server.publicView).toBeUndefined();
  });

  it("keeps a look at the top cards with the one who looked", () => {
    let { session } = table([["see-3"], ["skip"]], ["bomb", "shuffle", "favor", "nope"]);
    session = apply(session, "p1", { type: "play", actionId: "a", cardId: cardId(gameOf(session), "p1", "see-3") });
    session = { ...session, ...server.advance(session, 6000)! } as StoredSession;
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
    duel = { ...duel, ...server.advance(duel, 6000)! } as StoredSession;
    duel = apply(duel, "p1", { type: "place-charms", actionId: "b", keep: "burnt-charm" }, 6100);
    expect(view(duel, "p1")!.duelKeep).toBe("burnt-charm");
    expect(view(duel, "p2")!.duelKeep).toBeNull();
    for (const card of gameOf(duel).secret.duel) for (const id of ["p1", "p2"]) expect(JSON.stringify(view(duel, id))).not.toContain(`"${card.id}"`);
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

  it("a double tap of a turn move acts once: the second has a stale version, or the same actionId", () => {
    const base = table([["defuse"], ["defuse"]], ["shuffle", "favor", "see-3"]);
    const draw = { type: "draw", actionId: "tap" };
    const first = act(sandboxOf(base), "p1", draw, 1).sandbox;
    expect(act(first, "p1", draw, 1).error).toMatchObject({ status: 409, code: "version_conflict" });
    const again = act(first, "p1", draw, first.version);
    expect(again.error).toBeUndefined();
    expect(gameOf(again.sandbox)).toEqual(gameOf(first));
  });

  it("a double tap of a Nope spends one Nope", () => {
    const { sandbox, nope } = nopeTable();
    const tap = nope("p2", "tap");
    const once = act(sandbox, "p2", tap, 2).sandbox;
    const twice = act(once, "p2", tap, 2);
    expect(twice.error).toBeUndefined();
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

  it("only Nope is re-applied on a newer version", () => {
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
    expect(server.advance(session, OFFLINE_MS + 5000, seen(6000))).toBeNull();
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
    let { session } = table([["skip"], ["favor", "defuse"], ["defuse", "spark-rocket"]], ["see-3", "bomb", "shuffle"]);
    const lines: string[] = [];
    let seen: unknown = null;
    const step = (next: StoredSession) => {
      lines.push(...describeStep(seen, next.publicState));
      seen = next.publicState;
      session = next;
    };
    const window = () => ({ ...session, ...server.advance(session, gameOf(session).public.deadline!)! }) as StoredSession;
    step(apply(session, "p1", { type: "draw", actionId: "1" }, 0));
    step(apply(session, "p2", { type: "play", actionId: "2", cardId: cardId(gameOf(session), "p2", "favor"), targetId: "p3" }, 0));
    step(window());
    step(apply(session, "p3", { type: "give", actionId: "3", cardId: cardId(gameOf(session), "p3", "spark-rocket") }, 5001));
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
