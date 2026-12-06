"use client";

import { useEffect } from "react";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/nine-lives/rules";

/** "Cara Bermain" (docs/03, task 4.6): the 30-second rules on top, the full rules below. Closes on Escape or a tap outside. */
export function RulesSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="nl-sheet-backdrop" onClick={onClose}>
    <section className="nl-sheet nl-rules" role="dialog" aria-modal="true" aria-label="Cara bermain Nine Lives" onClick={(event) => event.stopPropagation()}>
      <header className="nl-sheet-head"><b>Cara Bermain</b><button type="button" className="nl-icon-button" aria-label="Tutup aturan" autoFocus onClick={onClose}>✕</button></header>
      <div className="nl-sheet-body">
        <h3>Aturan kilat (30 detik)</h3>
        <ol className="nl-quick">{QUICK_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        {RULE_SECTIONS.map((section) => <div key={section.id} className="nl-rule">
          <h3>{section.title}</h3>
          {section.ordered ? <ol>{section.items.map((item) => <li key={item}>{item}</li>)}</ol> : section.items.length > 1 ? <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul> : <p>{section.items[0]}</p>}
        </div>)}
      </div>
    </section>
  </div>;
}
