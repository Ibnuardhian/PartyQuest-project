import { apiError, apiSuccess, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { normalizeRoomCode } from "@/lib/room-code";
import { getOnlineGame } from "@/games/online-registry";
import { findRoomForCode } from "@/lib/rooms/code-guard";
import { inviteKey, isValidInviteKey } from "@/lib/rooms/invite";
import { dropAbsentMembers, findLatestSession, listFinishedSessions, findRoomByCode, isActiveMember, listActiveMembers, openLobbyIfReady, touchMember } from "@/lib/rooms/repository";
import { isTvConnected } from "@/lib/rooms/tv";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const guest = await requireGuest();
  if (!guest) return apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE);
  const code = normalizeRoomCode((await params).code);
  if (!code) return apiError(404, "room_not_found", "Room tidak ditemukan.");
  try {
    // The invite token from a link or QR (`?k=`) lets a guest through even while their typed codes are rate-limited.
    const key = new URL(request.url).searchParams.get("k");
    const found = await findRoomForCode(code, { userId: guest.userId, allow: (candidate) => isValidInviteKey(candidate, key) });
    if ("error" in found) return found.error;
    let room = found.room;
    if (room.expires_at.getTime() <= Date.now()) return apiError(410, "room_expired", "Room ini sudah kedaluwarsa.");
    // Before anything else: someone who was away for the round is off the roster, the asker included.
    if ((room.status === "finished" || room.status === "lobby") && getOnlineGame(room.game_key)?.supportsBots) {
      await dropAbsentMembers(room.id);
      room = (await findRoomByCode(code)) ?? room;
    }
    if (!(await isActiveMember(room.id, guest.userId))) {
      // Invite preview for the join screen: public room facts only (no members' ids, no private state).
      const roster = await listActiveMembers(room.id);
      const host = roster.find((member) => member.user_id === room.host_user_id);
      return apiError(403, "not_a_member", "Gabung ke room ini untuk melihat lobi.", {
        gameKey: room.game_key,
        preview: { code: room.code, hostName: host?.display_name ?? "", playerCount: roster.length, maxPlayers: room.max_players, status: room.status, settings: room.settings },
      });
    }
    await touchMember(room.id, guest.userId);
    // Members who left their tab never call us again, so each lobby refresh also checks whether the wait is over.
    if (room.status === "finished" && (await openLobbyIfReady(room.id))) room = (await findRoomByCode(code)) ?? room;
    const [members, session, tvConnected] = await Promise.all([listActiveMembers(room.id), findLatestSession(room.id), isTvConnected(room.id)]);
    const scores: Record<string, number> = {};
    const game = getOnlineGame(room.game_key);
    if (game?.roundPoints) {
      for (const finished of await listFinishedSessions(room.id)) {
        const points = game.roundPoints({ publicState: finished.public_state, secretState: finished.private_state, settings: finished.settings });
        for (const [userId, value] of Object.entries(points ?? {})) scores[userId] = (scores[userId] ?? 0) + value;
      }
    }
    return apiSuccess({
      room: { id: room.id, code: room.code, gameKey: room.game_key, status: room.status, settings: room.settings, expiresAt: room.expires_at.toISOString(), maxPlayers: room.max_players, minPlayers: room.min_players },
      members,
      memberColors: game?.memberColors ?? null,
      scores: game?.roundPoints ? scores : null,
      session,
      tvConnected,
      onlyHostRenames: Boolean(game?.onlyHostRenames),
      botsSupported: Boolean(game?.supportsBots),
      currentUserId: guest.userId,
      hostUserId: room.host_user_id,
      // Members share the room through links and QR codes that carry this token.
      inviteKey: inviteKey(room),
      isHost: room.host_user_id === guest.userId,
    });
  } catch {
    return apiError(503, "room_unavailable", "Room belum dapat dimuat.");
  }
}
