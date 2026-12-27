import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** A panel over the bottom of the screen. With `onClose` it can be dismissed; without, the player has to answer. */
/** `announce`: news rather than a question (out, or the winner), so its words are centred. */
export function Sheet({ title, aside, onClose, deadline, center, announce, children }: { aside?: ReactNode; announce?: boolean; center?: boolean; title: ReactNode; onClose?: () => void; deadline?: ReactNode; children: ReactNode }) {
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  // Focus moves into the sheet and back again, so a keyboard does not stay behind it.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    return () => before?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
      if (event.key !== "Tab") return;
      // Focus on a control beside the sheet (the /dev bench) is left alone.
      const focused = document.activeElement;
      if (focused && focused !== document.body && !dialogRef.current?.contains(focused)) return;
      // Tab stays inside the sheet, also from the sheet itself or after the focused button became disabled.
      const items = [...(dialogRef.current?.querySelectorAll<HTMLElement>("button:enabled, input:enabled") ?? [])];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const edge = event.shiftKey ? at <= 0 : at < 0 || at === items.length - 1;
      if (!edge) return;
      event.preventDefault();
      items.at(event.shiftKey ? -1 : 0)?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className={center ? "ec-backdrop is-center" : "ec-backdrop"}>
    <section ref={dialogRef} tabIndex={-1} className={announce ? "ec-sheet is-announce" : "ec-sheet"} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      {deadline}
      <header className="ec-sheet-head">
        <h2 id={titleId}>{title}</h2>
        {aside}
        {onClose && <button type="button" className="ec-ghost ec-close" aria-label="Tutup" onClick={onClose}><CloseIcon /></button>}
      </header>
      {children}
    </section>
  </div>;
}

/**
 * The Nope question, floating over the table so nothing under it moves. Not modal: a Nope can also be played from the
 * hand, and a cursed player picks a face-down card there, so the hand stays above the backdrop and in the Tab order.
 */
export function NopeDialog({ text, seconds, state, deadline, children }: { text: ReactNode; seconds: number; state: string; deadline: ReactNode; children: ReactNode }) {
  const textId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  // Not modal, so it never takes focus from the hand, face-down cards, or an open menu, and gives it back only when
  // nothing else has it by then.
  useEffect(() => {
    const dialog = dialogRef.current!;
    const before = document.activeElement as HTMLElement | null;
    if (!before?.closest(".ec-hand, .ec-curse, .nm") && !document.querySelector('.nm-button[aria-expanded="true"]')) dialog.focus({ preventScroll: true });
    return () => {
      const now = document.activeElement;
      if (!now || now === document.body || dialog.contains(now)) before?.focus({ preventScroll: true });
    };
  }, []);
  return <div className="ec-nope-layer">
    <section ref={dialogRef} tabIndex={-1} className={`ec-nope ${state}`} role="dialog" aria-labelledby={textId}>
      {deadline}
      <div className="ec-nope-head">
        <p id={textId}>{text}</p>
        <span className="ec-seconds">{seconds} dtk</span>
      </div>
      {children}
    </section>
  </div>;
}

/** Ignores taps for a moment: for a button that appears unasked, right where a finger may be. */
export function Armed({ children }: { children: ReactNode }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setArmed(true), 500);
    return () => window.clearTimeout(timer);
  }, []);
  return <div style={{ pointerEvents: armed ? "auto" : "none" }}>{children}</div>;
}

export function CloseIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
}

/** Shrinking bar for the server deadline; give it `key={deadline}` so a new deadline starts a new bar. */
export function Countdown({ milliseconds }: { milliseconds: number }) {
  const [duration] = useState(() => Math.max(0, milliseconds));
  return <span className="ec-countdown" aria-hidden="true"><i style={{ animationDuration: `${duration}ms` }} /></span>;
}
