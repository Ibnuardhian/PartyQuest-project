import { z } from "zod";
import { apiError, apiSuccess, databaseErrorResponse, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { getOnlineGame } from "@/games/online-registry";
import { normalizeRoomCode } from "@/lib/room-code";
import { setMemberColor } from "@/lib/rooms/repository";
import { findRoomForCode } from "@/lib/rooms/code-guard";

export const runtime = "nodejs";

const colorSchema = z.object({ color: z.string().trim().toLowerCase().max(24).nullable() }).strict();

/** The signed-in member picks their own color from the game's palette (or clears it with null). */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const guest = await requireGuest();
  if (!guest) return apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE);
  const body = colorSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Warna tidak valid.");
  const code = normalizeRoomCode((await params).code);
  if (!code) return apiError(404, "room_not_found", "Room tidak ditemukan.");
  try {
    const found = await findRoomForCode(code, { userId: guest.userId });
    if ("error" in found) return found.error;
    const room = found.room;
    const palette = getOnlineGame(room.game_key)?.memberColors;
    if (!palette?.length) return apiError(400, "colors_not_supported", "Game ini tidak memakai warna pemain.");
    if (body.data.color !== null && !palette.includes(body.data.color)) return apiError(400, "invalid_color", "Warna tidak tersedia untuk game ini.");
    const color = await setMemberColor(room.id, guest.userId, body.data.color);
    return apiSuccess({ color });
  } catch (error) {
    return databaseErrorResponse(error, { status: 503, code: "room_unavailable", message: "Warna belum dapat disimpan." });
  }
}
