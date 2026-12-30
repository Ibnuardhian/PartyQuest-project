import { z } from "zod";
import { apiError, apiSuccess, databaseErrorResponse, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { getOnlineGame } from "@/games/online-registry";
import { declineReturn, dropAbsentMembers, findReturnOffer, listOpenRoomsOf, restoreDroppedMember } from "@/lib/rooms/repository";

export const runtime = "nodejs";

const answerSchema = z.object({ accept: z.boolean(), code: z.string().regex(/^[A-Z0-9]{6}$/) }).strict();

/** The room that dropped this guest while a bot played for them, if it can take them back. */
export async function GET() {
  const guest = await requireGuest();
  if (!guest) return apiSuccess({ code: null });
  try {
    for (const room of await listOpenRoomsOf(guest.userId)) {
      if (getOnlineGame(room.game_key)?.supportsBots) await dropAbsentMembers(room.id);
    }
    return apiSuccess({ code: (await findReturnOffer(guest.userId))?.code ?? null });
  } catch {
    return apiError(503, "room_unavailable", "Room belum dapat diperiksa.");
  }
}

export async function POST(request: Request) {
  const guest = await requireGuest();
  if (!guest) return apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE);
  const body = answerSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Permintaan tidak valid.");
  try {
    // Saying no always works, even when the room has moved on since the question was asked.
    if (!body.data.accept) {
      await declineReturn(guest.userId, body.data.code);
      return apiSuccess({ code: body.data.code });
    }
    const offer = await findReturnOffer(guest.userId, body.data.code);
    if (!offer) return apiError(409, "return_closed", "Room itu sudah tidak bisa dimasuki lagi.");
    await restoreDroppedMember(offer.id, guest.userId);
    return apiSuccess({ code: offer.code });
  } catch (error) {
    return databaseErrorResponse(error, { status: 503, code: "room_unavailable", message: "Belum dapat kembali ke room." });
  }
}
