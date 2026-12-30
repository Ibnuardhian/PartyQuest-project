const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
/** New codes are three letters then three digits (ABC123). Any six letters or digits is accepted, so rooms made before that stay reachable. */
export const ROOM_CODE_PATTERN = /^[A-Z0-9]{6}$/;

export function generateRoomCode() {
  return [LETTERS, LETTERS, LETTERS, DIGITS, DIGITS, DIGITS].map(pick).join("");
}

/** One uniformly random character: bytes past the last full multiple of the alphabet are drawn again. */
function pick(alphabet: string) {
  const byte = new Uint8Array(1);
  do globalThis.crypto.getRandomValues(byte); while (byte[0] >= 256 - (256 % alphabet.length));
  return alphabet[byte[0] % alphabet.length];
}

/** What a room-code field keeps while someone types. */
export function cleanRoomInput(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

/**
 * O and 0, I and 1 are put right by their place: letters come first, digits last. Older codes use none of the four,
 * so this never changes one.
 */
export function normalizeRoomCode(code: string) {
  const typed = code.trim().toUpperCase();
  const normalized = typed.slice(0, 3).replace(/0/g, "O").replace(/1/g, "I") + typed.slice(3).replace(/O/g, "0").replace(/I/g, "1");
  return ROOM_CODE_PATTERN.test(normalized) ? normalized : null;
}

/** Also takes the 22-character keys of links shared before the key was shortened: they join by code, nothing more. */
export const INVITE_KEY_PATTERN = /^[A-Za-z0-9_-]{10,22}$/;

/** The invite token in a link's query string, if it has a well-formed one. */
export function inviteKeyFromSearch(search: string) {
  const key = new URLSearchParams(search).get("k");
  return key && INVITE_KEY_PATTERN.test(key) ? key : null;
}

/** A room's shareable path: the code stays readable, the invite token (`?k=`) makes the link itself unguessable. */
export function invitePath(code: string, key?: string | null) {
  return key ? `/room/${code}?k=${encodeURIComponent(key)}` : `/room/${code}`;
}
