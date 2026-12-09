import "./dev-kit.css";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { AutoReturnContext } from "@/components/lobby/auto-return-notice";

/** Shared look for every game's dev bench: a sticky control bar on top and the game screens below. */

export function DevBar({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <details className="dev-bar" open>
    <summary>{title}</summary>
    <div className="dev-grid">{children}</div>
    {note && <p className="dev-note" role="status">{note}</p>}
  </details>;
}

export function DevField({ label, children }: { label: string; children: ReactNode }) {
  return <label>{label}{children}</label>;
}

export function DevCheck({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="dev-check"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /> {label}</label>;
}

export function DevButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} />;
}

export type DevLayout = "player" | "tv" | "both";

export function DevStage({ layout, player, tv }: { layout: DevLayout; player?: ReactNode; tv?: ReactNode }) {
  return <AutoReturnContext.Provider value={false}><div className={`dev-stage dev-${layout}`}>
    {layout !== "tv" && player && <div className="dev-phone dev-frame" aria-label="Layar pemain"><div className="dev-screen">{player}</div></div>}
    {layout !== "player" && tv && <div className="dev-tv dev-frame" aria-label="Layar TV"><div className="dev-screen">{tv}</div></div>}
  </div></AutoReturnContext.Provider>;
}

export function DevPage({ children }: { children: ReactNode }) {
  return <div className="dev-sandbox">{children}</div>;
}
