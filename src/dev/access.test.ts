import { describe, expect, it } from "vitest";
import { checkDevPassword, createDevToken, DEV_SESSION_SECONDS, devToolsMode, safeDevPath, verifyDevToken } from "@/dev/access";

describe("devToolsMode", () => {
  it("is open in development, with or without ENABLE_DEV_TOOLS=1", () => {
    expect(devToolsMode({ NODE_ENV: "development" })).toBe("open");
    expect(devToolsMode({ NODE_ENV: "development", ENABLE_DEV_TOOLS: "1" })).toBe("open");
  });
  it("is locked in production when a password is set, off otherwise — ENABLE_DEV_TOOLS=1 never opens production", () => {
    expect(devToolsMode({ NODE_ENV: "production", DEV_TOOLS_PASSWORD: "secret" })).toBe("locked");
    expect(devToolsMode({ NODE_ENV: "production" })).toBe("off");
    expect(devToolsMode({ NODE_ENV: "production", DEV_TOOLS_PASSWORD: "" })).toBe("off");
    expect(devToolsMode({ NODE_ENV: "production", ENABLE_DEV_TOOLS: "1" })).toBe("off");
    expect(devToolsMode({ NODE_ENV: "production", ENABLE_DEV_TOOLS: "1", DEV_TOOLS_PASSWORD: "secret" })).toBe("locked");
  });
});

describe("dev password and token", () => {
  it("accepts only the configured password", () => {
    expect(checkDevPassword("secret", { DEV_TOOLS_PASSWORD: "secret" })).toBe(true);
    expect(checkDevPassword("Secret", { DEV_TOOLS_PASSWORD: "secret" })).toBe(false);
    expect(checkDevPassword("anything", {})).toBe(false);
  });
  it("verifies a fresh token, and rejects tampering, expiry, and a changed password", () => {
    const now = 1_700_000_000_000;
    const token = createDevToken("secret", now);
    expect(verifyDevToken(token, "secret", now + 1000)).toBe(true);
    expect(verifyDevToken(`${token}x`, "secret", now)).toBe(false);
    expect(verifyDevToken(token.replace("v1.", "v1.9"), "secret", now)).toBe(false);
    expect(verifyDevToken(token, "other", now)).toBe(false);
    expect(verifyDevToken(token, "secret", now + (DEV_SESSION_SECONDS + 1) * 1000)).toBe(false);
    expect(verifyDevToken(undefined, "secret", now)).toBe(false);
    expect(verifyDevToken(token, undefined, now)).toBe(false);
  });
});

describe("safeDevPath", () => {
  it("only lets same-site /dev paths through", () => {
    expect(safeDevPath("/dev/nine-lives")).toBe("/dev/nine-lives");
    expect(safeDevPath("/dev")).toBe("/dev");
    expect(safeDevPath("https://evil.example")).toBe("/dev");
    expect(safeDevPath("//evil.example")).toBe("/dev");
    expect(safeDevPath("/dev/../admin")).toBe("/dev");
    expect(safeDevPath(null)).toBe("/dev");
  });
});
