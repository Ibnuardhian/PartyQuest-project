"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

/** How long a finished game stays on screen before the phone goes back to the room lobby by itself. */
export const AUTO_RETURN_SECONDS = 5;

/**
 * Off inside the `/dev` bench: its game screens are mounted without a real room, so leaving for `/room/<code>` would
 * throw the tester out of the sandbox (the bench restarts or steps the game itself).
 */
export const AutoReturnContext = createContext(true);

/**
 * Replaces a "Kembali ke lobi" button on a finished-game screen: counts down from mount, then calls `onReturn`
 * once. Mount it only while the result is on screen, so the countdown starts when the result appears.
 */
export function AutoReturnNotice({ onReturn, seconds = AUTO_RETURN_SECONDS }: { onReturn: () => void; seconds?: number }) {
  const enabled = useContext(AutoReturnContext);
  return enabled ? <Countdown onReturn={onReturn} seconds={seconds} /> : <p className="auto-return" role="status">Sandbox: kembali ke lobi otomatis dimatikan.</p>;
}

function Countdown({ onReturn, seconds }: { onReturn: () => void; seconds: number }) {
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
