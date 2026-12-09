import type { Metadata } from "next";
import { cache } from "react";
import RoomLobby from "@/components/lobby/room-lobby";
import { getGameModule } from "@/games/registry";
import { normalizeRoomCode } from "@/lib/room-code";
import { requireGuest } from "@/lib/auth/require-guest";
import { isValidInviteKey } from "@/lib/rooms/invite";
import { findRoomByCode, isActiveMember } from "@/lib/rooms/repository";
import { gameTitle } from "@/lib/site-icons";

// The game key is read per request so the lobby is themed in the very first HTML (no flash of the platform theme).
export const dynamic = "force-dynamic";

interface RoomPageProps { params: Promise<{ code: string }>; searchParams: Promise<{ k?: string | string[] }> }

/**
 * The room's game key, only for a member or a valid invite token, so neither the theme nor the tab title tells a stranger
 * whether a typed code exists (the API does the rest behind its brute-force guard). Membership is still enforced by the
 * API. Cached per request: the metadata and the page share one lookup.
 */
const knownGameKey = cache(async (code: string, key: string | null) => {
  const [room, guest] = await Promise.all([findRoomByCode(code).catch(() => null), requireGuest()]);
  const known = room && (isValidInviteKey(room, key) || (guest && (await isActiveMember(room.id, guest.userId).catch(() => false))));
  return known ? room.game_key : null;
});

async function resolve({ params, searchParams }: RoomPageProps) {
  const [{ code: rawCode }, query] = await Promise.all([params, searchParams]);
  const code = normalizeRoomCode(rawCode) ?? rawCode.toUpperCase();
  return { code, gameKey: await knownGameKey(code, typeof query.k === "string" ? query.k : null) };
}

export async function generateMetadata(props: RoomPageProps): Promise<Metadata> {
  const { gameKey } = await resolve(props);
  const game = gameKey ? getGameModule(gameKey) : undefined;
  return game ? { title: gameTitle(game.title) } : {};
}

export default async function RoomPage(props: RoomPageProps) {
  const { code, gameKey } = await resolve(props);
  return <RoomLobby code={code} initialGameKey={gameKey} />;
}
