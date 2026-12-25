"use client";

import { useEffect, useRef, useState } from "react";
import type { Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import type { HeldCard } from "@/games/flip-7-vengeance/motion";
import { sfx } from "@/games/flip-7-vengeance/ui/sfx";
import { betterSample, pickUp, present, stage, still, type ClockSample, type Frame } from "@/games/flip-7-vengeance/ui/staging";
import { moveCues } from "@/games/flip-7-vengeance/ui/table-sounds";

/** A picture shown this long after its time (a backgrounded tab) makes no sound. */
const LATE_CUE_MS = 500;
/** A screen this far behind stops replaying and jumps to the table (only when moves come faster than people make them). */
const MAX_LAG_MS = 8000;

/** The server's time on this device; feed it every response that carries `serverNow`. */
export function useServerClock() {
  const [clock] = useState(() => {
    let best: ClockSample | null = null;
    return {
      sample(serverNow: number | undefined, sentAt: number) {
        if (typeof serverNow === "number") best = betterSample(best, serverNow, sentAt, Date.now());
      },
      now: () => Date.now() + (best?.offset ?? 0),
    };
  });
  return clock;
}

interface Queue { id: string; seq: number; tail: Flip7PublicState; held?: HeldCard[]; end: number; latest: Flip7PublicState; batch: number; running: boolean }

/**
 * The table as this screen should show it now. `latest` is the newest server state; the card moves in its log are
 * played out before the screen catches up with it. `id` is the session, `speaker` plays every card sound, others only the draw.
 */
export function useStagedTable(id: string | null, latest: Flip7PublicState | null, now: () => number, speaker: boolean): Frame | null {
  const [shown, setShown] = useState<{ id: string; seq: number; frame: Frame } | null>(null);
  const queueRef = useRef<Queue | null>(null);
  const timers = useRef(new Set<number>());
  const speakerRef = useRef(speaker);

  useEffect(() => { speakerRef.current = speaker; }, [speaker]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    if (!id || !latest) return;
    const events = latest.events ?? [];
    const seq = events.at(-1)?.seq ?? 0;
    const at = now();
    const show = (frame: Frame) => setShown({ id, seq, frame });
    // Every change goes through a timer; equal due times keep their order.
    const schedule = (due: number, run: () => void) => {
      const timer = window.setTimeout(() => { timers.current.delete(timer); run(); }, Math.max(0, due - now()));
      timers.current.add(timer);
    };

    const queue = queueRef.current;
    const picked = queue?.id === id ? pickUp(events, queue.seq, at) : null;
    if (!queue || !picked || picked.gap || seq < queue.seq || (queue.running && queue.end - at > MAX_LAG_MS)) {
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current.clear();
      queueRef.current = { id, seq, tail: latest, end: 0, latest, batch: 0, running: false };
      schedule(0, () => show(still(latest)));
      return;
    }
    const { fresh, from } = picked;
    queue.seq = seq;
    queue.latest = latest;
    if (fresh.length === 0) {
      if (!queue.running) {
        queue.tail = latest;
        queue.held = undefined;
        schedule(0, () => show(still(latest)));
      }
      return;
    }

    const { frames, end, tail, held } = stage(queue.tail, fresh, queue.running ? queue.end : from, queue.held);
    const batch = (queue.batch += 1);
    queue.tail = tail;
    queue.held = held;
    queue.end = end;
    queue.running = true;
    for (const frame of frames) {
      schedule(frame.at, () => {
        show(frame);
        if (now() - frame.at < LATE_CUE_MS) for (const key of [...moveCues(frame.flying, false), ...moveCues(frame.arrived, true)]) {
          // Every screen hears a draw; the other card sounds belong to the table speaker.
          if (speakerRef.current || key === "draw") sfx().play(key);
        }
      });
    }
    // A moment after the last picture. A newer batch takes over instead.
    schedule(end + 20, () => {
      if (batch !== queue.batch) return;
      queue.running = false;
      queue.tail = queue.latest;
      queue.held = undefined;
      show({ ...still(queue.latest), arrived: frames.at(-1)?.arrived ?? [] });
    });
  }, [id, latest, now]);

  if (shown && shown.id === id) return present(shown.frame, shown.seq, latest?.events?.at(-1)?.seq ?? 0);
  return latest ? still(latest) : null;
}
