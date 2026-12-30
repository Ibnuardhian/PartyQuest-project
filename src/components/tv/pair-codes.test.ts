import { describe, expect, it } from "vitest";
import { cleanPairingCode, cleanRoomCode, formatLinkCode, linkCodeFromQr } from "@/components/tv/pair-codes";

describe("TV pairing input", () => {
  it("upper-cases a room code and drops characters outside the room alphabet", () => {
    expect(cleanRoomCode("abc 234")).toBe("ABC234");
    expect(cleanRoomCode("io01-xy")).toBe("IO01XY");
  });

  it("keeps at most six characters of each code", () => {
    expect(cleanRoomCode("ABCDEFGH")).toBe("ABCDEF");
    expect(cleanPairingCode("12-34 5678")).toBe("123456");
  });

  it("keeps only digits in the TV code", () => {
    expect(cleanPairingCode("a1b2c3")).toBe("123");
  });

  it("shows a TV link code as two groups of three digits", () => {
    expect(formatLinkCode("048213")).toBe("048 213");
  });

  it("reads the link code only from this site's own TV link address", () => {
    const origin = "https://partyquest.example";
    expect(linkCodeFromQr("https://partyquest.example/tv-link/048213", origin)).toBe("048213");
    expect(linkCodeFromQr(" https://partyquest.example/tv-link/048213/ ", origin)).toBe("048213");
    expect(linkCodeFromQr("https://evil.example/tv-link/048213", origin)).toBeNull();
    expect(linkCodeFromQr("https://partyquest.example/tv-link/04821", origin)).toBeNull();
    expect(linkCodeFromQr("https://partyquest.example/rooms/048213", origin)).toBeNull();
    expect(linkCodeFromQr("048213", origin)).toBeNull();
  });
});
