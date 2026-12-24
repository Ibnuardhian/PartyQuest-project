import { z } from "zod";
import { apiError, apiSuccess, databaseErrorResponse, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { getOnlineGame } from "@/games/online-registry";
import { RateLimiter } from "@/lib/rate-limit";
import { normalizeRoomCode } from "@/lib/room-code";
import { addBot, assignFreeColor, listActiveMembers, removeBot } from "@/lib/rooms/repository";
import { findRoomForCode } from "@/lib/rooms/code-guard";

export const runtime = "nodejs";

// One guest cannot keep creating bots (each new one is a guest row).
const addLimiter = new RateLimiter(30, 60_000);
const removeSchema = z.object({ userId: z.uuid() }).strict();
const FAILURE = { status: 503, code: "room_unavailable", message: "Bot belum dapat diubah." };

async function hostRoom(params: Promise<{ code: string }>): Promise<{ error: Response } | { room: { id: string; game_key: string }; hostId: string }> {
  const guest = await requireGuest();
  if (!guest) return { error: apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE) };
  const code = normalizeRoomCode((await params).code);
  if (!code) return { error: apiError(404, "room_not_found", "Room tidak ditemukan.") };
  const found = await findRoomForCode(code, { userId: guest.userId });
  if ("error" in found) return { error: found.error };
  if (found.room.host_user_id !== guest.userId) return { error: apiError(403, "host_required", "Hanya host yang dapat melakukan aksi ini.") };
  return { room: found.room, hostId: guest.userId };
}

/** The host adds one computer player (only for games that play their bots' turns themselves). */
export async function POST(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const found = await hostRoom(params);
    if ("error" in found) return found.error;
    if (!addLimiter.allow(found.hostId)) return apiError(429, "rate_limited", "Terlalu sering menambah bot. Coba lagi sebentar.");
    const game = getOnlineGame(found.room.game_key);
    if (!game?.supportsBots) return apiError(400, "bots_not_supported", "Game ini belum punya bot.");
    const taken = new Set((await listActiveMembers(found.room.id)).map((member) => member.display_name.toLowerCase()));
    const name = game.botNames?.find((candidate) => !taken.has(candidate.toLowerCase()));
    if (!name) return apiError(409, "room_full", "Room sudah penuh.");
    const added = await addBot(found.room.id, found.hostId, name);
    // Games with seat colours give a bot the first free one, like any new member.
    if (added && game.memberColors?.length) await assignFreeColor(found.room.id, added.add_bot, game.memberColors);
    return apiSuccess({ name }, 201);
  } catch (error) {
    return databaseErrorResponse(error, FAILURE);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const body = removeSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError(400, "invalid_input", "Bot tidak valid.");
    const found = await hostRoom(params);
    if ("error" in found) return found.error;
    await removeBot(found.room.id, found.hostId, body.data.userId);
    return apiSuccess({ removed: true });
  } catch (error) {
    return databaseErrorResponse(error, FAILURE);
  }
}
