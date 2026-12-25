import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, POST } from "@/app/api/rooms/[code]/bots/route";

const mocks = vi.hoisted(() => ({ userId: "host", gameKey: "flip-7-vengeance", addBot: vi.fn(), removeBot: vi.fn() }));

vi.mock("@/lib/auth/require-guest", () => ({ requireGuest: async () => ({ userId: mocks.userId }) }));
vi.mock("@/lib/rooms/code-guard", () => ({ findRoomForCode: async () => ({ room: { id: "room-1", host_user_id: "host", game_key: mocks.gameKey } }) }));
vi.mock("@/lib/rooms/repository", () => ({ addBot: mocks.addBot, removeBot: mocks.removeBot, listActiveMembers: async () => [{ display_name: "bot apollo" }], assignFreeColor: vi.fn() }));

const params = { params: Promise.resolve({ code: "ABC234" }) };
const request = (body: unknown) => new Request("http://localhost/api/rooms/ABC234/bots", { method: "POST", body: JSON.stringify(body) });
const BOT = "0b6f3f9e-1111-4222-8333-444455556666";

beforeEach(() => {
  mocks.userId = "host";
  mocks.gameKey = "flip-7-vengeance";
  mocks.addBot.mockReset().mockResolvedValue({});
  mocks.removeBot.mockReset().mockResolvedValue({});
});

describe("room bots route", () => {
  it("adds a bot with the next free name", async () => {
    const response = await POST(request({}), params);
    expect(response.status).toBe(201);
    expect(mocks.addBot).toHaveBeenCalledWith("room-1", "host", "Bot Boreas");
    mocks.gameKey = "nine-lives";
    await POST(request({}), params);
    expect(mocks.addBot).toHaveBeenLastCalledWith("room-1", "host", "Bot Alfa");
  });

  it("is for the host only", async () => {
    mocks.userId = "someone-else";
    expect((await POST(request({}), params)).status).toBe(403);
    expect((await DELETE(request({ userId: BOT }), params)).status).toBe(403);
    expect(mocks.addBot).not.toHaveBeenCalled();
    expect(mocks.removeBot).not.toHaveBeenCalled();
  });

  it("refuses a game that has no bots", async () => {
    mocks.gameKey = "werewolf";
    expect((await POST(request({}), params)).status).toBe(400);
    expect(mocks.addBot).not.toHaveBeenCalled();
  });

  it("passes the database's refusals on", async () => {
    mocks.addBot.mockRejectedValue(new Error("room_not_in_lobby"));
    expect((await POST(request({}), params)).status).toBe(409);
    mocks.removeBot.mockRejectedValue(new Error("bot_not_found"));
    expect((await DELETE(request({ userId: BOT }), params)).status).toBe(404);
  });

  it("limits how often one host can add bots", async () => {
    mocks.userId = "host";
    const statuses: number[] = [];
    for (let call = 0; call < 31; call += 1) statuses.push((await POST(request({}), params)).status);
    expect(statuses.at(-1)).toBe(429);
  });
});
