/** Puts a game's pictures, sounds, and fonts on the device before the first round. Knows nothing about games. */

export interface AssetManifest { images?: readonly string[]; audio?: readonly string[]; fonts?: readonly string[] }
export interface AssetProgress { done: number; total: number; failed: number; ready: boolean }
export type AssetKind = "image" | "audio" | "font";
export type AssetLoader = (url: string, kind: AssetKind) => Promise<unknown>;

/** A slow or dead file must never lock a room: after this the screen carries on without it. */
export const PRELOAD_TIMEOUT_MS = 20_000;

/** One request per file for the life of the page; a failed one is forgotten so it can be tried again. */
const requests = new Map<string, Promise<boolean>>();

async function browserLoad(url: string, kind: AssetKind) {
  if (kind === "image") {
    const image = new Image();
    image.src = url;
    return image.decode();
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(String(response.status));
  return response.arrayBuffer();
}

function request(url: string, kind: AssetKind, loader: AssetLoader) {
  let pending = requests.get(url);
  if (!pending) {
    pending = new Promise((resolve) => resolve(loader(url, kind))).then(
      () => { requests.set(url, Promise.resolve(true)); return true; },
      () => { requests.delete(url); return false; },
    );
    requests.set(url, pending);
  }
  return pending;
}

/** Never rejects: a file that fails, or is still loading at the timeout, is counted in `failed`. */
export function preloadAssets(manifest: AssetManifest, onProgress?: (progress: AssetProgress) => void, { timeoutMs = PRELOAD_TIMEOUT_MS, loader = browserLoad }: { timeoutMs?: number; loader?: AssetLoader } = {}) {
  const files = new Map<string, AssetKind>();
  for (const url of manifest.images ?? []) files.set(url, "image");
  for (const url of manifest.audio ?? []) files.set(url, "audio");
  for (const url of manifest.fonts ?? []) files.set(url, "font");
  const total = files.size;
  let done = 0;
  let failed = 0;
  const settled = new Set<string>();
  return new Promise<AssetProgress>((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      // Still loading: the next screen counts it as failed at once instead of waiting all over again.
      for (const url of files.keys()) if (!settled.has(url)) requests.set(url, Promise.resolve(false));
      const progress = { done: total, total, failed: failed + (total - done), ready: true };
      onProgress?.(progress);
      resolve(progress);
    };
    const timer = setTimeout(finish, timeoutMs);
    onProgress?.({ done, total, failed, ready: false });
    if (total === 0) finish();
    for (const [url, kind] of files) {
      void request(url, kind, loader).then((loaded) => {
        if (finished) return;
        settled.add(url);
        done += 1;
        if (!loaded) failed += 1;
        if (done === total) finish();
        else onProgress?.({ done, total, failed, ready: false });
      });
    }
  });
}
