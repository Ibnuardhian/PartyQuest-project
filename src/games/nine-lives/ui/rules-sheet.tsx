"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/nine-lives/rules";

/**
 * "Cara Bermain" (docs/03, task 4.6): an accordion, so opening one section closes the one that was open. The
 * 30-second rules start open.
 * Closes on Escape, the ✕, or a tap outside.
 */
export function RulesSheet({ onClose }: { onClose: () => void }) {
  const [openId, setOpenId] = useState<string | null>("kilat");
  // Controlled <details>: the summary click toggles our state instead of the browser's own open flag.
  const toggle = (id: string) => (event: MouseEvent) => { event.preventDefault(); setOpenId((current) => current === id ? null : id); };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="nl-sheet-backdrop" onClick={onClose}>
    <section className="nl-sheet nl-rules" role="dialog" aria-modal="true" aria-label="Cara bermain Nine Lives" onClick={(event) => event.stopPropagation()}>
      <header className="nl-sheet-head"><b>📖 Cara Bermain</b><button type="button" className="nl-icon-button" aria-label="Tutup aturan" autoFocus onClick={onClose}>✕</button></header>
      <div className="nl-sheet-body">
        <details className="nl-rule" open={openId === "kilat"}>
          <summary onClick={toggle("kilat")}>Aturan kilat (30 detik)</summary>
          <ol>{QUICK_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        </details>
        {RULE_SECTIONS.map((section) => <details key={section.id} className="nl-rule" open={openId === section.id}>
          <summary onClick={toggle(section.id)}>{section.title}</summary>
          {section.ordered ? <ol>{section.items.map((item) => <li key={item}>{item}</li>)}</ol> : section.items.length > 1 ? <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul> : <p>{section.items[0]}</p>}
        </details>)}
      </div>
    </section>
  </div>;
}
