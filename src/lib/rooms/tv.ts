import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { query, queryOne } from "@/lib/db/pool";

/** Shared TV screens: short-lived pairing codes traded for read-only, room-scoped tokens. */

export const TV_COOKIE_NAME = "pq_tv";
export const TV_PAIRING_MINUTES = 10;
export const TV_PRESENCE_SECONDS = 30;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Cookie options for the TV's read-only room token (12 hours, like a room). */
export function tvCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 };
}

export function newPairingCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function newTvToken() {
  return randomBytes(32).toString("base64url");
}

export function hashTvToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function isTvTokenShape(token: string | undefined): token is string {
  return typeof token === "string" && TOKEN_PATTERN.test(token);
}

export async function createPairing(roomId: string) {
  const code = newPairingCode();
  await query(
    `insert into room_tv_pairings(room_id, pairing_code, expires_at) values ($1, $2, now() + make_interval(mins => ${TV_PAIRING_MINUTES}))
     on conflict (room_id) do update set pairing_code = excluded.pairing_code, expires_at = excluded.expires_at, created_at = now()`,
    [roomId, code],
  );
  return { code, minutes: TV_PAIRING_MINUTES };
}

export async function pairTvScreen(roomId: string, pairingCode: string) {
  const token = newTvToken();
  const row = await queryOne<{ paired: boolean }>("select pair_tv_screen($1, $2, $3) as paired", [roomId, pairingCode, hashTvToken(token)]);
  return row?.paired ? token : null;
}

/** Returns the room id a TV token belongs to (and refreshes its presence), or null. */
export async function verifyTvToken(token: string | undefined, roomId: string) {
  if (!isTvTokenShape(token)) return false;
  const row = await queryOne<{ room_id: string }>(
    "update room_tv_screens set last_seen_at = now() where token_hash = $1 and room_id = $2 returning room_id",
    [hashTvToken(token), roomId],
  );
  return Boolean(row);
}

/** Whether a TV token belongs to the room, without refreshing presence (only the /tv data route does that). */
export async function isTvPaired(token: string | undefined, roomId: string) {
  if (!isTvTokenShape(token)) return false;
  const row = await queryOne("select 1 from room_tv_screens where token_hash = $1 and room_id = $2", [hashTvToken(token), roomId]);
  return Boolean(row);
}

export async function isTvConnected(roomId: string) {
  const row = await queryOne<{ connected: boolean }>(
    `select exists (select 1 from room_tv_screens where room_id = $1 and last_seen_at > now() - make_interval(secs => ${TV_PRESENCE_SECONDS})) as connected`,
    [roomId],
  );
  return Boolean(row?.connected);
}

/**
 * Whether the TV should show the last round. After the host opens the lobby again (status `lobby`) the finished
 * round is history, so the TV goes back to the lobby view (QR code and players) instead of its last vote.
 */
export function tvShowsLastRound(roomStatus: string) {
  return roomStatus !== "lobby";
}

/* Device-code pairing (migration 202612080001): the TV shows a code, the host claims it, the TV redeems a token. */

export const TV_LINK_MINUTES = 10;
const LINK_CODE_PATTERN = /^[0-9]{6}$/;

export type TvLinkClaimResult = "ok" | "link_not_found" | "link_used" | "no_hosted_room" | "room_not_found" | "host_required" | "wrong_game";
export type TvLinkRedeemResult = "paired" | "waiting" | "expired";

export function isLinkCodeShape(code: unknown): code is string {
  return typeof code === "string" && LINK_CODE_PATTERN.test(code);
}

/** Creates a waiting request for a TV of `gameKey`. The TV keeps the secret with its code and polls with it; only its hash is stored. */
export async function createTvLink(gameKey: string) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const secret = newTvToken();
    const code = newPairingCode();
    const row = await queryOne<{ created: boolean }>("select create_tv_link($1, $2, $3, $4) as created", [hashTvToken(secret), code, gameKey, TV_LINK_MINUTES]);
    if (row?.created) return { secret, code, minutes: TV_LINK_MINUTES };
  }
  throw new Error("tv_link_code_space_busy");
}

/** The host claims a TV code for a room (`roomId`), or for their newest open room of the TV's game when null. */
export async function claimTvLink(userId: string, code: string, roomId: string | null) {
  const row = await queryOne<{ result: TvLinkClaimResult; linked_room_code: string | null }>(
    "select result, linked_room_code from claim_tv_link($1, $2, $3)",
    [userId, code, roomId],
  );
  return { result: row?.result ?? "link_not_found", roomCode: row?.linked_room_code ?? null };
}

/** The TV polls with its secret; once claimed it receives a fresh room token (returned once, stored only as a hash). */
export async function redeemTvLink(secret: string | undefined) {
  if (!isTvTokenShape(secret)) return { result: "expired" as TvLinkRedeemResult, roomCode: null, token: null };
  const token = newTvToken();
  const row = await queryOne<{ result: TvLinkRedeemResult; linked_room_code: string | null }>(
    "select result, linked_room_code from redeem_tv_link($1, $2)",
    [hashTvToken(secret), hashTvToken(token)],
  );
  const result = row?.result ?? "expired";
  return { result, roomCode: row?.linked_room_code ?? null, token: result === "paired" ? token : null };
}
