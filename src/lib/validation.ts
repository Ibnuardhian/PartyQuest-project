import { z } from "zod";
import { PLAYER_NAME_MAX, PLAYER_NAME_MIN } from "./player-name";

/**
 * C0/C1 control characters, DEL, zero-width characters, and bidi override/isolate characters;
 * never valid inside a display name (they can make it render blank, invisible, or spoofed via
 * right-to-left override).
 */
const CONTROL_CHARS = new RegExp(
  "[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200D\\uFEFF\\u202A-\\u202E\\u2066-\\u2069]",
  "g",
);

function stripControlChars(value: string) {
  return value.replace(CONTROL_CHARS, "");
}

/**
 * A player display name: trimmed, stripped of control characters (which could otherwise survive
 * the trim, e.g. a tab or newline in the middle of the name), then re-validated for length.
 */
export const displayNameSchema = z
  .string()
  .trim()
  .transform(stripControlChars)
  // One space between words, or "Budi  Santoso" would pass as a second name that looks the same as "Budi Santoso".
  .transform((value) => value.replace(/\s+/g, " "))
  .pipe(z.string().trim().min(PLAYER_NAME_MIN).max(PLAYER_NAME_MAX));
