import { z } from "zod";
import { apiError, apiSuccess, databaseErrorResponse, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { normalizeRoomCode, ROOM_CODE_PATTERN } from "@/lib/room-code";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";
import { PLAYER_NAME_ERROR } from "@/lib/player-name";
import { displayNameSchema } from "@/lib/validation";
import { getOnlineGame } from "@/games/online-registry";
import { findRoomForCode } from "@/lib/rooms/code-guard";
import { INVITE_KEY_PATTERN, isValidInviteKey } from "@/lib/rooms/invite";
import { assignFreeColor, joinRoom, touchMember } from "@/lib/rooms/repository";

export const runtime = "nodejs";

const joinSchema = z.object({ code: z.string().transform((value) => normalizeRoomCode(value) ?? "").pipe(z.string().regex(ROOM_CODE_PATTERN)), displayName: displayNameSchema, key: z.string().regex(INVITE_KEY_PATTERN).optional() }).strict();
// Guessing a 6-char room code is cheap per attempt, so cap attempts per guest well below brute-force range.
const joinLimiter = new RateLimiter(15, 60_000);
// Second limiter keyed by IP: a fresh guest cookie alone (free to mint) must not reset the per-user limit above.
const joinIpLimiter = new RateLimiter(30, 60_000);

export async function POST(request: Request) {
  const guest = await requireGuest();
  if (!guest) return apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE);
  if (!joinIpLimiter.allow(clientIpFromHeaders(request.headers))) return apiError(429, "rate_limited", "Terlalu banyak percobaan bergabung. Coba lagi sebentar.");
  if (!joinLimiter.allow(guest.userId)) return apiError(429, "rate_limited", "Terlalu banyak percobaan bergabung. Coba lagi sebentar.");
  const body = joinSchema.safeParse(await request.json().catch(() => null));
  if (body.error?.issues.some((issue) => issue.path[0] === "displayName")) return apiError(400, "invalid_name", PLAYER_NAME_ERROR);
  if (!body.success) return apiError(400, "invalid_input", "Kode room atau nama pemain tidak valid.");
  try {
    // Typed codes go through the brute-force guard; the invite token of a link or QR always gets through.
    const found = await findRoomForCode(body.data.code, { userId: guest.userId, allow: (candidate) => isValidInviteKey(candidate, body.data.key) });
    if ("error" in found) return found.error;
    const room = await joinRoom(guest.userId, body.data.code, body.data.displayName);
    if (!room) return apiError(404, "room_not_found", "Room tidak ditemukan.");
    await touchMember(room.id, guest.userId);
    const palette = getOnlineGame(room.game_key)?.memberColors;
    if (palette?.length) await assignFreeColor(room.id, guest.userId, palette);
    return apiSuccess({ code: room.code, roomId: room.id });
  } catch (error) {
    return databaseErrorResponse(error, { status: 503, code: "room_unavailable", message: "Room belum dapat diakses. Periksa koneksi database." });
  }
}
