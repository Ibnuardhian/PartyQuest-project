/** Room codes and TV pairing codes are both six characters long. */
export const PAIR_CODE_LENGTH = 6;

/** What a remote or keyboard typed into the room field: upper case, room alphabet only (no I, O, 0, 1), six at most. */
export function cleanRoomCode(value: string) {
  return value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0, PAIR_CODE_LENGTH);
}

/** What was typed into the TV code field: digits only, six at most. */
export function cleanPairingCode(value: string) {
  return value.replace(/\D/g, "").slice(0, PAIR_CODE_LENGTH);
}

/** A TV link code as shown on screen and read aloud: two groups of three digits. */
export function formatLinkCode(code: string) {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

/**
 * The TV link code inside a scanned QR: only this site's own `/tv-link/<6 digits>` address counts, so a QR code that
 * points anywhere else is ignored instead of being claimed. Returns null when the text is not such an address.
 */
export function linkCodeFromQr(text: string, origin: string) {
  let url: URL;
  try { url = new URL(text.trim()); } catch { return null; }
  if (url.origin !== origin) return null;
  const match = /^\/tv-link\/(\d{6})\/?$/.exec(url.pathname);
  return match ? match[1] : null;
}
