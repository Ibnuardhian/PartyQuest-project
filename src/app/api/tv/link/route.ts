import { z } from "zod";
import { getOnlineGame } from "@/games/online-registry";
import { apiError, apiSuccess } from "@/lib/api";
import { createTvLink } from "@/lib/rooms/tv";

export const runtime = "nodejs";

const bodySchema = z.object({ gameKey: z.string().regex(/^[a-z0-9-]{1,40}$/) }).strict();

/**
 * A TV asks for a code to show on screen (device-code pairing, RFC 8628 style). No guest session: the response carries
 * a random secret that the TV page keeps in memory next to its code and sends back when it polls. Keeping the pair
 * together (instead of a cookie) means two overlapping requests can never leave a code paired with the wrong secret.
 */
export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return apiError(400, "invalid_input", "Game tidak dikenal.");
  if (!getOnlineGame(body.data.gameKey)?.publicView) return apiError(400, "tv_not_supported", "Game ini tidak memakai layar TV.");
  try {
    const link = await createTvLink(body.data.gameKey);
    return apiSuccess({ code: link.code, minutes: link.minutes, secret: link.secret });
  } catch {
    return apiError(503, "tv_unavailable", "Kode TV belum dapat dibuat.");
  }
}
