/** Saving lobby settings and ordering room snapshots, kept out of the component so both can be tested. */

export const SETTINGS_NOT_SAVED = "Pengaturan belum tersimpan.";

/** Returns what the server saved. Every failure, a dropped connection or a proxy's HTML page too, throws a message a player can read. */
export async function patchSettings(code: string, settings: unknown, send: typeof fetch = fetch): Promise<unknown> {
  let response: Response;
  let payload: { data?: { settings?: unknown }; error?: { message?: string } };
  try {
    response = await send(`/api/rooms/${code}/settings`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings }) });
    payload = await response.json() as typeof payload;
  } catch {
    throw new Error(`${SETTINGS_NOT_SAVED} Cek koneksi lalu ulangi.`);
  }
  if (!response.ok) throw new Error(payload.error?.message ?? SETTINGS_NOT_SAVED);
  return payload.data?.settings ?? settings;
}

/**
 * Room snapshots can answer out of order. Call `start` when a request leaves; `claim` says whether its answer is
 * still the newest (null: drop it). `supersede` outdates every request already on its way. A request that wanted to
 * follow a started game hands that wish to the newer answer that overtook it.
 */
export function createOrder() {
  let issued = 0;
  let applied = 0;
  let wanted = 0;
  return {
    start(redirect = false) {
      const mine = ++issued;
      if (redirect) wanted = mine;
      return function claim() {
        if (mine < applied) return null;
        applied = mine;
        const follow = { redirect: wanted > 0 };
        // An answer sent before the wish was made may not show the game yet, so the wish stays.
        if (mine >= wanted) wanted = 0;
        return follow;
      };
    },
    supersede() { applied = ++issued; },
  };
}
