"use client";

import { useEffect } from "react";
import { QUICK_RULES } from "@/games/lucky-7/rules";

/**
 * Shared "Aturan Singkat" sheet (docs/05 task 3.2), used by both the setup page and the phone controller's
 * utility bar. Lucky 7's rules module only has the one quick list (unlike Nine Lives' accordion of sections), so
 * this stays a single scrollable list; closes on Escape, the ✕, or a tap outside.
 */
export function RulesSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="l7-sheet-backdrop" onClick={onClose}>
    <section className="l7-sheet" role="dialog" aria-modal="true" aria-label="Aturan singkat Lucky 7" onClick={(event) => event.stopPropagation()}>
      <header className="l7-sheet-head"><b>Aturan Singkat</b><button type="button" className="l7-icon-button" aria-label="Tutup aturan" autoFocus onClick={onClose}>&times;</button></header>
      <ol className="l7-rule-list">{QUICK_RULES.map((rule, index) => <li key={rule}><span className="l7-rule-badge" aria-hidden="true">{index + 1}</span><span>{rule}</span></li>)}</ol>
    </section>
  </div>;
}
