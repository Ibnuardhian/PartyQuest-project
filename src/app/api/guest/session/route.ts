import { cookies, headers } from "next/headers";
import { apiError, apiSuccess } from "@/lib/api";
import { createGuestToken, getGuestSessionSecret, GUEST_COOKIE_NAME, GUEST_SESSION_MAX_AGE_SECONDS, verifyGuestToken } from "@/lib/auth/guest-token";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";
import { ensureGuestUser } from "@/lib/rooms/repository";

export const runtime = "nodejs";

// Minting a brand-new guest id is free, so cap that per IP too — otherwise an attacker could mint
// unlimited fresh guest cookies just to reset other per-user rate limiters (e.g. the join-room
// limiter). Renewing an existing, already-valid cookie doesn't count against this: real sessions
// call this route on every page load, and counting those would rate-limit normal parties sharing
// one Wi-Fi IP.
const sessionIpLimiter = new RateLimiter(30, 60_000);

/** Creates or renews the anonymous guest session. No email, password, or client-chosen id. */
export async function POST() {
  let secret: string;
  try {
    secret = getGuestSessionSecret();
  } catch {
    return apiError(503, "guest_unavailable", "Online Room belum dikonfigurasi (GUEST_SESSION_SECRET).");
  }
  try {
    const cookieStore = await cookies();
    const existing = verifyGuestToken(cookieStore.get(GUEST_COOKIE_NAME)?.value, secret);
    if (!existing && !sessionIpLimiter.allow(clientIpFromHeaders(await headers()))) {
      return apiError(429, "rate_limited", "Terlalu banyak permintaan. Coba lagi sebentar.");
    }
    const userId = await ensureGuestUser(existing?.userId ?? null);
    cookieStore.set(GUEST_COOKIE_NAME, createGuestToken(userId, secret), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: GUEST_SESSION_MAX_AGE_SECONDS,
    });
    return apiSuccess({ ready: true });
  } catch {
    return apiError(503, "guest_unavailable", "Sesi tamu belum dapat dibuat. Periksa koneksi PostgreSQL.");
  }
}
