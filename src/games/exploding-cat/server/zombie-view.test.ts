import { describe, expect, it } from "vitest";
import { OnlineGameError, type StoredSession } from "@/games/online-game";
import type { CardType } from "../cards";
import { DEFAULT_SETTINGS, type ExplodingCatView } from "../contract";
import type { GameState } from "../engine/engine";
import { cardId, rig, seeded } from "../engine/testing";
import { NOPE_GRACE_MS } from "../rules";
import { createExplodingCatOnline, OFFLINE_MS } from "./online";

const server = createExplodingCatOnline(seeded(3));
const gameOf = (session: StoredSession) => (session.secretState as { game: GameState }).game;
const view = (session: StoredSession, userId: string) => server.view(session, { userId, isHost: false }) as ExplodingCatView;
const apply = (session: StoredSession, userId: string, intent: object, now = 100): StoredSession => ({
  ...session, ...server.applyIntent(session, { actionId: JSON.stringify([intent, now]), ...intent }, { userId, isHost: false, now, onlineUserIds: [] }),
});
const refused = (action: () => unknown) => expect(action).toThrow(OnlineGameError);
const closeWindow = (session: StoredSession): StoredSession => ({ ...session, ...server.advance(session, gameOf(session).public.deadline! + NOPE_GRACE_MS)! });

/** A Party Pack table with the expansion; seats are "p1".."pN" and p1 is to play. */
function table(hands: CardType[][], drawPile: CardType[]) {
  const game = rig("party-pack", hands, drawPile, false, false, false, true);
  const session: StoredSession = { publicState: {}, secretState: { game, names: {}, bots: [], botSeed: "s", done: [], actorId: "p1", actorSince: 0 }, settings: null };
  return { game, session };
}

/** p3 draws the Cat and gives up; p1 is to play. */
function withDead(hands: CardType[][], drawPile: CardType[]) {
  const built = table(hands, drawPile);
  built.game.public.currentPlayerIndex = 2;
  Object.assign(built.session.secretState as object, { actorId: "p3" });
  let session = apply(built.session, "p3", { type: "draw" });
  if (gameOf(session).public.phase === "defuse") session = apply(session, "p3", { type: "give-up" });
  return session;
}

/** Nothing in the view names a card of another hand or of the draw pile (face-up Cats and Kittens aside). */
function expectHidden(session: StoredSession, userId: string, except: string[] = []) {
  const { secret } = gameOf(session);
  const json = JSON.stringify(view(session, userId));
  const hidden = [...Object.entries(secret.hands).flatMap(([id, hand]) => (id === userId ? [] : hand)), ...secret.drawPile];
  for (const card of hidden) if (!except.includes(card.id)) expect(json).not.toContain(`"${card.id}"`);
}

describe("settings", () => {
  it("accepts the toggle with Original and Party Pack, for up to 5 players", () => {
    expect(server.parseSettings({ ...DEFAULT_SETTINGS, zombie: true })).toMatchObject({ zombie: true });
    expect(server.parseSettings({ profile: "original", nopeSeconds: 5, turnSeconds: 30 })).toMatchObject({ zombie: false });
    refused(() => server.parseSettings({ ...DEFAULT_SETTINGS, profile: "good-vs-evil", zombie: true }));
    const members = (count: number) => Array.from({ length: count }, (_, index) => ({ userId: `u${index}`, displayName: `U${index}` }));
    expect(server.createRound(members(5), { ...DEFAULT_SETTINGS, zombie: true }).publicState).toMatchObject({ zombie: true });
    refused(() => server.createRound(members(6), { ...DEFAULT_SETTINGS, zombie: true }));
  });

  it("sends nothing about Clairvoyance without the toggle", () => {
    const game = rig("party-pack", [["skip"], ["skip"]], ["favor"]);
    const session: StoredSession = { publicState: {}, secretState: { game, names: {}, bots: [], done: [] }, settings: null };
    expect(view(session, "p1")).not.toHaveProperty("sight");
    expect(view(session, "p1")).not.toHaveProperty("foreseeable");
  });
});

describe("a dead player", () => {
  const dead = () => withDead([["skip", "favor"], ["attack"], ["nope", "shuffle-now"]], ["bomb", "skip", "favor", "bomb"]);

  it("sees their own hand; the others see only the count and the Cat", () => {
    const session = dead();
    expect(view(session, "p3").hand.map((card) => card.type)).toEqual(["nope", "shuffle-now"]);
    for (const userId of ["p1", "p2", "p3"]) {
      expectHidden(session, userId);
      expect(view(session, userId).public.players[2]).toMatchObject({ alive: false, handCount: 2, bomb: { type: "bomb" } });
    }
  });

  it("answers a Nope window and plays a NOW card", () => {
    let session = apply(dead(), "p1", { type: "play", cardId: cardId(gameOf(dead()), "p1", "skip") });
    const { id: playId } = gameOf(session).public.pending!;
    expect(apply(session, "p3", { type: "nope-pass", playId, nopes: 0 }).publicState).toMatchObject({ phase: "turn" });
    session = apply(session, "p3", { type: "nope", cardId: cardId(gameOf(session), "p3", "nope"), playId, nopes: 0 });
    session = closeWindow(session);
    session = apply(session, "p3", { type: "play", cardId: cardId(gameOf(session), "p3", "shuffle-now") }, gameOf(session).public.deadline! - 100);
    expect(gameOf(session).public.pending).toMatchObject({ actorId: "p3", type: "shuffle-now" });
  });

  it("does not restart the grace with a wrong blind guess", () => {
    const start = withDead([["skip", "favor"], ["nope"], ["shuffle"]], ["bomb", "skip", "favor", "bomb"]);
    gameOf(start).public.players[2]!.cursed = true;
    const played = apply(start, "p1", { type: "play", cardId: cardId(gameOf(start), "p1", "skip") });
    const { deadline, pending } = gameOf(played).public;
    const guess = view(played, "p3").blind![0]!.id;
    const late = apply(played, "p3", { type: "nope", cardId: guess, playId: pending!.id, nopes: 0 }, deadline! + NOPE_GRACE_MS - 1);
    expect(gameOf(late).public).toMatchObject({ phase: "pending", deadline });
    expect(view(late, "p3").hand).toEqual([]);
    expect(view(late, "p3").blind).toEqual([]);
  });

  it("is moved by the bot runner when it is a bot", () => {
    let session = dead();
    Object.assign(session.secretState as object, { bots: ["p3"] });
    session = apply(session, "p1", { type: "play", cardId: cardId(gameOf(session), "p1", "skip") });
    const answered = { ...session, ...server.advance(session, 2000)! };
    expect(gameOf(answered).public.log.some((event) => event.kind === "nope") || gameOf(answered).public.phase === "turn").toBe(true);
  });
});

