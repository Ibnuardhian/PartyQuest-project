"use client";

import { useEffect, useRef, useState } from "react";

/** How long a finished game stays on screen before the phone goes back to the room lobby by itself. */
export const AUTO_RETURN_SECONDS = 5;

/**
 * Replaces a "Kembali ke lobi" button on a finished-game screen: counts down from mount, then calls `onReturn`
 * once. Mount it only while the result is on screen, so the countdown starts when the result appears.
 */
export function AutoReturnNotice({ onReturn, seconds = AUTO_RETURN_SECONDS }: { onReturn: () => void; seconds?: number }) {
  const [left, setLeft] = useState(seconds);
  const returnRef = useRef(onReturn);
  const fired = useRef(false);
  useEffect(() => { returnRef.current = onReturn; }, [onReturn]);

  useEffect(() => {
    const timer = window.setInterval(() => setLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (left > 0 || fired.current) return;
    fired.current = true;
    returnRef.current();
  }, [left]);

  return <p className="auto-return" role="status" aria-live="polite">
    <span>Kembali ke lobi otomatis dalam {left} detik…</span>
    <i className="auto-return-bar" style={{ animationDuration: `${seconds}s` }} aria-hidden="true" />
  </p>;
}
