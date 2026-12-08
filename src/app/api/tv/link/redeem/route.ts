import { cookies } from "next/headers";
import { apiError, apiSuccess } from "@/lib/api";
import { redeemTvLink, TV_COOKIE_NAME, TV_LINK_COOKIE_NAME, TV_LINK_COOKIE_PATH, tvCookieOptions } from "@/lib/rooms/tv";

export const runtime = "nodejs";

/** The waiting TV polls here. Once the host claimed its code, it gets the read-only room token as an HttpOnly cookie. */
export async function POST() {
  const cookieStore = await cookies();
  try {
    const { result, roomCode, token } = await redeemTvLink(cookieStore.get(TV_LINK_COOKIE_NAME)?.value);
    if (result === "paired" && token && roomCode) {
      cookieStore.set(TV_COOKIE_NAME, token, tvCookieOptions());
      cookieStore.set(TV_LINK_COOKIE_NAME, "", { path: TV_LINK_COOKIE_PATH, maxAge: 0 });
      return apiSuccess({ status: "paired" as const, roomCode });
    }
    return apiSuccess({ status: result });
  } catch {
    return apiError(503, "tv_unavailable", "Status TV belum dapat diperiksa.");
  }
}
