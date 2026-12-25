import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** A panel over the bottom of the screen. With `onClose` it can be dismissed; without, the player has to answer. */
export function Sheet({ title, onClose, closeLabel = "Tutup", deadline, children }: { title: string; onClose?: () => void; closeLabel?: string; deadline?: ReactNode; children: ReactNode }) {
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
  return <div className="ec-backdrop">
    <section ref={dialogRef} tabIndex={-1} className="ec-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      {deadline}
      <header className="ec-sheet-head">
        <h2 id={titleId}>{title}</h2>
        {onClose && <button type="button" className="ec-ghost" onClick={onClose}>{closeLabel}</button>}
      </header>
      {children}
    </section>
  </div>;
}

/** Shrinking bar for the server deadline; give it `key={deadline}` so a new deadline starts a new bar. */
export function Countdown({ milliseconds }: { milliseconds: number }) {
  const [duration] = useState(() => Math.max(0, milliseconds));
  return <span className="ec-countdown" aria-hidden="true"><i style={{ animationDuration: `${duration}ms` }} /></span>;
}
