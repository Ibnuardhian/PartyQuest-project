import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gameModules } from "@/games/registry";
import { preloadAssets, type AssetProgress } from "@/lib/asset-preload";

afterEach(() => vi.useRealTimers());

describe("asset preload", () => {
  it("loads each file once, reports progress to the total, and keeps going past a failure", async () => {
    const loader = vi.fn(async (url: string) => { if (url === "/a/bad") throw new Error("404"); });
    const seen: AssetProgress[] = [];
    const result = await preloadAssets({ images: ["/a/one", "/a/one", "/a/bad"], fonts: ["/a/font"] }, (progress) => seen.push(progress), { loader });
    expect(result).toEqual({ done: 3, total: 3, failed: 1, ready: true });
    expect(seen[0]).toEqual({ done: 0, total: 3, failed: 0, ready: false });
    expect(seen.at(-1)).toEqual(result);

    await preloadAssets({ images: ["/a/one", "/a/bad"] }, undefined, { loader });
    expect(loader.mock.calls.map(([url]) => url)).toEqual(["/a/one", "/a/bad", "/a/font", "/a/bad"]);
  });

  it("counts a file still loading at the timeout as failed", async () => {
    vi.useFakeTimers();
    const loader = (url: string) => (url === "/b/hangs" ? new Promise(() => undefined) : Promise.resolve());
    const pending = preloadAssets({ audio: ["/b/fine", "/b/hangs"] }, undefined, { loader, timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await pending).toEqual({ done: 2, total: 2, failed: 1, ready: true });
    expect(await preloadAssets({ audio: ["/b/fine", "/b/hangs"] }, undefined, { loader, timeoutMs: 1000 })).toMatchObject({ failed: 1, ready: true });
  });

  it("is ready at once with nothing to load", async () => {
    expect(await preloadAssets({})).toEqual({ done: 0, total: 0, failed: 0, ready: true });
  });

  it("only lists files that are in public/", () => {
    for (const game of gameModules) {
      const manifest = game.assets?.() ?? {};
      for (const url of [...(manifest.images ?? []), ...(manifest.audio ?? []), ...(manifest.fonts ?? [])]) {
        expect(existsSync(join(process.cwd(), "public", url)), `${game.key}: ${url}`).toBe(true);
      }
    }
  });
});
