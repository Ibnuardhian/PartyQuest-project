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

  private prune(since: number) {
    for (const [key, times] of this.hits) if (times.every((time) => time <= since)) this.hits.delete(key);
  }
}

/**
 * Best-effort client IP. Our own reverse proxy (see deploy/HOSTINGER.md) sets `X-Real-IP` to
 * `$remote_addr`, which a client cannot set itself (Nginx assigns it from the TCP connection), so
 * that header is trusted first. Without it, fall back to the last `X-Forwarded-For` entry: Vercel's
 * edge APPENDS the real client IP as the last entry, while every entry before it is whatever the
 * client itself sent. Not a strong identity even then (shared NAT) — only meant as a second
 * rate-limit key alongside the authenticated guest id, so minting a fresh guest cookie alone can't
 * reset a limiter.
 */
export function clientIpFromHeaders(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwardedFor = headers.get("x-forwarded-for");
  if (!forwardedFor) return "local";
  const parts = forwardedFor.split(",").map((part) => part.trim()).filter(Boolean);
  return parts.at(-1) || "local";
}
