import "server-only";
import { RateLimiter } from "@/lib/rate-limit";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAILY_LIMIT = 2000;

/** `TTS_DAILY_BUDGET` lines per rolling 24h, shared by the narrator and pilot routes; a sane default if unset or invalid. */
export function ttsDailyBudgetLimit(env: Record<string, string | undefined> = process.env) {
  const value = Number(env.TTS_DAILY_BUDGET);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_DAILY_LIMIT;
}

export function createTtsBudget(limit: number, windowMs = DAY_MS) {
  const limiter = new RateLimiter(limit, windowMs);
  return { allow: (now?: number) => limiter.allow("global", now) };
}

const sharedBudget = createTtsBudget(ttsDailyBudgetLimit());

/** Shared across every TTS route (narrator + pilot): caps total provider calls per rolling day. */
export function allowTtsCall(now?: number) {
  return sharedBudget.allow(now);
}
