import { createHmac, timingSafeEqual } from "node:crypto";
import { getGuestSessionSecret } from "@/lib/auth/guest-token";

/** 22 base64url characters: 132 bits of the HMAC, far beyond guessing even without the rate limit. */
const KEY_LENGTH = 22;
export const INVITE_KEY_PATTERN = /^[A-Za-z0-9_-]{22}$/;

export interface InviteSource { id: string; invite_salt: string }

/**
 * The invite token of a room's links and QR codes: HMAC-SHA256 over the room id and the room's random salt, keyed with
 * the server secret (separated from guest cookies by its own prefix). Derived on demand, never stored.
 */
export function inviteKey(room: InviteSource, secret = getGuestSessionSecret()) {
  return createHmac("sha256", secret).update(`room-invite:v1:${room.id}:${room.invite_salt}`).digest("base64url").slice(0, KEY_LENGTH);
}

/** True when `key` is this room's invite token (constant-time comparison). */
export function isValidInviteKey(room: InviteSource, key: string | null | undefined, secret?: string) {
  if (!key || !INVITE_KEY_PATTERN.test(key)) return false;
  const expected = Buffer.from(inviteKey(room, secret));
  const actual = Buffer.from(key);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
