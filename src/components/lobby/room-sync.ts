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
 * Room snapshots can answer out of order. Call `start` when a request leaves; the returned check says whether its
 * answer is still the newest, and claims that place. `supersede` outdates every request already on its way.
 */
export function createOrder() {
  let issued = 0;
  let applied = 0;
  return {
    start() {
      const mine = ++issued;
      return () => {
        if (mine < applied) return false;
        applied = mine;
        return true;
      };
    },
    supersede() { applied = ++issued; },
  };
}
