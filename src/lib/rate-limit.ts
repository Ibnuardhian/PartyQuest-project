/**
 * Small in-memory sliding-window limiter. Per server process only (each serverless instance has
 * its own window), which is enough to stop a runaway client from burning TTS quota.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly limit: number, private readonly windowMs: number) {}

  /** Records a hit and returns true when the key is still within its limit. */
  allow(key: string, now = Date.now()) {
    const since = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((time) => time > since);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.prune(since);
    return true;
  }

  /** Whether `key` is still within its limit, without recording a hit — for gating on a count only a caller records elsewhere (e.g. only on failure). */
  peek(key: string, now = Date.now()) {
    const since = now - this.windowMs;
    return (this.hits.get(key) ?? []).filter((time) => time > since).length < this.limit;
  }

  /**
   * Undoes the most recent `allow()` hit for `key`. For reserving a slot before doing work whose
   * outcome decides whether it should actually count (e.g. a tentative hit that turns out not to
   * be the failure being budgeted) — reserve eagerly with `allow()`, then `release()` it back if
   * the work didn't turn out to be what you're limiting. Unlike `peek()` + record-after-the-fact,
   * this closes the gap where concurrent requests could all pass a `peek()` before any of them
   * records, letting a burst through uncounted.
   */
  release(key: string) {
    this.hits.get(key)?.pop();
  }

  private prune(since: number) {
    for (const [key, times] of this.hits) if (times.every((time) => time <= since)) this.hits.delete(key);
  }
}

/**
 * Best-effort client IP from the last `X-Forwarded-For` entry. Deliberately NOT `X-Real-IP`: that
 * header is only trustworthy once a reverse proxy is confirmed to overwrite it (our own Nginx
 * snippet in deploy/HOSTINGER.md does, but that's a manual edit to a live server — this code can't
 * verify it actually happened), whereas the last X-Forwarded-For entry is correct either way: our
 * Nginx overwrites that header with `$remote_addr` (so its single entry is already the real IP),
 * and even a deployment that only *appends* to a client-supplied X-Forwarded-For (our own prior
 * Nginx config, or any proxy that follows that convention) still leaves the real client IP as the
 * last entry, with every entry before it being whatever the client itself sent. Not a strong
 * identity even then (shared NAT) — only meant as a second rate-limit key alongside the
 * authenticated guest id, so minting a fresh guest cookie alone can't reset a limiter.
 */
export function clientIpFromHeaders(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (!forwardedFor) return "local";
  const parts = forwardedFor.split(",").map((part) => part.trim()).filter(Boolean);
  return parts.at(-1) || "local";
}
