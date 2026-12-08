import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { DEV_COOKIE_NAME, devToolsMode, verifyDevToken } from "@/dev/access";

/** Call first in every /dev page: 404 when the tools are off, a redirect to the password page when locked and not signed in. */
export async function requireDevAccess(path: string) {
  const mode = devToolsMode();
  if (mode === "off") notFound();
  if (mode === "locked") {
    const jar = await cookies();
    if (!verifyDevToken(jar.get(DEV_COOKIE_NAME)?.value, process.env.DEV_TOOLS_PASSWORD)) redirect(`/dev/unlock?next=${encodeURIComponent(path)}`);
  }
}
