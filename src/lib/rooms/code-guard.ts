import { headers } from "next/headers";
import { apiError } from "@/lib/api";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";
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

async function requestIp() {
  try {
    return clientIpFromHeaders(await headers());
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
  if (ip) keys.push([missesByIp, `ip:${ip}`]); // clientIpFromHeaders always returns a string ("local" when unknown), so this is never skipped
  // Counted before the lookup and given back on a hit, so a burst of parallel guesses cannot all slip past.
  const reserved = keys.map(([limiter, key]) => limiter.allow(key));
  const limited = reserved.includes(false);
  let room: RoomRow | null | undefined;
  let missed = false;
  try {
    room = await findRoomByCode(code);
    missed = !room;
  } finally {
    if (!missed) keys.forEach(([limiter, key], index) => { if (reserved[index]) limiter.release(key); });
  }
  if (!room) return { error: limited ? RATE_LIMITED() : ROOM_NOT_FOUND() };
  if (limited) {
    const member = options.userId ? await isActiveMember(room.id, options.userId) : false;
    if (!member && !(await options.allow?.(room))) return { error: RATE_LIMITED() };
  }
  return { room };
}
