import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/rooms/[code]/members/[userId]/route";

const HOST = "0b6f3f9e-1111-4222-8333-444455556666";
const PLAYER = "0b6f3f9e-1111-4222-8333-444455557777";
const mocks = vi.hoisted(() => ({ userId: "", signedIn: true, gameKey: "undercover", rename: vi.fn() }));

vi.mock("@/lib/auth/require-guest", () => ({ requireGuest: async () => (mocks.signedIn ? { userId: mocks.userId } : null) }));
vi.mock("@/lib/rooms/code-guard", () => ({ findRoomForCode: async () => ({ room: { id: "room-1", host_user_id: HOST, game_key: mocks.gameKey } }) }));
vi.mock("@/lib/rooms/repository", () => ({ renameRoomMember: mocks.rename }));

const rename = (target: string, body: unknown = { displayName: "Budi" }) => PATCH(
  new Request(`http://localhost/api/rooms/ABC234/members/${target}`, { method: "PATCH", body: JSON.stringify(body) }),
  { params: Promise.resolve({ code: "ABC234", userId: target }) },
);

beforeEach(() => {
  mocks.userId = PLAYER;
  mocks.signedIn = true;
  mocks.gameKey = "undercover";
  mocks.rename.mockReset().mockResolvedValue({ display_name: "Budi" });
});

describe("member rename route", () => {
  it("lets a player rename themselves, with the actor taken from the cookie", async () => {
    const response = await rename(PLAYER);
    expect(response.status).toBe(200);
    expect(mocks.rename).toHaveBeenCalledWith("room-1", PLAYER, PLAYER, "Budi");
  });

  it("refuses renaming somebody else, host included, where everyone renames themselves", async () => {
    expect((await rename(HOST)).status).toBe(403);
    mocks.userId = HOST;
    expect((await rename(PLAYER)).status).toBe(403);
    expect(mocks.rename).not.toHaveBeenCalled();
  });

  it("leaves every rename to the host in Werewolf", async () => {
    mocks.gameKey = "werewolf";
    expect((await rename(PLAYER)).status).toBe(403);
    expect((await rename(HOST)).status).toBe(403);
    expect(mocks.rename).not.toHaveBeenCalled();
    mocks.userId = HOST;
    expect((await rename(PLAYER, { displayName: "  Budi   S " })).status).toBe(200);
    expect(mocks.rename).toHaveBeenCalledWith("room-1", HOST, PLAYER, "Budi S");
    expect((await rename(HOST)).status).toBe(200);
  });

  it("passes a name already taken on as a refusal", async () => {
    mocks.rename.mockRejectedValue(new Error("duplicate_name"));
    expect((await rename(PLAYER)).status).toBe(409);
  });

  it("refuses a visitor, a bad name, and an extra field before the database", async () => {
    expect((await rename(PLAYER, { displayName: "" })).status).toBe(400);
    expect((await rename(PLAYER, { displayName: "Budi", userId: HOST })).status).toBe(400);
    expect((await rename("not-a-uuid")).status).toBe(404);
    mocks.signedIn = false;
    expect((await rename(PLAYER)).status).toBe(401);
    expect(mocks.rename).not.toHaveBeenCalled();
  });
});
