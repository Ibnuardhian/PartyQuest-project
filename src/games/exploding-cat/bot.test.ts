import { describe, expect, it } from "vitest";
import type { StoredSession } from "@/games/online-game";
import type { ProfileId } from "@/games/exploding-cat/cards";
import { DEFAULT_SETTINGS, type ExplodingCatView } from "@/games/exploding-cat/contract";
import { chooseBotMove } from "@/games/exploding-cat/bot";
import type { GameState } from "@/games/exploding-cat/engine/engine";
import { cardId, rig, seeded } from "@/games/exploding-cat/engine/testing";
import { createExplodingCatOnline } from "@/games/exploding-cat/server/online";

const gameOf = (session: StoredSession) => (session.secretState as { game: GameState }).game;

/** Everything a view holds that looks like a card id must be a card this viewer is allowed to see. */
function expectNoLeak(game: GameState, view: ExplodingCatView) {
  const { public: table, secret } = game;
  const me = view.meId;
  const allowed = [
    ...secret.hands[me]!,
    ...table.discardPile,
    ...table.playmat,
    ...table.revealed,
    ...table.players.flatMap((player) => (player.bomb ? [player.bomb] : [])),
    ...(table.danger?.source === "bomb" ? [table.danger.bomb] : []),
    ...(secret.peek?.playerId === me ? secret.peek.cards : []),
    ...(secret.held && table.pending?.actorId === me ? [secret.held] : []),
  ].map((card) => card.id);
  if (table.pending?.discardId) allowed.push(table.pending.discardId);
  for (const [, id] of JSON.stringify(view).matchAll(/"(c\d+)"/g)) expect(allowed).toContain(id);
}

/** A room of bots only, driven the way the view route does it: `advance` on every poll. */
function autoplay(profile: ProfileId, count: number, seed: number) {
  const server = createExplodingCatOnline(seeded(seed));
  const members = Array.from({ length: count }, (_, index) => ({ userId: `bot-${seed}-${index}`, displayName: `Bot ${index}`, isBot: true }));
  const round = server.createRound(members, { ...DEFAULT_SETTINGS, profile });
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
    for (const member of members) expectNoLeak(game, server.view(session, { userId: member.userId, isHost: false }) as ExplodingCatView);
  }
  const { players, winnerId } = gameOf(session).public;
  expect(players.filter((player) => player.alive).map((player) => player.id)).toEqual([winnerId]);
  return moves;
}

describe("bots play whole games", () => {
  it.each([
    ["original", 2], ["original", 5], ["party-pack", 2], ["party-pack", 5], ["party-pack", 10], ["good-vs-evil", 2], ["good-vs-evil", 5],
  ] as const)("%s with %i players, 25 seeds, no stall and no leak", (profile, count) => {
    for (let seed = 1; seed <= 25; seed += 1) expect(autoplay(profile, count, seed)).toBeGreaterThan(0);
  }, 120_000);
});

describe("bot decisions", () => {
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
