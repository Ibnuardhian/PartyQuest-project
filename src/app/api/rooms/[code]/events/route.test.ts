import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/rooms/[code]/events/route";
import { hashTvToken, newTvToken } from "@/lib/rooms/tv";

const mocks = vi.hoisted(() => ({ tvToken: undefined as string | undefined, queryOne: vi.fn(), unsubscribe: vi.fn() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (mocks.tvToken === undefined ? undefined : { value: mocks.tvToken }) }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/auth/require-guest", () => ({ requireGuest: async () => null }));
vi.mock("@/lib/db/pool", () => ({ query: vi.fn(), queryOne: mocks.queryOne }));
vi.mock("@/lib/db/room-events", () => ({ subscribeRoomChanges: async () => mocks.unsubscribe }));
vi.mock("@/lib/rooms/repository", () => ({ findRoomByCode: async () => ({ id: "room-1" }), isActiveMember: async () => false }));

const token = newTvToken();
let pairedRoom: string | null;
const open = (abort = new AbortController()) =>
  GET(new Request("http://localhost/api/rooms/ABC234/events", { signal: abort.signal }), { params: Promise.resolve({ code: "ABC234" }) });

beforeEach(() => {
  vi.useFakeTimers();
  pairedRoom = "room-1";
  mocks.tvToken = token;
  mocks.queryOne.mockReset().mockImplementation(async (_sql: string, [hash, roomId]: string[]) => (hash === hashTvToken(token) && roomId === pairedRoom ? {} : null));
  mocks.unsubscribe.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("room event stream for a TV-only cookie", () => {
  it("streams to the TV paired with the room, without ever refreshing its presence", async () => {
    const abort = new AbortController();
    const response = await open(abort);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    await vi.advanceTimersByTimeAsync(60_000);
    expect(mocks.queryOne).toHaveBeenCalledTimes(2);
    for (const [sql] of mocks.queryOne.mock.calls) expect(sql).toMatch(/^select /);
    expect(mocks.unsubscribe).not.toHaveBeenCalled();
    abort.abort();
    expect(mocks.unsubscribe).toHaveBeenCalledOnce();
  });

  it("closes the stream once the TV is unpaired", async () => {
    await open();
    pairedRoom = null;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(mocks.unsubscribe).toHaveBeenCalledOnce();
  });

  it("refuses a TV paired with another room", async () => {
    pairedRoom = "room-2";
    expect((await open()).status).toBe(403);
  });

  it("refuses a garbage token without touching the database", async () => {
    mocks.tvToken = "garbage";
    expect((await open()).status).toBe(403);
    expect(mocks.queryOne).not.toHaveBeenCalled();
  });
});
