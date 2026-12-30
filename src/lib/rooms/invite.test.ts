import { describe, expect, it } from "vitest";
import { INVITE_KEY_PATTERN, inviteKey, isValidInviteKey } from "@/lib/rooms/invite";
import { inviteKeyFromSearch, invitePath } from "@/lib/room-code";

const SECRET = "test-secret-at-least-32-characters-long";
const room = { id: "11111111-1111-4111-8111-111111111111", invite_salt: "22222222-2222-4222-8222-222222222222" };

describe("room invite key", () => {
  it("is a stable 10-character token for the same room and salt", () => {
    const key = inviteKey(room, SECRET);
    expect(key).toMatch(/^[A-Za-z0-9_-]{10}$/);
    expect(inviteKey(room, SECRET)).toBe(key);
    expect(isValidInviteKey(room, key, SECRET)).toBe(true);
  });

  it("fails for another room, a rotated salt, another secret, or a malformed key", () => {
    const key = inviteKey(room, SECRET);
    expect(isValidInviteKey({ ...room, id: "33333333-3333-4333-8333-333333333333" }, key, SECRET)).toBe(false);
    expect(isValidInviteKey({ ...room, invite_salt: "44444444-4444-4444-8444-444444444444" }, key, SECRET)).toBe(false);
    expect(isValidInviteKey(room, key, `${SECRET}-other`)).toBe(false);
    expect(isValidInviteKey(room, key.slice(1), SECRET)).toBe(false);
    expect(isValidInviteKey(room, `${key.slice(0, 9)}!`, SECRET)).toBe(false);
    expect(isValidInviteKey(room, null, SECRET)).toBe(false);
    expect(isValidInviteKey(room, "", SECRET)).toBe(false);
  });

  it("still takes the request of an older 22-character link, without trusting its key", () => {
    const old = `${inviteKey(room, SECRET)}abcdefghijkl`;
    expect(old).toMatch(INVITE_KEY_PATTERN);
    expect(isValidInviteKey(room, old, SECRET)).toBe(false);
  });

  it("survives the trip through the link a phone opens", () => {
    const key = inviteKey(room, SECRET);
    expect(inviteKeyFromSearch(invitePath("ABC234", key).split("/room/ABC234")[1]!)).toBe(key);
  });

  it("builds the share path with the token as k", () => {
    expect(invitePath("ABC234", "a-b_c")).toBe("/room/ABC234?k=a-b_c");
    expect(invitePath("ABC234", null)).toBe("/room/ABC234");
  });
});
