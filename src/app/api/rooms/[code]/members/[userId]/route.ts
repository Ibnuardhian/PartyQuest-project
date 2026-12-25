import { z } from "zod";
import { apiError, apiSuccess, databaseErrorResponse, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { getOnlineGame } from "@/games/online-registry";
import { normalizeRoomCode } from "@/lib/room-code";
import { displayNameSchema } from "@/lib/validation";
import { renameRoomMember } from "@/lib/rooms/repository";
import { findRoomForCode } from "@/lib/rooms/code-guard";

export const runtime = "nodejs";

const bodySchema = z.object({ displayName: displayNameSchema }).strict();
const userIdSchema = z.string().uuid();

/**
 * A member renames themselves (every game); the host may also rename others where the game opts in (Werewolf).
 * The acting user comes only from the verified cookie; the self-or-host check, lobby phase, and name uniqueness
 * are enforced in SQL.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ code: string; userId: string }> }) {
  const guest = await requireGuest();
  if (!guest) return apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE);
  const { code: rawCode, userId } = await params;
  const code = normalizeRoomCode(rawCode);
  if (!code || !userIdSchema.safeParse(userId).success) return apiError(404, "room_not_found", "Room tidak ditemukan.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_name", "Nama tampilan harus 1–24 karakter.");
  try {
    const found = await findRoomForCode(code, { userId: guest.userId });
    if ("error" in found) return found.error;
    const room = found.room;
    if (userId !== guest.userId && !getOnlineGame(room.game_key)?.hostCanRenameMembers) return apiError(403, "rename_unavailable", "Game ini tidak mendukung ganti nama oleh host.");
    const renamed = await renameRoomMember(room.id, guest.userId, userId, body.data.displayName);
    return apiSuccess({ displayName: renamed?.display_name ?? body.data.displayName });
  } catch (error) {
    return databaseErrorResponse(error, { status: 503, code: "room_unavailable", message: "Nama belum dapat diganti." });
  }
}
