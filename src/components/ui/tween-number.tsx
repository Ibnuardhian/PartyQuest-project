"use client";

import { useEffect, useRef, useState } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A number that rolls to its new value instead of jumping (`delay` lets it wait for the flying chips to land). */
export function TweenNumber({ value, ms = 800, delay = 0 }: { value: number; ms?: number; delay?: number }) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  useEffect(() => {
    const from = shownRef.current;
    if (from === value) return;
    let frame = 0;
    const startTimer = window.setTimeout(() => {
      const start = performance.now();
      const duration = reducedMotion() ? 0 : ms;
      const step = (time: number) => {
        const progress = duration === 0 ? 1 : Math.min(1, (time - start) / duration);
        const next = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
        shownRef.current = next;
        setShown(next);
        if (progress < 1) frame = window.requestAnimationFrame(step);
      };
      frame = window.requestAnimationFrame(step);
    }, delay);
    return () => { window.clearTimeout(startTimer); window.cancelAnimationFrame(frame); shownRef.current = value; setShown(value); };
  }, [value, ms, delay]);
  return <>{shown}</>;
}
