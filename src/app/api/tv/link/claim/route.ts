import { z } from "zod";
import { apiError, apiSuccess, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";
import { normalizeRoomCode } from "@/lib/room-code";
import { findRoomByCode } from "@/lib/rooms/repository";
import { claimTvLink, type TvLinkClaimResult } from "@/lib/rooms/tv";

export const runtime = "nodejs";

const bodySchema = z.object({ code: z.string().regex(/^[0-9]{6}$/), roomCode: z.string().optional() }).strict();

// A pairing code is only 6 digits (1,000,000 possibilities) over a 10-minute window, so brute
// force must be capped from every angle an attacker could spread across: the guessing guest, the
// guessing IP, the guessed code itself (every guesser shares that key, regardless of who or where
// they are), and — since guests and IPs are both cheap to mint/rotate — a server-wide budget of
// *failed* claims. That last one is what actually bounds a brute force spread across many
// guests/IPs: 1,000,000 possibilities at, say, 30 wrong guesses/min server-wide takes over 550
// hours on average, far past any one code's 10-minute life, regardless of how many attackers share
// the work. A correct guess is never counted against it, so it never blocks a real host.
const claimUserLimiter = new RateLimiter(10, 60_000);
const claimIpLimiter = new RateLimiter(20, 60_000);
const claimCodeLimiter = new RateLimiter(5, 60_000);
const claimGlobalFailureLimiter = new RateLimiter(30, 60_000);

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
  const rateLimited = ![
    claimUserLimiter.allow(guest.userId),
    claimIpLimiter.allow(clientIpFromHeaders(request.headers)),
    claimCodeLimiter.allow(body.data.code),
  ].every(Boolean);
  if (rateLimited || !claimGlobalFailureLimiter.peek("global")) return apiError(429, "rate_limited", "Terlalu banyak percobaan. Coba lagi sebentar.");
  try {
    let roomId: string | null = null;
    if (body.data.roomCode !== undefined) {
      const code = normalizeRoomCode(body.data.roomCode);
      const room = code ? await findRoomByCode(code) : null;
      if (!room) return apiError(404, "room_not_found", "Room tidak ditemukan.");
      roomId = room.id;
    }
    const { result, roomCode } = await claimTvLink(guest.userId, body.data.code, roomId);
    if (result !== "ok" || !roomCode) {
      claimGlobalFailureLimiter.allow("global");
      const failure = FAILURES[result === "ok" ? "room_not_found" : result];
      return apiError(failure.status, result, failure.message);
    }
    return apiSuccess({ roomCode });
  } catch {
    return apiError(503, "tv_unavailable", "TV belum dapat dihubungkan.");
  }
}
