import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const DEV_COOKIE_NAME = "pq_dev";
export const DEV_SESSION_SECONDS = 60 * 60 * 12;

export type DevToolsMode = "open" | "locked" | "off";

type Env = Record<string, string | undefined>;

/**
 * Who may open /dev. Development is open, including with `ENABLE_DEV_TOOLS=1`. In production that
 * flag has no effect — /dev is never password-free there, even if it leaked into the environment —
 * so a production server either serves the pages behind DEV_TOOLS_PASSWORD (the sandbox runs
 * entirely in the browser, so no game data is exposed) or 404s.
 */
export function devToolsMode(env: Env = process.env): DevToolsMode {
  if (env.NODE_ENV !== "production") return "open";
  return env.DEV_TOOLS_PASSWORD ? "locked" : "off";
}

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Constant-time password check; false when no password is configured. */
export function checkDevPassword(input: string, env: Env = process.env) {
  const expected = env.DEV_TOOLS_PASSWORD;
  if (!expected) return false;
  return timingSafeEqual(digest(input), digest(expected));
}

const sign = (payload: string, password: string) => createHmac("sha256", password).update(payload).digest("base64url");

/** Cookie token `v1.<issued seconds>.<HMAC keyed by the password>`: changing the password signs everyone out. */
export function createDevToken(password: string, nowMs = Date.now()) {
  const payload = `v1.${Math.floor(nowMs / 1000)}`;
  return `${payload}.${sign(payload, password)}`;
}

export function verifyDevToken(token: string | undefined, password: string | undefined, nowMs = Date.now()) {
  if (!token || !password) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || !/^\d{1,12}$/.test(parts[1]!)) return false;
  const age = nowMs / 1000 - Number(parts[1]);
  if (age < 0 || age > DEV_SESSION_SECONDS) return false;
  const expected = Buffer.from(sign(`v1.${parts[1]}`, password));
  const given = Buffer.from(parts[2]!);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Only same-site /dev paths are valid redirect targets after unlocking. */
export const safeDevPath = (value: unknown) => typeof value === "string" && /^\/dev(\/[a-z0-9-]*)?$/.test(value) ? value : "/dev";
