/**
 * Lets a game's own screen run against the dev sandbox: while installed, the few API calls a screen makes for its
 * session are answered in the browser instead of going to the server. Everything else passes through untouched.
 */

export interface DevReply { status: number; body: unknown }
export type DevRoute = (request: { method: string; path: string; body: unknown }) => DevReply | null;

const json = (reply: DevReply) => new Response(JSON.stringify(reply.body), { status: reply.status, headers: { "Content-Type": "application/json" } });

/** Returns a function that puts the real `fetch` back. */
export function installDevFetch(route: DevRoute): () => void {
  const original = window.fetch;
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? String(input) : input.url, window.location.origin);
    if (url.origin === window.location.origin) {
      const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
      let body: unknown = null;
      if (typeof init?.body === "string") {
        try { body = JSON.parse(init.body); } catch { body = null; }
      }
      const reply = route({ method, path: url.pathname, body });
      if (reply) return json(reply);
    }
    return original(input, init);
  };
  return () => { window.fetch = original; };
}

export const ok = (data: unknown): DevReply => ({ status: 200, body: { data } });
export const fail = (status: number, code: string, message: string): DevReply => ({ status, body: { error: { code, message } } });
