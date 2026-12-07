import type { NineLivesPublicState } from "@/games/nine-lives/contract";

/**
 * Who is who around the turn. "Last player" is whoever really played the last card, not the seat before the
 * active one: after a Skip the seat before is the skipped player, who played nothing.
 */
export function turnRoleIds(pub: NineLivesPublicState) {
  const count = pub.players.length;
  const playing = pub.phase === "PLAYING";
  const turnId = playing ? pub.players[pub.currentTurnIndex]?.id ?? null : null;
  const nextId = playing ? pub.players[(pub.currentTurnIndex + pub.direction + count) % count]?.id ?? null : null;
  const lastId = playing && pub.lastPlayedByPlayerId && pub.lastPlayedByPlayerId !== turnId ? pub.lastPlayedByPlayerId : null;
  const skippedId = playing && pub.topDiscardCard?.effect === "SKIP" && pub.lastEffect?.kind === "SKIP" && pub.lastEffect.byPlayerId === pub.lastPlayedByPlayerId ? pub.lastEffect.skippedPlayerId : null;
  return { turnId, nextId, lastId, skippedId };
}

/** Players shown either side of the total: the one who played last (or the seat before at the start) and the next one. */
export function flowPlayers(pub: NineLivesPublicState) {
  const count = pub.players.length;
  const { lastId } = turnRoleIds(pub);
  const seatPrev = pub.players[(pub.currentTurnIndex - pub.direction + count) % count]!;
  const prev = (lastId && pub.players.find((player) => player.id === lastId)) || seatPrev;
  const next = pub.players[(pub.currentTurnIndex + pub.direction + count) % count]!;
  return { prev, next, prevIsLast: prev.id === lastId };
}
