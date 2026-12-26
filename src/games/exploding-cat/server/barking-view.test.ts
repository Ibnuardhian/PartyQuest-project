import { NOPE_GRACE_MS } from "../rules";
import { describe, expect, it } from "vitest";
import type { StoredSession } from "@/games/online-game";
import { DEFAULT_SETTINGS, type ExplodingCatView } from "../contract";
import type { GameState } from "../engine/engine";
import { seeded } from "../engine/testing";
import { createExplodingCatOnline } from "./online";

const server = createExplodingCatOnline(seeded(7));
const members = ["a", "b", "c"].map((userId) => ({ userId, displayName: userId, isBot: false }));

/** A round with the Barking pack whose first seat holds `type`. */
function round(type: string) {
  const made = server.createRound(members, { ...DEFAULT_SETTINGS, barking: true });
  const session: StoredSession = { publicState: made.publicState, secretState: made.secretState, settings: null };
  const { game } = session.secretState as { game: GameState };
  const [first, second, third] = game.public.players.map((player) => player.id) as [string, string, string];
  const card = [...game.secret.drawPile, ...(game.secret.stash ?? []), ...Object.values(game.secret.hands).flat()].find((other) => other.type === type)!;
  for (const pile of [game.secret.drawPile, game.secret.stash ?? [], ...Object.values(game.secret.hands)]) if (pile.includes(card)) pile.splice(pile.indexOf(card), 1);
  game.secret.hands[first]!.push(card);
  return { session, first, second, third, cardId: card.id, now: game.public.deadline! - 20_000 };
}
const apply = (session: StoredSession, userId: string, intent: object, now: number): StoredSession => ({
  ...session,
  ...server.applyIntent(session, { actionId: JSON.stringify(intent), ...intent }, { userId, isHost: false, now, onlineUserIds: ["a", "b", "c"] })!,
});
const view = (session: StoredSession, userId: string) => server.view(session, { userId, isHost: false }) as ExplodingCatView;
const closeWindow = (session: StoredSession): StoredSession => ({ ...session, ...server.advance!(session, (session.secretState as { game: GameState }).game.public.deadline! + NOPE_GRACE_MS)! });

describe("Barking through the adapter", () => {
  it("shows the buried card to its player only, and takes only their position", () => {
    const { session, first, second, cardId, now } = round("bury");
    const buried = closeWindow(apply(session, first, { type: "play", cardId }, now));
    expect(view(buried, first).held).not.toBeNull();
    expect(view(buried, second).held).toBeNull();
    const later = (buried.secretState as { game: GameState }).game.public.deadline! - 1000;
    expect(() => apply(buried, second, { type: "bury", position: 0 }, later)).toThrow();
    expect(view(apply(buried, first, { type: "bury", position: 0 }, later), first).held).toBeNull();
  });

  it("shows a shared future to the two players only", () => {
    const { session, first, second, third, cardId, now } = round("share-future");
    let next = closeWindow(apply(session, first, { type: "play", cardId }, now));
    const order = view(next, first).peek!.map((card) => card.id);
    next = apply(next, first, { type: "reorder", cardIds: order }, (next.secretState as { game: GameState }).game.public.deadline! - 1000);
    expect(view(next, second).peek!.map((card) => card.id)).toEqual(order);
    expect(view(next, third).peek).toBeNull();
  });
});
