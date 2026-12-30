import { createHmac, timingSafeEqual } from "node:crypto";
import { getGuestSessionSecret } from "@/lib/auth/guest-token";
import { INVITE_KEY_PATTERN } from "@/lib/room-code";

/** 10 base64url characters: 60 bits of the HMAC, short enough for a coarse QR code and still far beyond guessing. */
const KEY_LENGTH = 10;
export { INVITE_KEY_PATTERN };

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