describe("revive, dig, and Clairvoyance", () => {
  const down = () => withDead([["zombie", "skip"], ["clairvoyance"], ["favor"]], ["bomb", "bomb", "skip", "see-3"]);
  const saved = () => {
    const session = apply(down(), "p1", { type: "draw" });
    return apply(session, "p1", { type: "defuse", cardId: cardId(gameOf(session), "p1", "zombie") });
  };

  it("takes the revival only from the player who defused, naming a dead player, once", () => {
    const session = saved();
    expect(view(session, "p2")).toMatchObject({ waitingOnId: "p1", public: { phase: "revive" } });
    refused(() => apply(session, "p2", { type: "revive", targetId: "p3" }));
    refused(() => apply(session, "p1", { type: "revive", targetId: "p2" }));
    refused(() => apply(session, "p1", { type: "revive", targetId: "p3", extra: 1 }));
    const back = apply(session, "p1", { type: "revive", targetId: "p3", actionId: "once" });
    refused(() => apply(back, "p1", { type: "revive", targetId: "p3", actionId: "once" }));
    expect(gameOf(back).public).toMatchObject({ phase: "reinsert" });
    for (const userId of ["p1", "p2", "p3"]) expectHidden(back, userId);
  });

  it("holds the turn after the Cats go back, and shows their places to the Clairvoyance player only", () => {
    let session = apply(saved(), "p1", { type: "revive", targetId: "p3" });
    session = apply(session, "p1", { type: "reinsert", position: 0 });
    session = apply(session, "p1", { type: "reinsert", position: 2 });
    expect(view(session, "p2")).toMatchObject({ waitingOnId: "p2", foreseeable: true, sight: null, public: { holdUntil: 5100 } });
    expect(view(session, "p1").foreseeable).toBe(false);
    refused(() => apply(session, "p2", { type: "draw" }, 5000));
    session = closeWindow(apply(session, "p2", { type: "play", cardId: cardId(gameOf(session), "p2", "clairvoyance") }, 200));
    expect(view(session, "p2").sight!.positions).toHaveLength(2);
    for (const userId of ["p1", "p3"]) expect(view(session, userId).sight).toBeNull();
    for (const userId of ["p1", "p2", "p3"]) expectHidden(session, userId);
  });

  it("shows the dug card to the digger only", () => {
    let { session } = table([["dig-deeper"], ["skip"]], ["favor", "see-3", "skip"]);
    session = closeWindow(apply(session, "p1", { type: "play", cardId: cardId(gameOf(session), "p1", "dig-deeper") }));
    const top = gameOf(session).secret.drawPile[0]!;
    expect(view(session, "p1").peek).toEqual([top]);
    expect(view(session, "p2").peek).toBeNull();
    expectHidden(session, "p2");
    const now = gameOf(session).public.deadline! - 100;
    refused(() => apply(session, "p2", { type: "dig", choice: "keep" }, now));
    refused(() => apply(session, "p1", { type: "dig", choice: "both" }, now));
    session = apply(session, "p1", { type: "dig", choice: "deeper" }, now);
    expect(view(session, "p1").hand.map((card) => card.type)).toEqual(["see-3"]);
    expectHidden(session, "p2");
  });

  it("moves an offline player on through revive, both reinserts, and dig, but never through a held turn", () => {
    let session = saved();
    gameOf(session).public.settings.turnMs = 120_000;
    const later = 100 + OFFLINE_MS;
    const away = { lastSeenAt: {} };
    for (const phase of ["reinsert", "reinsert", "turn"]) {
      session = { ...session, ...server.advance(session, later, away)! };
      expect(gameOf(session).public.phase).toBe(phase);
    }
    // p2's turn is held from here: not even their absence ends it early.
    Object.assign(session.secretState as object, { actorSince: 0 });
    expect(server.advance(session, later + 4000, away)).toBeNull();

    let dig = table([["dig-deeper"], ["skip"]], ["favor", "see-3", "skip"]).session;
    dig = closeWindow(apply(dig, "p1", { type: "play", cardId: cardId(gameOf(dig), "p1", "dig-deeper") }));
    gameOf(dig).public.deadline = 500_000;
    dig = { ...dig, ...server.advance(dig, 200_000, away)! };
    expect(gameOf(dig).public).toMatchObject({ phase: "turn", currentPlayerIndex: 1 });
  });
});
