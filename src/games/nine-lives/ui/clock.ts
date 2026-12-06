"use client";

import { useEffect, useState } from "react";
import type { NineLivesPublicState, PublicPlayer } from "@/games/nine-lives/contract";

/** Below this a clock is drawn as a warning (docs/03 §3 adaptation). */
export const CLOCK_WARNING_MS = 30_000;

/** Chess-clock time a player has left at server time `now`: the running turn is subtracted live. */
export function clockLeftMs(pub: Pick<NineLivesPublicState, "clockPlayerId" | "clockStartedAt">, player: Pick<PublicPlayer, "id" | "clockRemainingMs">, now: number | null) {
  if (now === null || pub.clockPlayerId !== player.id || !pub.clockStartedAt) return player.clockRemainingMs;
  return Math.max(0, player.clockRemainingMs - Math.max(0, now - Date.parse(pub.clockStartedAt)));
}

/** "2:05" for a clock; whole seconds rounded up so 0:00 only shows once time is really out. */
export function formatClock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Whole seconds until an ISO deadline at server time `now` (0 when passed, null without a deadline). */
export function secondsUntil(deadlineAt: string | null, now: number | null) {
  if (!deadlineAt || now === null) return null;
  return Math.max(0, Math.ceil((Date.parse(deadlineAt) - now) / 1000));
}

/**
 * Server time that keeps ticking between fetches: the last `serverNow` plus the time since it arrived. Screens only
 * draw countdowns from it; the server decides when a clock has really run out.
 */
export function useServerNow(serverNow: number | null, receivedAt: number | null, tickMs = 250) {
  const [localNow, setLocalNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLocalNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, tickMs);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [tickMs]);
  if (serverNow === null || receivedAt === null || localNow === null) return null;
  return serverNow + Math.max(0, localNow - receivedAt);
}
