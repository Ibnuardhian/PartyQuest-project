import { z } from "zod";
import { apiError, apiSuccess, UNAUTHORIZED_MESSAGE } from "@/lib/api";
import { requireGuest } from "@/lib/auth/require-guest";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";
import { normalizeRoomCode } from "@/lib/room-code";
import { findRoomForCode } from "@/lib/rooms/code-guard";
import { claimTvLink, type TvLinkClaimResult } from "@/lib/rooms/tv";

export const runtime = "nodejs";

const bodySchema = z.object({ code: z.string().regex(/^[0-9]{6}$/), roomCode: z.string().optional() }).strict();

// A pairing code is only 6 digits (1,000,000 possibilities) over a 10-minute window, so brute
// force must be capped from every angle an attacker could spread across: the guessing guest, the
// guessing IP, the guessed code itself (every guesser shares that key, regardless of who or where
// they are), and — since guests and IPs are both cheap to mint/rotate — a server-process-wide
// budget of *failed* claims (one process: a multi-instance deployment would need a shared store
// for this to hold server-wide; see the comment on RateLimiter). That last one bounds a brute
// force spread across many guests/IPs: with this many codes rotating active at once, finding any
// one of them this way needs on the order of 1,000,000 / (60 * number-of-live-codes) minutes of
// sustained guessing at this budget, which for any realistic number of concurrently waiting TVs is
// far past that code's own 10-minute life — and a sustained attack at that rate is itself loud
// (see the trade-off noted below). A correct guess is never counted against this budget, so it
// never blocks a real host from claiming successfully; it's reserved up front (not just checked)
// and given back on anything that isn't an actual wrong-code result, so concurrent requests can't
// all slip past the check before any of them is recorded.
//
// Trade-off: because this budget is shared across every room on the server, a handful of guests
// on a couple of IPs feeding it wrong codes (well within their own per-guest/per-IP limits above)
// can keep it exhausted, 429-ing every host's claim attempts while the attack continues. The
// older fallback — typing the TV's code into the lobby by hand instead of scanning the QR — isn't
// gated by this budget, so pairing still works during that window; and the attack stops helping
// the attacker the moment it stops, since the window is only 60s.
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
  if (rateLimited) return apiError(429, "rate_limited", "Terlalu banyak percobaan. Coba lagi sebentar.");
  // Reserved eagerly (not just peeked), so concurrent requests can't all pass a check before any
  // of them records — released below on anything that isn't actually a wrong-code result.
  if (!claimGlobalFailureLimiter.allow("global")) return apiError(429, "rate_limited", "Terlalu banyak percobaan. Coba lagi sebentar.");
  try {
    let roomId: string | null = null;
    if (body.data.roomCode !== undefined) {
      const code = normalizeRoomCode(body.data.roomCode);
      if (!code) {
        claimGlobalFailureLimiter.release("global"); // an invalid roomCode, unrelated to code-guessing
        return apiError(404, "room_not_found", "Room tidak ditemukan.");
      }
      const found = await findRoomForCode(code, { userId: guest.userId });
      if ("error" in found) {
        claimGlobalFailureLimiter.release("global"); // an invalid roomCode, unrelated to code-guessing
        return found.error;
      }
      roomId = found.room.id;
    }
    const { result, roomCode } = await claimTvLink(guest.userId, body.data.code, roomId);
    if (result === "ok" && roomCode) {
      claimGlobalFailureLimiter.release("global"); // a real host succeeded: never counts against the budget
      return apiSuccess({ roomCode });
    }
    const failure = FAILURES[result === "ok" ? "room_not_found" : result];
    return apiError(failure.status, result, failure.message);
  } catch {
    claimGlobalFailureLimiter.release("global"); // our own error, not a guessing failure
    return apiError(503, "tv_unavailable", "TV belum dapat dihubungkan.");
  }
}
