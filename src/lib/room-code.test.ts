import { describe, expect, it } from "vitest";
import { cleanRoomInput, generateRoomCode, normalizeRoomCode } from "@/lib/room-code";

describe("room code", () => {
  it("is three letters then three digits", () => {
    for (let run = 0; run < 500; run += 1) expect(generateRoomCode()).toMatch(/^[A-Z]{3}[0-9]{3}$/);
  });

  it("still finds a room whose code was made before the letters-then-digits shape", () => {
    expect(normalizeRoomCode(" k7mq2x ")).toBe("K7MQ2X");
    expect(normalizeRoomCode("ABC12")).toBeNull();
    expect(normalizeRoomCode("ABC-23")).toBeNull();
  });

  it("tells O from 0 and I from 1 by their place", () => {
    expect(normalizeRoomCode("01ciob")).toBe("OIC10B");
    expect(normalizeRoomCode("abc1o2")).toBe("ABC102");
  });

  it("keeps only letters and digits while someone types", () => {
    expect(cleanRoomInput("abc 1-2.3xyz")).toBe("ABC123");
  });
});
