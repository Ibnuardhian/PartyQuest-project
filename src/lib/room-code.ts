const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export function generateRoomCode() {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => ROOM_ALPHABET[byte % ROOM_ALPHABET.length]).join("");
}

export function normalizeRoomCode(code: string) {
  const normalized = code.trim().toUpperCase();
  return ROOM_CODE_PATTERN.test(normalized) ? normalized : null;
}

/** A room's shareable path: the code stays readable, the invite token (`?k=`) makes the link itself unguessable. */
export function invitePath(code: string, key?: string | null) {
  return key ? `/room/${code}?k=${encodeURIComponent(key)}` : `/room/${code}`;
}
