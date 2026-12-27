import { z } from "zod";
import { apiError, apiSuccess, databaseErrorResponse, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { getOnlineGame } from "@/games/online-registry";
import { normalizeRoomCode } from "@/lib/room-code";
import { PLAYER_NAME_ERROR } from "@/lib/player-name";
import { displayNameSchema } from "@/lib/validation";
import { renameRoomMember } from "@/lib/rooms/repository";
import { findRoomForCode } from "@/lib/rooms/code-guard";

export const runtime = "nodejs";

const bodySchema = z.object({ displayName: displayNameSchema }).strict();
const userIdSchema = z.string().uuid();

/**
 * A member renames themselves, except in a game where only the host renames (Werewolf): there the host may rename
 * anyone and nobody else may rename. The acting user comes only from the verified cookie; lobby phase and name
 * uniqueness are enforced in SQL.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ code: string; userId: string }> }) {
  const guest = await requireGuest();
  if (!guest) return apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE);
  const { code: rawCode, userId } = await params;
  const code = normalizeRoomCode(rawCode);
  if (!code || !userIdSchema.safeParse(userId).success) return apiError(404, "room_not_found", "Room tidak ditemukan.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_name", PLAYER_NAME_ERROR);
  try {
    const found = await findRoomForCode(code, { userId: guest.userId });
    if ("error" in found) return found.error;
    const room = found.room;
    const allowed = getOnlineGame(room.game_key)?.onlyHostRenames ? guest.userId === room.host_user_id : userId === guest.userId;
    if (!allowed) return apiError(403, "rename_unavailable", "Kamu tidak bisa mengganti nama ini.");
    const renamed = await renameRoomMember(room.id, guest.userId, userId, body.data.displayName);
    return apiSuccess({ displayName: renamed?.display_name ?? body.data.displayName });
  } catch (error) {
    return databaseErrorResponse(error, { status: 503, code: "room_unavailable", message: "Nama belum dapat diganti." });
  }
}
