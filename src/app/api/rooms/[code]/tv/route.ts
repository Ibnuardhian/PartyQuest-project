import { cookies } from "next/headers";
import { apiError, apiSuccess } from "@/lib/api";
import { standInsOf } from "@/games/online-game";
import { getOnlineGame } from "@/games/online-registry";
import { normalizeRoomCode } from "@/lib/room-code";
import { findRoomForCode } from "@/lib/rooms/code-guard";
import { inviteKey } from "@/lib/rooms/invite";
import { findLatestSession, findSession, findSessionSecret, listActiveMembers, listMemberLastSeen } from "@/lib/rooms/repository";
import { countsAsReady } from "@/lib/lobby-ready";
import { TV_COOKIE_NAME, tvShowsLastRound, verifyTvToken } from "@/lib/rooms/tv";

export const runtime = "nodejs";

/**
 * Read-only stage data for a paired TV: room status and capacity, member list (name, presence, ready, lobby color,
 * host flag; the same facts every lobby phone shows), and the game's public view.
 * Never includes roles, words, night picks, or hidden votes. Each request refreshes TV presence.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeRoomCode((await params).code);
  if (!code) return apiError(404, "room_not_found", "Room tidak ditemukan.");
  try {
    const tvToken = (await cookies()).get(TV_COOKIE_NAME)?.value;
    const found = await findRoomForCode(code, { userId: null, allow: (candidate) => verifyTvToken(tvToken, candidate.id) });
    if ("error" in found) return found.error;
    const room = found.room;
    if (!(await verifyTvToken(tvToken, room.id))) return apiError(403, "tv_not_paired", "TV belum dihubungkan ke room ini.");
    const [members, latest] = await Promise.all([listActiveMembers(room.id), findLatestSession(room.id)]);
    let session: { sessionId: string; stateVersion: number; status: string; view: Record<string, unknown> } | null = null;
    const game = getOnlineGame(room.game_key);
    if (latest && game?.publicView && tvShowsLastRound(room.status)) {
      const [full, secretState] = await Promise.all([findSession(latest.id), findSessionSecret(latest.id)]);
      if (full && secretState !== null) {
        session = { sessionId: full.id, stateVersion: full.state_version, status: full.status, view: game.publicView({ publicState: full.public_state, secretState, settings: room.settings }) };
      }
    }
    const standIns = game?.supportsBots && session?.status === "in_progress" ? standInsOf({ lastSeenAt: await listMemberLastSeen(room.id) }, Date.now()) : [];
    return apiSuccess({
      // The TV lobby QR carries the invite token, so players scanning it join through the link.
      room: { code: room.code, status: room.status, gameKey: room.game_key, minPlayers: room.min_players, maxPlayers: room.max_players, inviteKey: inviteKey(room) },
      members: members.map((member) => ({ name: member.display_name, online: member.online, ready: countsAsReady(member, room.host_user_id), color: member.color, isHost: member.user_id === room.host_user_id })),
      session,
      standIns,
      serverNow: Date.now(),
    });
  } catch {
    return apiError(503, "tv_unavailable", "Data TV belum dapat dimuat.");
  }
}
