import "server-only";
import { query, queryOne } from "@/lib/db/pool";

/** Platform-level room/session persistence. Game rules live in src/games/<game>/. */

export interface RoomRow { id: string; code: string; host_user_id: string; game_key: string; status: string; settings: unknown; expires_at: Date; max_players: number; min_players: number; /** Server-only: salts the invite token (src/lib/rooms/invite.ts); never sent to a browser. */ invite_salt: string }
export interface MemberRow { user_id: string; display_name: string; seat_no: number; is_ready: boolean; is_alive: boolean; online: boolean; returned: boolean; color: string | null; is_bot: boolean }
export interface SessionRow<TPublic = unknown> { id: string; room_id: string; round_no: number; status: string; phase: string; state_version: number; public_state: TPublic }
export interface MutationResult { ok: boolean; state_version: number | null; error_code: string | null }

/** A member counts as online when seen by a lobby/view request within this window. */
export const PRESENCE_WINDOW_SECONDS = 30;

const ROOM_COLUMNS = "id, code, host_user_id, game_key, status, settings, expires_at, max_players, min_players, invite_salt::text as invite_salt";
const SESSION_COLUMNS = "id, room_id, round_no, status, phase, state_version, public_state";

export async function ensureGuestUser(userId: string | null) {
  if (userId) {
    const row = await queryOne<{ id: string }>(
      "insert into guest_users(id) values ($1) on conflict (id) do update set last_seen_at = now() returning id",
      [userId],
    );
    if (row) return row.id;
  }
  const created = await queryOne<{ id: string }>("insert into guest_users default values returning id");
  if (!created) throw new Error("guest_unavailable");
  return created.id;
}

export function upsertGuestProfile(userId: string, displayName: string) {
  return query(
    "insert into guest_profiles(user_id, display_name) values ($1, $2) on conflict (user_id) do update set display_name = excluded.display_name",
    [userId, displayName],
  );
}

export function findRoomByCode(code: string) {
  return queryOne<RoomRow>(`select ${ROOM_COLUMNS} from game_rooms where code = $1`, [code]);
}

export function findRoomById(roomId: string) {
  return queryOne<RoomRow>(`select ${ROOM_COLUMNS} from game_rooms where id = $1`, [roomId]);
}

export async function isActiveMember(roomId: string, userId: string) {
  const row = await queryOne<{ exists: boolean }>(
    "select exists (select 1 from room_members where room_id = $1 and user_id = $2 and left_at is null) as exists",
    [roomId, userId],
  );
  return Boolean(row?.exists);
}

export function listActiveMembers(roomId: string) {
  return query<MemberRow>(
    `select user_id, display_name, seat_no, is_ready, is_alive, color, is_bot,
       is_bot or coalesce(last_seen_at > now() - make_interval(secs => ${PRESENCE_WINDOW_SECONDS}), false) as online,
       is_bot or lobby_at >= coalesce((select max(s.finished_at) from game_sessions s where s.room_id = room_members.room_id), '-infinity'::timestamptz) as returned
     from room_members where room_id = $1 and left_at is null order by seat_no`,
    [roomId],
  );
}

export function findLatestSession(roomId: string) {
  return queryOne<Omit<SessionRow, "public_state" | "room_id">>(
    "select id, round_no, status, state_version, phase from game_sessions where room_id = $1 order by round_no desc limit 1",
    [roomId],
  );
}

/** Finished rounds of a room with their stored states, oldest first, for the scoreboard. */
export function listFinishedSessions(roomId: string) {
  return query<{ public_state: unknown; private_state: unknown; settings: unknown }>(
    `select s.public_state, p.private_state, r.settings
     from game_sessions s
     join game_private_state p on p.session_id = s.id
     join game_rooms r on r.id = s.room_id
     where s.room_id = $1 and s.status = 'finished' order by s.round_no`,
    [roomId],
  );
}

export function findSession<TPublic>(sessionId: string) {
  return queryOne<SessionRow<TPublic>>(`select ${SESSION_COLUMNS} from game_sessions where id = $1`, [sessionId]);
}

export async function findSessionSecret<TSecret>(sessionId: string) {
  const row = await queryOne<{ private_state: TSecret }>("select private_state from game_private_state where session_id = $1", [sessionId]);
  return row?.private_state ?? null;
}

export function createRoom(hostUserId: string, code: string, displayName: string, settings: unknown, gameKey: string, maxPlayers: number, minPlayers = 3) {
  return queryOne<RoomRow>(
    `select ${ROOM_COLUMNS} from create_room($1, $2, $3, $4::jsonb, $5, $6, $7)`,
    [hostUserId, code, displayName, JSON.stringify(settings), gameKey, maxPlayers, minPlayers],
  );
}

/** A member picks a color (or clears it with null); the database keeps colors unique among active members. */
export function addBot(roomId: string, hostId: string, displayName: string) {
  return queryOne<{ add_bot: string }>("select public.add_bot($1, $2, $3)", [roomId, hostId, displayName]);
}

export function removeBot(roomId: string, hostId: string, botId: string) {
  return queryOne("select public.remove_bot($1, $2, $3)", [roomId, hostId, botId]);
}

export async function setMemberColor(roomId: string, userId: string, color: string | null) {
  const row = await queryOne<{ color: string | null }>("select set_member_color($1, $2, $3) as color", [roomId, userId, color]);
  return row?.color ?? null;
}

