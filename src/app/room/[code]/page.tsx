import RoomLobby from "@/components/lobby/room-lobby";
import { normalizeRoomCode } from "@/lib/room-code";
import { requireGuest } from "@/lib/auth/require-guest";
import { isValidInviteKey } from "@/lib/rooms/invite";
import { findRoomByCode, isActiveMember } from "@/lib/rooms/repository";

// The game key is read per request so the lobby is themed in the very first HTML (no flash of the platform theme).
export const dynamic = "force-dynamic";

export default async function RoomPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ k?: string | string[] }> }) {
  const [{ code: rawCode }, query] = await Promise.all([params, searchParams]);
  const code = normalizeRoomCode(rawCode) ?? rawCode.toUpperCase();
  // The theme is chosen only for a member or a valid invite token, so the page never tells a stranger whether a typed
  // code exists (the API does the rest behind its brute-force guard). Membership is still enforced by the API.
  const key = typeof query.k === "string" ? query.k : null;
  const [room, guest] = await Promise.all([findRoomByCode(code).catch(() => null), requireGuest()]);
  const known = room && (isValidInviteKey(room, key) || (guest && (await isActiveMember(room.id, guest.userId).catch(() => false))));
  return <RoomLobby code={code} initialGameKey={known ? room.game_key : null} />;
}
