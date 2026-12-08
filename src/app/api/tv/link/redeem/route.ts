import { cookies } from "next/headers";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api";
import { redeemTvLink, TV_COOKIE_NAME, tvCookieOptions } from "@/lib/rooms/tv";

export const runtime = "nodejs";

const bodySchema = z.object({ secret: z.string().max(64) }).strict();

/** The waiting TV polls with the secret it got with its code. Once the host claimed it, the TV gets the room token cookie. */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Permintaan TV tidak valid.");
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
