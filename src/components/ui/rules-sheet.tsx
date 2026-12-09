"use client";

import "./rules-sheet.css";
import { useEffect, useState, type MouseEvent } from "react";

/** One "Cara Bermain" section. The text belongs to the game (its `rules.ts`); this kit only lays it out. */
export interface RuleSection {
  id: string;
  title: string;
  /** Paragraphs or points in order. "NAME: text" items can be shown as a name column with `labeled`. */
  items: readonly string[];
  ordered?: boolean;
  /** Splits each item at its first ": " into a bold name and its explanation, aligned in two columns. */
  labeled?: boolean;
}

const QUICK_ID = "kilat";

/** "NAME: text" as two grid cells, so every explanation starts at the same edge. */
function LabeledItem({ item }: { item: string }) {
  const at = item.indexOf(": ");
  if (at < 0) return <span className="rs-labeled-text">{item}</span>;
  return <><b className="rs-label">{item.slice(0, at)}</b> <span>{item.slice(at + 2)}</span></>;
}

function SectionBody({ section }: { section: RuleSection }) {
  if (section.labeled) return <ul className="rs-labeled">{section.items.map((item) => <li key={item}><LabeledItem item={item} /></li>)}</ul>;
  if (section.ordered) return <ol>{section.items.map((item) => <li key={item}>{item}</li>)}</ol>;
  if (section.items.length > 1) return <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>;
  return <p>{section.items[0]}</p>;
}

/**
 * The platform's "Cara Bermain" sheet for a game's setup page: the short rules open first, then an accordion of
 * sections (opening one closes the other). Closes on Escape, the close button, or a tap outside. Colours follow the
 * game's `--game-accent`.
 */
export function RulesSheet({ gameName, quick, sections, onClose }: { gameName: string; quick: readonly string[]; sections: readonly RuleSection[]; onClose: () => void }) {
  const [openId, setOpenId] = useState<string | null>(QUICK_ID);
  // Controlled <details>: the summary click toggles our state instead of the browser's own open flag.
  const toggle = (id: string) => (event: MouseEvent) => { event.preventDefault(); setOpenId((current) => current === id ? null : id); };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="rs-backdrop" onClick={onClose}>
    <section className="rs-sheet" role="dialog" aria-modal="true" aria-label={`Cara bermain ${gameName}`} onClick={(event) => event.stopPropagation()}>
      <header className="rs-head">
        <b className="rs-title">Cara Bermain {gameName}</b>
        <button type="button" className="rs-close" aria-label="Tutup aturan" autoFocus onClick={onClose}>✕</button>
      </header>
      <div className="rs-body">
        <details className="rs-rule rs-quick" open={openId === QUICK_ID}>
          <summary onClick={toggle(QUICK_ID)}>Aturan Kilat (30 Detik)</summary>
          <ol className="rs-quick-list">{quick.map((rule, index) => <li key={rule}><span className="rs-step" aria-hidden="true">{index + 1}</span><span>{rule}</span></li>)}</ol>
        </details>
        {sections.map((section) => <details key={section.id} className="rs-rule" open={openId === section.id}>
          <summary onClick={toggle(section.id)}>{section.title}</summary>
          <SectionBody section={section} />
        </details>)}
      </div>
    </section>
  </div>;
}
