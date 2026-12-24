"use client";

import { useEffect } from "react";
import { QUICK_RULES } from "@/games/flip-7-vengeance/rules";

/**
 * Shared "Aturan Singkat" sheet (docs/05 task 3.2), used by both the setup page and the phone controller's
 * utility bar. Flip 7's rules module only has the one quick list (unlike Nine Lives' accordion of sections), so
 * this stays a single scrollable list; closes on Escape, the ✕, or a tap outside.
 */
export function RulesSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="f7v-sheet-backdrop" onClick={onClose}>
    <section className="f7v-sheet" role="dialog" aria-modal="true" aria-label="Aturan singkat Flip 7: Vengeance" onClick={(event) => event.stopPropagation()}>
      <header className="f7v-sheet-head"><b>Aturan Singkat</b><button type="button" className="f7v-icon-button" aria-label="Tutup aturan" autoFocus onClick={onClose}>&times;</button></header>
      <ol className="f7v-rule-list">{QUICK_RULES.map((rule, index) => <li key={rule}><span className="f7v-rule-badge" aria-hidden="true">{index + 1}</span><span>{rule}</span></li>)}</ol>
    </section>
  </div>;
}
