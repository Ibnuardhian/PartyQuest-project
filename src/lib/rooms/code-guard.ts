import { headers } from "next/headers";
import { apiError } from "@/lib/api";
import { RateLimiter } from "@/lib/rate-limit";
import { findRoomByCode, isActiveMember, type RoomRow } from "@/lib/rooms/repository";

/**
 * Brute-force guard for every room lookup by its six-character code. Only misses count (a code with no room behind
 * it): 8 per guest and 20 per IP in 10 minutes, so a typo or two never matters and a party sharing one Wi-Fi is fine.
 * Once a guest or IP is over the limit, a non-member gets 429 for every code, existing or not (no oracle), while
 * members of the room, a valid invite token, or a paired TV (the `allow` check) still get through.
 * In-memory per server process: one VPS process holds it fully; serverless instances each keep their own window.
 */
const MISS_WINDOW_MS = 10 * 60_000;
const missesByGuest = new RateLimiter(8, MISS_WINDOW_MS);
const missesByIp = new RateLimiter(20, MISS_WINDOW_MS);

/** The client address as our own proxy saw it: Vercel's x-real-ip, else the last X-Forwarded-For hop (the one Nginx appended; earlier entries come from the client and can be forged). */
export function clientIp(forwardedFor: string | null, realIp: string | null) {
  if (realIp?.trim()) return realIp.trim();
  const hops = forwardedFor?.split(",").map((hop) => hop.trim()).filter(Boolean) ?? [];
  return hops.at(-1) ?? null;
}

async function requestIp() {
  try {
    const list = await headers();
    return clientIp(list.get("x-forwarded-for"), list.get("x-real-ip"));
  } catch {
    return null;
  }
}

export interface RoomLookupOptions {
  userId: string | null;
  /** Lets a request through while limited, e.g. a valid invite token or a TV paired with this room. */
  allow?: (room: RoomRow) => boolean | Promise<boolean>;
}

export const ROOM_NOT_FOUND = () => apiError(404, "room_not_found", "Room tidak ditemukan.");
const RATE_LIMITED = () => apiError(429, "rate_limited", "Terlalu banyak kode room yang salah. Coba lagi dalam beberapa menit, atau pakai link atau QR dari host.");

/** Finds a room by code through the guard. Returns the room, or the response to send. */
export async function findRoomForCode(code: string, options: RoomLookupOptions): Promise<{ room: RoomRow } | { error: Response }> {
  const ip = await requestIp();
  const keys: Array<[RateLimiter, string]> = [];
  if (options.userId) keys.push([missesByGuest, `guest:${options.userId}`]);
  if (ip) keys.push([missesByIp, `ip:${ip}`]);
  const limited = keys.some(([limiter, key]) => limiter.isLimited(key));
  const room = await findRoomByCode(code);
  if (!room) {
    for (const [limiter, key] of keys) limiter.allow(key);
    return { error: limited ? RATE_LIMITED() : ROOM_NOT_FOUND() };
  }
  if (limited) {
    const member = options.userId ? await isActiveMember(room.id, options.userId) : false;
    if (!member && !(await options.allow?.(room))) return { error: RATE_LIMITED() };
  }
  return { room };
}
