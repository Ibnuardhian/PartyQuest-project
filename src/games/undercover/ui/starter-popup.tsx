"use client";

import { useEffect, useState } from "react";

const SHOW_MS = 3000;

/**
 * "Who speaks first", once per clue round (remembered in this tab, so a refresh does not repeat it). Mount it with
 * `key={storageKey}`. The name also stays on the clue screen, so missing the popup costs nothing.
 */
export function StarterPopup({ name, isMe = false, storageKey }: { name: string; isMe?: boolean; storageKey: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = window.sessionStorage.getItem(storageKey) === "1"; } catch { /* storage can be blocked */ }
    if (seen) return;
    const timer = window.setTimeout(() => setOpen(true), 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);
  useEffect(() => {
    if (!open) return;
    try { window.sessionStorage.setItem(storageKey, "1"); } catch { /* storage can be blocked */ }
    const timer = window.setTimeout(() => setOpen(false), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [open, storageKey]);

  if (!open) return null;
  return <div className="uc-intro" role="dialog" aria-live="polite" aria-label="Giliran pertama" onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
    <div className="uc-intro-card">
      <button type="button" className="uc-intro-close" aria-label="Tutup giliran pertama" autoFocus onClick={() => setOpen(false)}>✕</button>
      <span className="section-kicker">GILIRAN PERTAMA</span>
      <p className="uc-starter-name">{isMe ? "Kamu jalan pertama!" : name}</p>
      <small>{isMe ? "Beri petunjuk lebih dulu, lalu lanjut searah jarum jam." : "Jalan pertama, lalu lanjut searah jarum jam."}</small>
    </div>
  </div>;
}
