import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/rooms/code-guard";
import { INVITE_KEY_PATTERN, inviteKey, isValidInviteKey } from "@/lib/rooms/invite";
import { invitePath } from "@/lib/room-code";

const SECRET = "test-secret-at-least-32-characters-long";
const room = { id: "11111111-1111-4111-8111-111111111111", invite_salt: "22222222-2222-4222-8222-222222222222" };

describe("room invite key", () => {
  it("is a stable 22-character token for the same room and salt", () => {
    const key = inviteKey(room, SECRET);
    expect(key).toMatch(INVITE_KEY_PATTERN);
    expect(inviteKey(room, SECRET)).toBe(key);
    expect(isValidInviteKey(room, key, SECRET)).toBe(true);
  });

  it("fails for another room, a rotated salt, another secret, or a malformed key", () => {
    const key = inviteKey(room, SECRET);
    expect(isValidInviteKey({ ...room, id: "33333333-3333-4333-8333-333333333333" }, key, SECRET)).toBe(false);
    expect(isValidInviteKey({ ...room, invite_salt: "44444444-4444-4444-8444-444444444444" }, key, SECRET)).toBe(false);
    expect(isValidInviteKey(room, key, `${SECRET}-other`)).toBe(false);
    expect(isValidInviteKey(room, key.slice(1), SECRET)).toBe(false);
    expect(isValidInviteKey(room, `${key.slice(0, 21)}!`, SECRET)).toBe(false);
    expect(isValidInviteKey(room, null, SECRET)).toBe(false);
    expect(isValidInviteKey(room, "", SECRET)).toBe(false);
  });

  it("builds the share path with the token as k", () => {
    expect(invitePath("ABC234", "a-b_c")).toBe("/room/ABC234?k=a-b_c");
    expect(invitePath("ABC234", null)).toBe("/room/ABC234");
  });
});

describe("clientIp", () => {
  it("prefers x-real-ip, else the last forwarded hop that our proxy appended", () => {
    expect(clientIp("1.1.1.1, 2.2.2.2", "9.9.9.9")).toBe("9.9.9.9");
    expect(clientIp("6.6.6.6 , 203.0.113.7", null)).toBe("203.0.113.7");
    expect(clientIp("203.0.113.7", "  ")).toBe("203.0.113.7");
    expect(clientIp(null, null)).toBeNull();
  });
});
