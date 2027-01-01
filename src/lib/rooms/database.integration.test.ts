import { generateRoomCode } from "@/lib/room-code";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Exercises the PL/pgSQL room functions against a real PostgreSQL (Compose `postgres`).
 * Skipped when DATABASE_URL is not set. Each test runs in a transaction that is rolled back,
 * except the NOTIFY test, which must commit and deletes its rows afterwards.
 */
// Mirror src/lib/db/pool.ts: bigint columns are read as numbers.
pg.types.setTypeParser(pg.types.builtins.INT8, (value) => Number(value));
const databaseUrl = process.env.DATABASE_URL;
const suite = databaseUrl ? describe : describe.skip;

suite("PostgreSQL room functions", () => {
  let client: pg.Client;

  beforeAll(async () => {
    execFileSync("node", ["scripts/migrate.mjs"], { env: process.env, stdio: "pipe" });
    client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
  });
  afterAll(async () => { await client?.end(); });

  async function inRollback(fn: () => Promise<void>) {
    await client.query("begin");
    try { await fn(); } finally { await client.query("rollback"); }
  }

  async function guest() {
    return (await client.query<{ id: string }>("insert into guest_users default values returning id")).rows[0]!.id;
  }

  const code = () => generateRoomCode();

  async function roomWithPlayers(count = 3, gameKey = "undercover", maxPlayers = 12) {
    const ids = [await guest()];
    const room = (await client.query<{ id: string; code: string }>(
      "select id, code from create_room($1, $2, 'Host', $3::jsonb, $4, $5)",
      [ids[0], code(), JSON.stringify({ category: "makanan", undercoverCount: 1, mrWhiteEnabled: false }), gameKey, maxPlayers],
    )).rows[0]!;
    for (let index = 1; index < count; index += 1) {
      const id = await guest();
      ids.push(id);
      await client.query("select join_room($1, $2, $3)", [id, room.code, `Pemain ${index}`]);
    }
    return { room, ids };
  }

  async function startedSession(count = 3) {
    const { room, ids } = await roomWithPlayers(count);
    for (const id of ids) await client.query("select set_room_ready($1, $2, true)", [room.id, id]);
    const players = ids.map((id) => ({ id, name: id.slice(0, 4), alive: true }));
    const publicState = { phase: "reveal", players };
    const assignments = ids.map((id) => ({ playerId: id, role: "civilian", word: "Kopi" }));
    const session = (await client.query<{ id: string; state_version: number }>(
      "select id, state_version from start_game($1, $2, $3::jsonb, $4::jsonb, $5::jsonb)",
      [room.id, ids[0], JSON.stringify(publicState), JSON.stringify({ assignments }), JSON.stringify(assignments)],
    )).rows[0]!;
    return { room, ids, session, publicState };
  }

  const errorOf = (promise: Promise<unknown>) => promise.then(() => null, (error: Error) => error.message);

  it("rejects duplicate names, full rooms, and joins after start", async () => {
    await inRollback(async () => {
      const { room } = await roomWithPlayers(2);
      await client.query("savepoint s");
      expect(await errorOf(client.query("select join_room($1, $2, 'pemain 1')", [await guest(), room.code]))).toContain("duplicate_name");
      await client.query("rollback to savepoint s");
      await client.query("savepoint s2");
      await client.query("update game_rooms set status = 'in_progress' where id = $1", [room.id]);
      expect(await errorOf(client.query("select join_room($1, $2, 'Baru')", [await guest(), room.code]))).toContain("room_not_joinable");
      await client.query("rollback to savepoint s2");
      // A finished room (waiting for a rematch) accepts new players again.
      await client.query("update game_rooms set status = 'finished' where id = $1", [room.id]);
      const newcomer = await guest();
      const joined = await client.query("select join_room($1, $2, 'Baru')", [newcomer, room.code]);
      expect(joined.rowCount).toBe(1);
      // The newcomer can mark ready while the room waits for a rematch.
      await client.query("select set_room_ready($1, $2, true)", [room.id, newcomer]);
    });
  });

  it("only lets the host start, and only when everyone is ready", async () => {
    await inRollback(async () => {
      const { room, ids } = await roomWithPlayers(3);
      const state = JSON.stringify({ phase: "reveal", players: ids.map((id) => ({ id, alive: true })) });
      await client.query("savepoint s");
      expect(await errorOf(client.query("select start_game($1, $2, $3::jsonb, '{}'::jsonb, '[]'::jsonb)", [room.id, ids[1], state]))).toContain("host_required");
      await client.query("rollback to savepoint s");
      expect(await errorOf(client.query("select start_game($1, $2, $3::jsonb, '{}'::jsonb, '[]'::jsonb)", [room.id, ids[0], state]))).toContain("players_not_ready");
    });
  });

  it("applies actions with compare-and-set versioning and membership checks", async () => {
    await inRollback(async () => {
      const { session, ids, publicState } = await startedSession();
      const apply = async (userId: string, expected: number) => (await client.query<{ ok: boolean; state_version: number | null; error_code: string | null }>(
        "select ok, state_version, error_code from apply_game_action($1, $2, $3, $4::jsonb)", [session.id, userId, expected, JSON.stringify({ ...publicState, phase: "clue" })],
      )).rows[0]!;
      expect(await apply(ids[1]!, 0)).toEqual({ ok: true, state_version: 1, error_code: null });
      expect(await apply(ids[2]!, 0)).toEqual({ ok: false, state_version: 1, error_code: "version_conflict" });
      expect(await apply(await guest(), 1)).toEqual({ ok: false, state_version: 1, error_code: "not_a_member" });
    });
  });

  it("keeps members seated during a round and stores private state per player", async () => {
    await inRollback(async () => {
      const { room, ids, session } = await startedSession();
      const rows = await client.query("select user_id from player_private_state where session_id = $1", [session.id]);
      expect(rows.rowCount).toBe(3);
      expect(await errorOf(client.query("select leave_room($1, $2)", [room.id, ids[1]]))).toContain("room_in_progress");
    });
  });

  it("emits a room-id-only NOTIFY after a committed change", async () => {
    const listener = new pg.Client({ connectionString: databaseUrl });
    await listener.connect();
    const { room, ids } = await roomWithPlayers(2);
    try {
      await listener.query("listen partyquest_room_changed");
      const received = new Promise<string | undefined>((resolve) => listener.once("notification", (message) => resolve(message.payload)));
      await client.query("select set_room_ready($1, $2, true)", [room.id, ids[1]]);
      expect(await received).toBe(room.id);
    } finally {
      await client.query("delete from guest_users where id = any($1::uuid[])", [ids]);
      await listener.end();
    }
  });

  it("allows Werewolf rooms of up to 16 players and rejects unknown games", async () => {
    await inRollback(async () => {
      const { room, ids } = await roomWithPlayers(16, "werewolf", 16);
      expect(ids).toHaveLength(16);
      const seats = await client.query<{ max: number }>("select max(seat_no) as max from room_members where room_id = $1", [room.id]);
      expect(seats.rows[0]!.max).toBe(16);
      await client.query("savepoint s");
      expect(await errorOf(client.query("select join_room($1, $2, 'Ketujuh belas')", [await guest(), room.code]))).toContain("room_full");
      await client.query("rollback to savepoint s");
      expect(await errorOf(client.query("select create_room($1, $2, 'Host', '{}'::jsonb, 'catur', 12)", [await guest(), code()]))).toContain("game_rooms_game_key_check");
    });
  });

  it("lets only the host change settings, only in the lobby, and keeps everyone ready", async () => {
    await inRollback(async () => {
      const { room, ids } = await roomWithPlayers(3);
      for (const id of ids) await client.query("select set_room_ready($1, $2, true)", [room.id, id]);
      await client.query("savepoint s");
      expect(await errorOf(client.query("select update_room_settings($1, $2, '{\"x\":1}'::jsonb)", [room.id, ids[1]]))).toContain("host_required");
      await client.query("rollback to savepoint s");
      await client.query("select update_room_settings($1, $2, '{\"x\":1}'::jsonb)", [room.id, ids[0]]);
      const settings = await client.query<{ settings: unknown }>("select settings from game_rooms where id = $1", [room.id]);
      expect(settings.rows[0]!.settings).toEqual({ x: 1 });
      const ready = await client.query<{ user_id: string; is_ready: boolean }>("select user_id, is_ready from room_members where room_id = $1 order by seat_no", [room.id]);
      expect(ready.rows.map((row) => row.is_ready)).toEqual([true, true, true]);
      await client.query("update game_rooms set status = 'in_progress' where id = $1", [room.id]);
      expect(await errorOf(client.query("select update_room_settings($1, $2, '{}'::jsonb)", [room.id, ids[0]]))).toContain("room_not_in_lobby");
    });
  });

  it("persists secret state atomically with the public state when given", async () => {
    await inRollback(async () => {
      const { session, ids, publicState } = await startedSession();
      const result = await client.query<{ ok: boolean }>(
        "select ok from apply_game_action($1, $2, 0, $3::jsonb, $4::jsonb)",
        [session.id, ids[0], JSON.stringify({ ...publicState, phase: "NIGHT_TURN" }), JSON.stringify({ votes: { a: "b" } })],
      );
      expect(result.rows[0]!.ok).toBe(true);
      const secret = await client.query<{ private_state: unknown }>("select private_state from game_private_state where session_id = $1", [session.id]);
      expect(secret.rows[0]!.private_state).toEqual({ votes: { a: "b" } });
      await client.query("select apply_game_action($1, $2, 1, $3::jsonb)", [session.id, ids[0], JSON.stringify({ ...publicState, phase: "GAME_OVER" })]);
      const after = await client.query<{ private_state: unknown }>("select private_state from game_private_state where session_id = $1", [session.id]);
      expect(after.rows[0]!.private_state).toEqual({ votes: { a: "b" } });
      const status = await client.query<{ status: string }>("select r.status from game_rooms r join game_sessions s on s.room_id = r.id where s.id = $1", [session.id]);
      expect(status.rows[0]!.status).toBe("finished");
    });
  });

  it("records presence with touch_member", async () => {
    await inRollback(async () => {
      const { room, ids } = await roomWithPlayers(3);
      await client.query("update room_members set last_seen_at = now() - interval '1 hour' where room_id = $1", [room.id]);
      await client.query("select touch_member($1, $2)", [room.id, ids[2]]);
      const online = await client.query<{ user_id: string }>("select user_id from room_members where room_id = $1 and last_seen_at > now() - interval '30 seconds'", [room.id]);
      expect(online.rows.map((row) => row.user_id)).toEqual([ids[2]]);
    });
  });

  it("lets a member rename themselves and only the host rename others, before the round, to a name no one else has", async () => {
    await inRollback(async () => {
      const { room, ids } = await roomWithPlayers(3, "werewolf", 16);
      const rename = (host: string, target: string, name: string) => client.query<{ n: string }>("select rename_room_member($1, $2, $3, $4) as n", [room.id, host, target, name]);
      const nameOf = async (id: string) => (await client.query<{ display_name: string }>("select display_name from room_members where room_id = $1 and user_id = $2", [room.id, id])).rows[0]!.display_name;
      const fails = async (fn: () => Promise<unknown>) => {
        await client.query("savepoint rename_try");
        const message = await errorOf(fn());
        await client.query("rollback to savepoint rename_try");
        return message;
      };
      // Spaces are trimmed and collapsed; the guest's own profile and other rooms are untouched.
      const profileBefore = (await client.query<{ display_name: string }>("select display_name from guest_profiles where user_id = $1", [ids[1]])).rows[0]?.display_name;
      expect((await rename(ids[0]!, ids[1]!, "  Budi   Santoso ")).rows[0]!.n).toBe("Budi Santoso");
      expect(await nameOf(ids[1]!)).toBe("Budi Santoso");
      expect((await client.query<{ display_name: string }>("select display_name from guest_profiles where user_id = $1", [ids[1]])).rows[0]?.display_name).toBe(profileBefore);
      // Only the host may rename; a lookalike of another member's name (any case, any spacing) is refused.
      expect(await fails(() => rename(ids[2]!, ids[1]!, "Orang Lain"))).toContain("host_required");
      expect(await fails(() => rename(ids[0]!, ids[2]!, "budi  SANTOSO"))).toContain("duplicate_name");
      expect(await fails(() => rename(ids[0]!, ids[2]!, "Host"))).toContain("duplicate_name");
      // Keeping a member's own name is fine, and the host can rename themselves.
      expect((await rename(ids[0]!, ids[1]!, "budi santoso")).rows[0]!.n).toBe("budi santoso");
      expect((await rename(ids[0]!, ids[0]!, "Ketua")).rows[0]!.n).toBe("Ketua");
      // Anyone renames themselves, under the same name rules.
      expect((await rename(ids[2]!, ids[2]!, "Nama Sendiri")).rows[0]!.n).toBe("Nama Sendiri");
      expect(await fails(() => rename(ids[2]!, ids[2]!, "ketua"))).toContain("duplicate_name");
      // Invalid names, strangers, and a running round.
      expect(await fails(() => rename(ids[0]!, ids[1]!, "   "))).toContain("invalid_name");
      expect(await fails(() => rename(ids[0]!, ids[1]!, "x".repeat(25)))).toContain("invalid_name");
      const stranger = await guest();
      expect(await fails(() => rename(ids[0]!, stranger, "Orang Asing"))).toContain("member_not_found");
      await client.query("select leave_room($1, $2)", [room.id, ids[2]]);
      expect(await fails(() => rename(ids[0]!, ids[2]!, "Sudah Keluar"))).toContain("member_not_found");
      await client.query("update game_rooms set status = 'in_progress' where id = $1", [room.id]);
      expect(await fails(() => rename(ids[0]!, ids[1]!, "Terlambat"))).toContain("room_not_in_lobby");
    });
  });

  it("pairs a TV once with a valid, unexpired code", async () => {
    await inRollback(async () => {
      const { room } = await roomWithPlayers(3);
      await client.query("insert into room_tv_pairings(room_id, pairing_code, expires_at) values ($1, '123456', now() + interval '10 minutes')", [room.id]);
      const pair = async (code: string, hash: string) => (await client.query<{ paired: boolean }>("select pair_tv_screen($1, $2, $3) as paired", [room.id, code, hash])).rows[0]!.paired;
      expect(await pair("000000", "a".repeat(64))).toBe(false);
      expect(await pair("123456", "b".repeat(64))).toBe(true);
      expect(await pair("123456", "c".repeat(64))).toBe(false);
      await client.query("insert into room_tv_pairings(room_id, pairing_code, expires_at) values ($1, '654321', now() - interval '1 minute')", [room.id]);
      expect(await pair("654321", "d".repeat(64))).toBe(false);
      const screens = await client.query("select token_hash from room_tv_screens where room_id = $1", [room.id]);
      expect(screens.rows).toEqual([{ token_hash: "b".repeat(64) }]);
    });
  });

  describe("device-code TV pairing (the TV shows the code)", () => {
    const create = async (secret: string, linkCode: string, gameKey = "werewolf") =>
      (await client.query<{ created: boolean }>("select create_tv_link($1, $2, $3, 10) as created", [secret, linkCode, gameKey])).rows[0]!.created;
    const claim = async (userId: string, linkCode: string, roomId: string | null) =>
      (await client.query<{ result: string; linked_room_code: string | null }>("select result, linked_room_code from claim_tv_link($1, $2, $3)", [userId, linkCode, roomId])).rows[0]!;
    const redeem = async (secret: string, token: string) =>
      (await client.query<{ result: string; linked_room_code: string | null }>("select result, linked_room_code from redeem_tv_link($1, $2)", [secret, token])).rows[0]!;

    it("waits until the host claims the code, then trades it once for a TV screen", async () => {
      await inRollback(async () => {
        const { room, ids } = await roomWithPlayers(3, "werewolf");
        expect(await create("a".repeat(64), "111111")).toBe(true);
        expect(await redeem("a".repeat(64), "b".repeat(64))).toEqual({ result: "waiting", linked_room_code: null });
        expect(await claim(ids[0]!, "111111", room.id)).toEqual({ result: "ok", linked_room_code: room.code });
        expect(await claim(ids[0]!, "111111", room.id)).toEqual({ result: "link_used", linked_room_code: null });
        expect(await redeem("a".repeat(64), "c".repeat(64))).toEqual({ result: "paired", linked_room_code: room.code });
        expect(await redeem("a".repeat(64), "d".repeat(64))).toEqual({ result: "expired", linked_room_code: null });
        const screens = await client.query("select token_hash from room_tv_screens where room_id = $1", [room.id]);
        expect(screens.rows).toEqual([{ token_hash: "c".repeat(64) }]);
      });
    });

    it("only lets the host claim, only for a room of the TV's game", async () => {
      await inRollback(async () => {
        const { room, ids } = await roomWithPlayers(3, "werewolf");
        const other = await roomWithPlayers(3, "undercover");
        await create("e".repeat(64), "222222");
        expect((await claim(ids[1]!, "222222", room.id)).result).toBe("host_required");
        expect((await claim(other.ids[0]!, "222222", other.room.id)).result).toBe("wrong_game");
        expect((await claim(ids[0]!, "999999", room.id)).result).toBe("link_not_found");
        expect((await redeem("e".repeat(64), "f".repeat(64))).result).toBe("waiting");
      });
    });

    it("finds the host's newest open room of the TV's game when no room is given (QR flow)", async () => {
      await inRollback(async () => {
        const { room, ids } = await roomWithPlayers(3, "werewolf");
        await create("1".repeat(64), "333333");
        expect(await claim(ids[0]!, "333333", null)).toEqual({ result: "ok", linked_room_code: room.code });
        await create("2".repeat(64), "444444", "nine-lives");
        expect((await claim(ids[0]!, "444444", null)).result).toBe("no_hosted_room");
      });
    });

    it("rejects expired codes, replaces a TV's earlier request, and retries a taken code", async () => {
      await inRollback(async () => {
        const { room, ids } = await roomWithPlayers(3, "werewolf");
        await create("3".repeat(64), "555555");
        expect(await create("4".repeat(64), "555555")).toBe(false);
        expect(await create("3".repeat(64), "666666")).toBe(true);
        expect((await claim(ids[0]!, "555555", room.id)).result).toBe("link_not_found");
        await client.query("update tv_link_requests set expires_at = now() - interval '1 second' where secret_hash = $1", ["3".repeat(64)]);
        expect((await claim(ids[0]!, "666666", room.id)).result).toBe("link_not_found");
        expect((await redeem("3".repeat(64), "5".repeat(64))).result).toBe("expired");
      });
    });
  });

  describe("returning to the lobby after a round", () => {
    async function finishedRoom() {
      const started = await startedSession();
      const done = await client.query("select ok from apply_game_action($1, $2, 0, $3::jsonb)", [started.session.id, started.ids[0], JSON.stringify({ ...started.publicState, phase: "finished" })]);
      expect(done.rows[0]!.ok).toBe(true);
      // Same transaction clock: age the members' lobby_at so they count as still on the result screen.
      await client.query("update room_members set lobby_at = now() - interval '1 minute', last_seen_at = now() where room_id = $1", [started.room.id]);
      return started;
    }
    const statusOf = async (roomId: string) => (await client.query<{ status: string }>("select status from game_rooms where id = $1", [roomId])).rows[0]!.status;

    it("opens the lobby only after every active member is back", async () => {
      await inRollback(async () => {
        const { room, ids } = await finishedRoom();
        expect(await statusOf(room.id)).toBe("finished");
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[0]]);
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[1]]);
        expect(await statusOf(room.id)).toBe("finished");
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[2]]);
        expect(await statusOf(room.id)).toBe("lobby");
        const ready = await client.query("select count(*)::int as n from room_members where room_id = $1 and is_ready", [room.id]);
        expect(ready.rows[0]!.n).toBe(0);
      });
    });

    it("lets only the host open the lobby early and refuses it while a round runs", async () => {
      await inRollback(async () => {
        const { room, ids } = await finishedRoom();
        await client.query("savepoint s");
        expect(await errorOf(client.query("select return_to_lobby($1, $2, true)", [room.id, ids[1]]))).toContain("host_required");
        await client.query("rollback to savepoint s");
        await client.query("select return_to_lobby($1, $2, true)", [room.id, ids[0]]);
        expect(await statusOf(room.id)).toBe("lobby");
        const running = await startedSession();
        expect(await errorOf(client.query("select return_to_lobby($1, $2)", [running.room.id, running.ids[0]]))).toContain("room_in_progress");
      });
    });

    it("moves the host and opens the lobby when the host is the last one not back and leaves", async () => {
      await inRollback(async () => {
        const { room, ids } = await finishedRoom();
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[1]]);
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[2]]);
        expect(await statusOf(room.id)).toBe("finished");
        await client.query("select leave_room($1, $2)", [room.id, ids[0]]);
        expect(await statusOf(room.id)).toBe("lobby");
        const host = await client.query<{ host_user_id: string }>("select host_user_id from game_rooms where id = $1", [room.id]);
        expect(host.rows[0]!.host_user_id).toBe(ids[1]);
      });
    });

    it("treats a room everyone left as abandoned and refuses to return to it", async () => {
      await inRollback(async () => {
        const { room, ids } = await finishedRoom();
        for (const id of ids) await client.query("select leave_room($1, $2)", [room.id, id]);
        expect(await statusOf(room.id)).toBe("abandoned");
        expect(await errorOf(client.query("select return_to_lobby($1, $2)", [room.id, ids[0]]))).toContain("room_not_found");
      });
    });

    it("does not wait for members who went offline", async () => {
      await inRollback(async () => {
        const { room, ids } = await finishedRoom();
        // Two members closed their tab long ago; only the host is still around.
        await client.query("update room_members set last_seen_at = now() - interval '5 minutes' where room_id = $1 and user_id = any($2)", [room.id, [ids[1], ids[2]]]);
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[0]]);
        expect(await statusOf(room.id)).toBe("lobby");
      });
    });

    it("still waits for members who are online but have not come back", async () => {
      await inRollback(async () => {
        const { room, ids } = await finishedRoom();
        await client.query("update room_members set last_seen_at = now() - interval '5 minutes' where room_id = $1 and user_id = $2", [room.id, ids[2]]);
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[0]]);
        expect(await statusOf(room.id)).toBe("finished");
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[1]]);
        expect(await statusOf(room.id)).toBe("lobby");
      });
    });

    it("opens the lobby when the last member still on the result screen leaves", async () => {
      await inRollback(async () => {
        const { room, ids } = await finishedRoom();
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[0]]);
        await client.query("select return_to_lobby($1, $2)", [room.id, ids[1]]);
        expect(await statusOf(room.id)).toBe("finished");
        await client.query("select leave_room($1, $2)", [room.id, ids[2]]);
        expect(await statusOf(room.id)).toBe("lobby");
      });
    });
  });

  it("cleans up expired rooms and finished or abandoned rooms idle for over an hour", async () => {
    await inRollback(async () => {
      // updated_at is maintained by a trigger; switch it off so the test can age rooms.
      await client.query("alter table game_rooms disable trigger game_rooms_touch_updated_at");
      const make = async (status: string, updatedAgo: string, expiresIn = "10 hours") => {
        const { room } = await roomWithPlayers(1);
        await client.query(`update game_rooms set status = $2, updated_at = now() - interval '${updatedAgo}', expires_at = now() + interval '${expiresIn}' where id = $1`, [room.id, status]);
        return room.id;
      };
      const finishedOld = await make("finished", "2 hours");
      const abandonedOld = await make("abandoned", "2 hours");
      const finishedFresh = await make("finished", "10 minutes");
      const lobbyOld = await make("lobby", "5 hours");
      const inProgressOld = await make("in_progress", "5 hours");
      const expired = await make("lobby", "1 minute", "-1 minute");
      const deleted = (await client.query<{ n: number }>("select cleanup_expired_rooms() as n")).rows[0]!.n;
      expect(deleted).toBeGreaterThanOrEqual(3);
      const left = new Set((await client.query<{ id: string }>("select id from game_rooms where id = any($1)", [[finishedOld, abandonedOld, finishedFresh, lobbyOld, inProgressOld, expired]])).rows.map((row) => row.id));
      expect(left).toEqual(new Set([finishedFresh, lobbyOld, inProgressOld]));
    });
  });

  it("removes guests together with their rooms, but never a guest who still belongs to a surviving room", async () => {
    await inRollback(async () => {
      await client.query("alter table game_rooms disable trigger game_rooms_touch_updated_at");
      const seen = (id: string, ago: string) => client.query(`update guest_users set last_seen_at = now() - interval '${ago}' where id = $1`, [id]);
      const exists = async (id: string) => ((await client.query("select 1 from guest_users where id = $1", [id])).rowCount ?? 0) > 0;
      const profileRows = async (id: string) => (await client.query("select 1 from guest_profiles where user_id = $1", [id])).rowCount ?? 0;
      const expire = (roomId: string) => client.query("update game_rooms set expires_at = now() - interval '1 minute' where id = $1", [roomId]);

      // An expired room with a host and two players: all three guests go with it, profiles included.
      const gone = await roomWithPlayers(3);
      for (const id of gone.ids) await seen(id, "30 minutes");
      expect(await profileRows(gone.ids[1]!)).toBe(1);
      // A player who belongs to the expired room AND to a surviving room is kept.
      const survivor = await roomWithPlayers(1);
      await seen(survivor.ids[0]!, "30 minutes");
      const shared = await guest();
      await client.query("select join_room($1, $2, 'Dua Room')", [shared, gone.room.code]);
      await client.query("select join_room($1, $2, 'Dua Room')", [shared, survivor.room.code]);
      await seen(shared, "30 minutes");
      // A player of the expired room who was seen a minute ago keeps the row for now (the guest may be mid-request).
      const recent = await guest();
      await client.query("select join_room($1, $2, 'Baru Saja')", [recent, gone.room.code]);
      await seen(recent, "1 minute");
      // Guests who never joined a room: swept after an hour, kept when fresh.
      const staleOrphan = await guest(); await seen(staleOrphan, "2 hours");
      const freshOrphan = await guest(); await seen(freshOrphan, "10 minutes");
      // A host of a surviving room is never removed, however idle.
      await seen(survivor.ids[0]!, "5 hours");
      await expire(gone.room.id);

      expect((await client.query<{ n: number }>("select cleanup_expired_rooms() as n")).rows[0]!.n).toBeGreaterThanOrEqual(1);
      for (const id of gone.ids) expect(await exists(id), "member of the deleted room").toBe(false);
      expect(await profileRows(gone.ids[1]!)).toBe(0);
      expect(await exists(shared), "also in a surviving room").toBe(true);
      expect(await exists(recent), "seen a minute ago").toBe(true);
      expect(await exists(staleOrphan), "idle orphan").toBe(false);
      expect(await exists(freshOrphan), "fresh orphan").toBe(true);
      expect(await exists(survivor.ids[0]!), "host of a surviving room").toBe(true);
      expect((await client.query("select 1 from game_rooms where id = $1", [survivor.room.id])).rowCount).toBe(1);

      // A browser that still holds the cookie of a removed guest gets the same row back.
      const comeback = await client.query<{ id: string }>("insert into guest_users(id) values ($1) on conflict (id) do update set last_seen_at = now() returning id", [gone.ids[1]]);
      expect(comeback.rows[0]!.id).toBe(gone.ids[1]);
    });
  });

  describe("Nine Lives platform extensions (P-1 to P-3)", () => {
    async function nineLivesRoom(playerCount: number) {
      const ids = [await guest()];
      const room = (await client.query<{ id: string; code: string; min_players: number; max_players: number }>(
        "select id, code, min_players, max_players from create_room($1, $2, 'Host', '{}'::jsonb, 'nine-lives', 8, 2)",
        [ids[0], code()],
      )).rows[0]!;
      for (let index = 1; index < playerCount; index += 1) {
        const id = await guest();
        ids.push(id);
        await client.query("select join_room($1, $2, $3)", [id, room.code, `Pemain ${index}`]);
      }
      for (const id of ids) await client.query("select set_room_ready($1, $2, true)", [room.id, id]);
      return { room, ids };
    }
    const playersState = (ids: string[]) => JSON.stringify({ phase: "PLAYING", players: ids.map((id) => ({ id, alive: true })) });

    it("allows the nine-lives game key and starts a 2-player round", async () => {
      await inRollback(async () => {
        const { room, ids } = await nineLivesRoom(2);
        expect(room).toMatchObject({ min_players: 2, max_players: 8 });
        const session = await client.query("select id from start_game($1, $2, $3::jsonb, '{}'::jsonb, '[]'::jsonb)", [room.id, ids[0], playersState(ids)]);
        expect(session.rowCount).toBe(1);
      });
    });

    it("keeps the minimum of 3 for rooms created without one (Undercover and Werewolf)", async () => {
      await inRollback(async () => {
        const host = await guest();
        const room = (await client.query<{ id: string; code: string; min_players: number }>("select id, code, min_players from create_room($1, $2, 'Host', '{}'::jsonb, 'undercover', 12)", [host, code()])).rows[0]!;
        expect(room.min_players).toBe(3);
        const other = await guest();
        await client.query("select join_room($1, $2, 'Dua')", [other, room.code]);
        for (const id of [host, other]) await client.query("select set_room_ready($1, $2, true)", [room.id, id]);
        expect(await errorOf(client.query("select start_game($1, $2, $3::jsonb, '{}'::jsonb, '[]'::jsonb)", [room.id, host, playersState([host, other])]))).toContain("invalid_player_count");
      });
    });

    it("refuses a minimum below 2 or above the maximum", async () => {
      await inRollback(async () => {
        await client.query("savepoint s");
        expect(await errorOf(client.query("select create_room($1, $2, 'Host', '{}'::jsonb, 'nine-lives', 8, 1)", [await guest(), code()]))).toContain("invalid_player_count");
        await client.query("rollback to savepoint s");
        expect(await errorOf(client.query("select create_room($1, $2, 'Host', '{}'::jsonb, 'nine-lives', 8, 9)", [await guest(), code()]))).toContain("invalid_player_count");
      });
    });

    it("keeps member colors unique among active members and frees a color when its member leaves", async () => {
      await inRollback(async () => {
        const { room, ids } = await nineLivesRoom(3);
        await client.query("select set_member_color($1, $2, 'ungu')", [room.id, ids[0]]);
        await client.query("savepoint s");
        expect(await errorOf(client.query("select set_member_color($1, $2, 'ungu')", [room.id, ids[1]]))).toContain("color_taken");
        await client.query("rollback to savepoint s");
        // Picking the same color again is fine for its owner; changing it frees the old one.
        await client.query("select set_member_color($1, $2, 'ungu')", [room.id, ids[0]]);
        await client.query("select set_member_color($1, $2, 'biru')", [room.id, ids[0]]);
        await client.query("select set_member_color($1, $2, 'ungu')", [room.id, ids[1]]);
        await client.query("select leave_room($1, $2)", [room.id, ids[0]]);
        await client.query("select set_member_color($1, $2, 'biru')", [room.id, ids[2]]);
        const colors = await client.query<{ color: string | null }>("select color from room_members where room_id = $1 and left_at is null order by seat_no", [room.id]);
        expect(colors.rows.map((row) => row.color)).toEqual(["ungu", "biru"]);
        // Clearing with null is allowed.
        await client.query("select set_member_color($1, $2, null)", [room.id, ids[2]]);
      });
    });

    it("refuses colors with a bad format, from non-members, and while a round runs", async () => {
      await inRollback(async () => {
        const { room, ids } = await nineLivesRoom(2);
        await client.query("savepoint s");
        expect(await errorOf(client.query("select set_member_color($1, $2, 'Ungu Tua!')", [room.id, ids[0]]))).toContain("invalid_color");
        await client.query("rollback to savepoint s");
        expect(await errorOf(client.query("select set_member_color($1, $2, 'ungu')", [room.id, await guest()]))).toContain("not_a_member");
        await client.query("rollback to savepoint s");
        await client.query("select start_game($1, $2, $3::jsonb, '{}'::jsonb, '[]'::jsonb)", [room.id, ids[0], playersState(ids)]);
        expect(await errorOf(client.query("select set_member_color($1, $2, 'ungu')", [room.id, ids[0]]))).toContain("room_not_in_lobby");
      });
    });
  });

  it("drops a player who was gone for the whole round end, and lets them back in", async () => {
    await inRollback(async () => {
      const { room, ids, session } = await startedSession(3);
      await client.query("update game_sessions set status = 'finished', finished_at = now() where id = $1", [session.id]);
      await client.query("update game_rooms set status = 'finished' where id = $1", [room.id]);
      await client.query("update room_members set last_seen_at = now() where room_id = $1", [room.id]);
      const drop = async () => (await client.query<{ n: number }>("select drop_absent_members($1) as n", [room.id])).rows[0]!.n;
      expect(await drop()).toBe(0);
      // The host has not been seen since before the round ended.
      await client.query("update room_members set last_seen_at = now() - interval '2 minutes' where room_id = $1 and user_id = $2", [room.id, ids[0]]);
      expect(await drop()).toBe(1);
      const after = await client.query<{ host_user_id: string }>("select host_user_id from game_rooms where id = $1", [room.id]);
      expect(after.rows[0]!.host_user_id).toBe(ids[1]);
      await client.query("select restore_dropped_member($1, $2)", [room.id, ids[0]]);
      const back = await client.query("select seat_no, dropped_at from room_members where room_id = $1 and user_id = $2 and left_at is null", [room.id, ids[0]]);
      expect(back.rows).toEqual([{ seat_no: 1, dropped_at: null }]);
    });
  });

  /** A finished three-player round in which the host has been gone for two minutes. */
  async function roundWithAbsentHost() {
    const { room, ids, session } = await startedSession(3);
    await client.query("update game_sessions set status = 'finished', finished_at = now() where id = $1", [session.id]);
    await client.query("update game_rooms set status = 'finished' where id = $1", [room.id]);
    await client.query("update room_members set last_seen_at = now() where room_id = $1", [room.id]);
    await client.query("update room_members set last_seen_at = now() - interval '2 minutes' where room_id = $1 and user_id = $2", [room.id, ids[0]]);
    return { room, ids };
  }

  const offerFor = async (userId: string) => (await client.query("select room_code from find_return_offer($1)", [userId])).rows;

  it("offers the way back only while the player sits in no room and this one has space", async () => {
    await inRollback(async () => {
      const { room, ids } = await roundWithAbsentHost();
      await client.query("select drop_absent_members($1)", [room.id]);
      expect(await offerFor(ids[0]!)).toEqual([{ room_code: room.code }]);
      const newcomer = await guest();
      await client.query("select join_room($1, $2, 'Baru')", [newcomer, room.code]);
      await client.query("update game_rooms set max_players = 3 where id = $1", [room.id]);
      expect(await offerFor(ids[0]!)).toEqual([]);
      await client.query("select leave_room($1, $2)", [room.id, newcomer]);
      expect(await offerFor(ids[0]!)).toEqual([{ room_code: room.code }]);
      await client.query("select create_room($1, $2, 'Lain', $3::jsonb, 'undercover', 12)", [ids[0], code(), "{}"]);
      expect(await offerFor(ids[0]!)).toEqual([]);
    });
  });

  it("forgets the drop once the player joins again, so leaving on purpose offers nothing", async () => {
    await inRollback(async () => {
      const { room, ids } = await roundWithAbsentHost();
      await client.query("select drop_absent_members($1)", [room.id]);
      await client.query("select join_room($1, $2, 'Kembali')", [ids[0], room.code]);
      await client.query("select leave_room($1, $2)", [room.id, ids[0]]);
      expect(await offerFor(ids[0]!)).toEqual([]);
    });
  });

  it("keeps someone who just joined, and hands the host role to a player who is still there", async () => {
    await inRollback(async () => {
      const { room, ids } = await roundWithAbsentHost();
      // Seen when the round ended (so they stay), but not for a while.
      await client.query("update room_members set last_seen_at = now() - interval '40 seconds' where room_id = $1 and user_id = $2", [room.id, ids[1]]);
      const newcomer = await guest();
      await client.query("select join_room($1, $2, 'Baru')", [newcomer, room.code]);
      expect((await client.query<{ n: number }>("select drop_absent_members($1) as n", [room.id])).rows[0]!.n).toBe(1);
      const host = await client.query<{ host_user_id: string }>("select host_user_id from game_rooms where id = $1", [room.id]);
      expect(host.rows[0]!.host_user_id).toBe(ids[2]);
    });
  });

  it("drops nobody when everyone is gone", async () => {
    await inRollback(async () => {
      const { room, session } = await startedSession(3);
      await client.query("update game_sessions set status = 'finished', finished_at = now() where id = $1", [session.id]);
      await client.query("update game_rooms set status = 'finished' where id = $1", [room.id]);
      await client.query("update room_members set last_seen_at = now() - interval '2 minutes' where room_id = $1", [room.id]);
      expect((await client.query<{ n: number }>("select drop_absent_members($1) as n", [room.id])).rows[0]!.n).toBe(0);
    });
  });

  it("renames Flip 7 rooms to Lucky 7 without losing their rounds", async () => {
    await inRollback(async () => {
      // Back to a database that still knows the old key, then run the migration on real rows.
      await client.query("alter table game_rooms drop constraint game_rooms_game_key_check");
      await client.query("alter table game_rooms add constraint game_rooms_game_key_check check (true)");
      const { room, ids } = await roomWithPlayers(3, "flip-7-vengeance");
      for (const id of ids) await client.query("select set_room_ready($1, $2, true)", [room.id, id]);
      const state = {
        phase: "PENDING_BRUTAL_FLIP7_CHOICE",
        pendingBrutalFlip7: { playerId: ids[0] },
        lastAction: { kind: "FLIP7_BONUS" },
        players: ids.map((id) => ({ id, name: "Flip7", alive: true })),
      };
      const session = (await client.query<{ id: string }>(
        "select id from start_game($1, $2, $3::jsonb, $4::jsonb, '[]'::jsonb)",
        [room.id, ids[0], JSON.stringify(state), JSON.stringify({ public: state, drawPile: [] })],
      )).rows[0]!;
      await client.query("update game_sessions set phase = $2 where id = $1", [session.id, state.phase]);
      await client.query(
        "insert into game_sessions(room_id, round_no, status, phase, public_state) values ($1, 2, 'finished', 'GAME_OVER', $2::jsonb)",
        [room.id, JSON.stringify({ phase: "GAME_OVER", winnerId: ids[1] })],
      );
      await client.query(
        "insert into tv_link_requests(secret_hash, link_code, game_key, expires_at) values ($1, '000042', 'flip-7-vengeance', now() + interval '10 minutes')",
        ["a".repeat(64)],
      );

      await client.query(readFileSync("db/migrations/202612310002_lucky_7.sql", "utf8"));

      const renamed = {
        phase: "PENDING_BRUTAL_LUCKY7_CHOICE",
        pendingBrutalLucky7: { playerId: ids[0] },
        lastAction: { kind: "LUCKY7_BONUS" },
        players: state.players,
      };
      expect((await client.query("select game_key, status, settings->>'mode' as mode from game_rooms where id = $1", [room.id])).rows[0])
        .toEqual({ game_key: "lucky-7", status: "in_progress", mode: "vengeance" });
      expect((await client.query("select status, phase, public_state, state_version from game_sessions where room_id = $1 order by round_no", [room.id])).rows)
        .toEqual([
          { status: "in_progress", phase: renamed.phase, public_state: renamed, state_version: 1 },
          { status: "finished", phase: "GAME_OVER", public_state: { phase: "GAME_OVER", winnerId: ids[1] }, state_version: 1 },
        ]);
      expect((await client.query("select private_state from game_private_state where session_id = $1", [session.id])).rows[0])
        .toEqual({ private_state: { public: renamed, drawPile: [] } });
      expect((await client.query("select game_key from tv_link_requests where secret_hash = $1", ["a".repeat(64)])).rows[0])
        .toEqual({ game_key: "lucky-7" });
    });
  });

  it("ignores unknown ids without leaking a session", async () => {
    const result = await client.query("select ok, error_code from apply_game_action($1, $2, 0, '{}'::jsonb)", [randomUUID(), randomUUID()]);
    expect(result.rows[0]).toEqual({ ok: false, error_code: "session_not_found" });
  });
});