/** Gives a member without a color the first free one of the game's palette; does nothing when all are taken. */
export async function assignFreeColor(roomId: string, userId: string, palette: readonly string[]) {
  const rows = await query<{ user_id: string; color: string | null }>("select user_id, color from room_members where room_id = $1 and left_at is null", [roomId]);
  if (rows.find((row) => row.user_id === userId)?.color) return;
  const taken = new Set(rows.map((row) => row.color).filter(Boolean));
  for (const color of palette) {
    if (taken.has(color)) continue;
    try {
      await setMemberColor(roomId, userId, color);
      return;
    } catch (error) {
      // Another member grabbed it in the meantime: try the next one.
      if (error instanceof Error && error.message.includes("color_taken")) continue;
      throw error;
    }
  }
}

export function updateRoomSettings(roomId: string, hostUserId: string, settings: unknown) {
  return queryOne<RoomRow>(`select ${ROOM_COLUMNS} from update_room_settings($1, $2, $3::jsonb)`, [roomId, hostUserId, JSON.stringify(settings)]);
}

/** Presence heartbeat; throttled in SQL to one write per 5 seconds per member. */
export function touchMember(roomId: string, userId: string) {
  return query("select touch_member($1, $2)", [roomId, userId]);
}

export async function listOnlineMemberIds(roomId: string) {
  const rows = await query<{ user_id: string }>(
    `select user_id from room_members where room_id = $1 and left_at is null and last_seen_at > now() - make_interval(secs => ${PRESENCE_WINDOW_SECONDS})`,
    [roomId],
  );
  return rows.map((row) => row.user_id);
}

/** Last heartbeat of each active member (epoch ms), for games whose rules look at presence. */
export async function listMemberLastSeen(roomId: string) {
  const rows = await query<{ user_id: string; last_seen_at: Date | null }>("select user_id, last_seen_at from room_members where room_id = $1 and left_at is null", [roomId]);
  return Object.fromEntries(rows.map((row) => [row.user_id, row.last_seen_at ? row.last_seen_at.getTime() : 0]));
}

export function joinRoom(userId: string, code: string, displayName: string) {
  return queryOne<RoomRow>(`select ${ROOM_COLUMNS} from join_room($1, $2, $3)`, [userId, code, displayName]);
}

export function setRoomReady(roomId: string, userId: string, ready: boolean) {
  return query("select set_room_ready($1, $2, $3)", [roomId, userId, ready]);
}

/** Renames an active member (SQL checks self or host, lobby phase, and unique name). */
export function renameRoomMember(roomId: string, actorUserId: string, targetUserId: string, displayName: string) {
  return queryOne<{ display_name: string }>("select rename_room_member($1, $2, $3, $4) as display_name", [roomId, actorUserId, targetUserId, displayName]);
}

/** A member is back in the lobby after a round; `force` lets the host open it without waiting. Returns the room status. */
export async function returnToLobby(roomId: string, userId: string, force: boolean) {
  const row = await queryOne<{ status: string }>("select return_to_lobby($1, $2, $3) as status", [roomId, userId, force]);
  return row?.status ?? "finished";
}

/** Opens a finished room's lobby when nobody online is still on a result screen (presence can expire without any request). */
export async function openLobbyIfReady(roomId: string) {
  const row = await queryOne<{ opened: boolean }>("select open_lobby_if_ready($1, false) as opened", [roomId]);
  return Boolean(row?.opened);
}

export function leaveRoom(roomId: string, userId: string) {
  return query("select leave_room($1, $2)", [roomId, userId]);
}

export interface NewRound { publicState: unknown; secretState: unknown; playerPrivate: unknown }

export function startRound(roomId: string, hostUserId: string, round: NewRound) {
  return queryOne<{ id: string; state_version: number }>(
    `select id, state_version from start_game($1, $2, $3::jsonb, $4::jsonb, $5::jsonb)`,
    [roomId, hostUserId, JSON.stringify(round.publicState), JSON.stringify(round.secretState), JSON.stringify(round.playerPrivate)],
  );
}

/** Atomic compare-and-set: locks the session row and compares expectedVersion before persisting. */
export async function applyGameAction(sessionId: string, userId: string, expectedVersion: number, publicState: unknown, secretState?: unknown) {
  const row = await queryOne<MutationResult>(
    "select ok, state_version, error_code from apply_game_action($1, $2, $3, $4::jsonb, $5::jsonb)",
    [sessionId, userId, expectedVersion, JSON.stringify(publicState), secretState === undefined ? null : JSON.stringify(secretState)],
  );
  return row ?? { ok: false, state_version: null, error_code: "action_unavailable" };
}

/** Takes players who dropped out of the last round off the roster (games where a bot played for them). */
export function dropAbsentMembers(roomId: string) {
  return query("select drop_absent_members($1)", [roomId]);
}

/** Rooms this guest may still be seated in, checked for absence before an offer to return is made. */
export function listOpenRoomsOf(userId: string) {
  return query<{ id: string; game_key: string }>(
    `select r.id, r.game_key from room_members m join game_rooms r on r.id = m.room_id
     where m.user_id = $1 and m.left_at is null and r.status in ('lobby', 'finished') and r.expires_at > now()`,
    [userId],
  );
}

/** The newest room that dropped this guest and can take them back now, or the named one. */
export function findReturnOffer(userId: string, code: string | null = null) {
  return queryOne<{ id: string; code: string }>("select room_id as id, room_code as code from find_return_offer($1, $2)", [userId, code]);
}

export function restoreDroppedMember(roomId: string, userId: string) {
  return query("select restore_dropped_member($1, $2)", [roomId, userId]);
}

export function declineReturn(userId: string, code: string) {
  return query(
    "update room_members m set dropped_at = null from game_rooms r where r.id = m.room_id and m.user_id = $1 and r.code = $2",
    [userId, code],
  );
}
