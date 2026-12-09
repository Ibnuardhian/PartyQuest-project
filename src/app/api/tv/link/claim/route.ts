import { z } from "zod";
import { apiError, apiSuccess, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { normalizeRoomCode } from "@/lib/room-code";
import { findRoomForCode } from "@/lib/rooms/code-guard";
import { claimTvLink, type TvLinkClaimResult } from "@/lib/rooms/tv";

export const runtime = "nodejs";

const bodySchema = z.object({ code: z.string().regex(/^[0-9]{6}$/), roomCode: z.string().optional() }).strict();

const FAILURES: Record<Exclude<TvLinkClaimResult, "ok">, { status: number; message: string }> = {
  link_not_found: { status: 404, message: "Kode TV tidak ditemukan atau sudah kedaluwarsa. Periksa kode yang tampil di TV." },
  link_used: { status: 409, message: "Kode ini sudah dipakai. Muat ulang halaman TV untuk mendapat kode baru." },
  no_hosted_room: { status: 404, message: "Kamu belum menjadi host room untuk game di TV ini. Buat room dulu, lalu pindai lagi." },
  room_not_found: { status: 404, message: "Room tidak ditemukan." },
  host_required: { status: 403, message: "Hanya host yang dapat menghubungkan TV." },
  wrong_game: { status: 409, message: "Layar TV ini dibuka untuk game lain. Di TV, buka halaman TV dari game room ini." },
};

/**
 * The host links a TV that shows a code. With `roomCode` (typed in the lobby) that room is used; without it (the QR
 * page) the host's newest open room of the TV's game. The database re-checks host, game, and room state.
 */
export async function POST(request: Request) {
  const guest = await requireGuest();
  if (!guest) return apiError(401, "unauthorized", UNAUTHORIZED_MESSAGE);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Kode TV harus 6 angka.");
  try {
    let roomId: string | null = null;
    if (body.data.roomCode !== undefined) {
      const code = normalizeRoomCode(body.data.roomCode);
      if (!code) return apiError(404, "room_not_found", "Room tidak ditemukan.");
      const found = await findRoomForCode(code, { userId: guest.userId });
      if ("error" in found) return found.error;
      roomId = found.room.id;
    }
    const { result, roomCode } = await claimTvLink(guest.userId, body.data.code, roomId);
    if (result !== "ok" || !roomCode) {
      const failure = FAILURES[result === "ok" ? "room_not_found" : result];
      return apiError(failure.status, result, failure.message);
    }
    return apiSuccess({ roomCode });
  } catch {
    return apiError(503, "tv_unavailable", "TV belum dapat dihubungkan.");
  }
}
