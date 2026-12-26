"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import "./nav-menu.css";

/**
 * The hamburger of a game's header: its actions (plain buttons and links) behind one labelled button. A game colours it
 * with the `--nm-*` tokens. Choosing an item closes it, and so do Escape and a tap outside.
 */
export function NavMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return <div ref={rootRef} className="nm">
    <button ref={buttonRef} type="button" className="nm-button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} /></svg>
      <span>Menu</span>
    </button>
    {open && <div id={panelId} className="nm-panel" onClick={() => {
      // Focus returns to the menu button first, so a sheet opened by the item hands focus back to it.
      buttonRef.current?.focus();
      setOpen(false);
    }}>{children}</div>}
  </div>;
}
