import { cookies } from "next/headers";
import { z } from "zod";
import { getOnlineGame } from "@/games/online-registry";
import { apiError, apiSuccess } from "@/lib/api";
import { createTvLink, TV_LINK_COOKIE_NAME, TV_LINK_COOKIE_PATH } from "@/lib/rooms/tv";

export const runtime = "nodejs";

const bodySchema = z.object({ gameKey: z.string().regex(/^[a-z0-9-]{1,40}$/) }).strict();

/**
 * A TV asks for a code to show on screen (device-code pairing). No guest session: the TV proves it is the same device
 * with a random secret kept in an HttpOnly cookie scoped to /api/tv/link.
 */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Game tidak dikenal.");
  if (!getOnlineGame(body.data.gameKey)?.publicView) return apiError(400, "tv_not_supported", "Game ini tidak memakai layar TV.");
  try {
    const link = await createTvLink(body.data.gameKey);
    (await cookies()).set(TV_LINK_COOKIE_NAME, link.secret, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: TV_LINK_COOKIE_PATH, maxAge: link.minutes * 60 });
    return apiSuccess({ code: link.code, minutes: link.minutes });
  } catch {
    return apiError(503, "tv_unavailable", "Kode TV belum dapat dibuat.");
  }
}
