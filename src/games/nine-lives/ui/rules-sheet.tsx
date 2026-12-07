"use client";

import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/nine-lives/rules";
import { BoltIcon, BookIcon, BurstIcon, CardsIcon, TrophyIcon } from "@/games/nine-lives/ui/phone-parts";

/** Real card colors for the special-card chips (deck master data). */
const SPECIAL_COLORS: Record<string, string> = {
  "PUTAR BALIK": "#2563EB",
  "LEWATI": "#EA580C",
  "SET KE 0": "#6D28D9",
  "SET KE 9": "#581C87",
  "RAMPAS 9": "#D946EF",
};
const QUICK_ICONS = [<CardsIcon key="c" />, <BurstIcon key="b" />, <BoltIcon key="z" />, <TrophyIcon key="t" />];
const EMPHASIS = /(9 atau kurang|10 atau lebih|meledak|4 kartu poin|Pot|PUTAR BALIK|LEWATI|SET KE 0|SET KE 9|RAMPAS 9|Tumpukan Poin|menang)/g;

/** Bolds the key terms of a short rule so the sheet can be scanned. */
function emphasize(text: string): ReactNode[] {
  return text.split(EMPHASIS).map((part, index) => index % 2 === 1 ? <strong key={index}>{part}</strong> : part);
}

/** "NAMA: penjelasan" becomes a colored chip plus the sentence. */
function SpecialItem({ item }: { item: string }) {
  const at = item.indexOf(": ");
  const name = item.slice(0, at);
  const color = SPECIAL_COLORS[name];
  if (at < 0 || !color) return <>{item}</>;
  return <span className="nl-special"><b className="nl-chip" style={{ "--nl-card-bg": color } as CSSProperties}>{name}</b><span>{item.slice(at + 2)}</span></span>;
}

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
      <header className="nl-sheet-head"><b className="nl-sheet-title"><BookIcon /> Cara Bermain</b><button type="button" className="nl-icon-button" aria-label="Tutup aturan" autoFocus onClick={onClose}>✕</button></header>
      <div className="nl-sheet-body">
        <details className="nl-rule nl-rule-quick" open={openId === "kilat"}>
          <summary onClick={toggle("kilat")}>Aturan Kilat (30 Detik)</summary>
          <ul className="nl-quick-list">{QUICK_RULES.map((rule, index) => <li key={rule}><span className="nl-quick-badge" aria-hidden="true">{QUICK_ICONS[index]}</span><span>{emphasize(rule)}</span></li>)}</ul>
        </details>
        {RULE_SECTIONS.map((section) => <details key={section.id} className="nl-rule" open={openId === section.id}>
          <summary onClick={toggle(section.id)}>{section.title}</summary>
          {section.id === "kartu-khusus" ? <ul className="nl-special-list">{section.items.map((item) => <li key={item}><SpecialItem item={item} /></li>)}</ul>
            : section.ordered ? <ol>{section.items.map((item) => <li key={item}>{item}</li>)}</ol> : section.items.length > 1 ? <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul> : <p>{section.items[0]}</p>}
        </details>)}
      </div>
    </section>
  </div>;
}
