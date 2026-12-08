"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkDevPassword, createDevToken, DEV_COOKIE_NAME, DEV_SESSION_SECONDS, devToolsMode, safeDevPath } from "@/dev/access";
import { RateLimiter } from "@/lib/rate-limit";

const attempts = new RateLimiter(8, 60_000);

/** Checks the dev password and, if right, sets a signed HttpOnly cookie for 12 hours. */
export async function unlockDev(formData: FormData) {
  const next = safeDevPath(formData.get("next"));
  if (devToolsMode() !== "locked") redirect(next);
  const forwarded = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const password = String(formData.get("password") ?? "");
  if (!attempts.allow(forwarded) || !checkDevPassword(password)) redirect(`/dev/unlock?error=1&next=${encodeURIComponent(next)}`);
  (await cookies()).set(DEV_COOKIE_NAME, createDevToken(process.env.DEV_TOOLS_PASSWORD!), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/dev", maxAge: DEV_SESSION_SECONDS });
  redirect(next);
}
