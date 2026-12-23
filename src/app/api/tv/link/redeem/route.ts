import { cookies } from "next/headers";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";
import { redeemTvLink, TV_COOKIE_NAME, tvCookieOptions } from "@/lib/rooms/tv";

export const runtime = "nodejs";

const bodySchema = z.object({ secret: z.string().max(64) }).strict();

// The secret itself is a 256-bit random token (unguessable, unlike the 6-digit code on /claim),
// so this limit is about abuse/DoS rather than brute force. A waiting TV polls every 2s (30/min);
// allow comfortable headroom above that for one IP or one secret.
const redeemIpLimiter = new RateLimiter(60, 60_000);
const redeemSecretLimiter = new RateLimiter(60, 60_000);

/** The waiting TV polls with the secret it got with its code. Once the host claimed it, the TV gets the room token cookie. */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Permintaan TV tidak valid.");
  const rateLimited = ![
    redeemIpLimiter.allow(clientIpFromHeaders(request.headers)),
    redeemSecretLimiter.allow(body.data.secret),
  ].every(Boolean);
  if (rateLimited) return apiError(429, "rate_limited", "Terlalu banyak permintaan. Coba lagi sebentar.");
  try {
    const { result, roomCode, token } = await redeemTvLink(body.data.secret);
    if (result === "paired" && token && roomCode) {
      (await cookies()).set(TV_COOKIE_NAME, token, tvCookieOptions());
      return apiSuccess({ status: "paired" as const, roomCode });
    }
    return apiSuccess({ status: result });
  } catch {
    return apiError(503, "tv_unavailable", "Status TV belum dapat diperiksa.");
  }
}
