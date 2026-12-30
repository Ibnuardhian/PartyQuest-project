import "./status-screen.css";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/site/site-chrome";

/** Three cards with PartyQuest's folded corner. The middle one carries the game icon, or "?" when there is nothing to open. */
function StatusCards({ icon, missing }: { icon: string; missing?: boolean }) {
  return <div className={missing ? "st-cards is-missing" : "st-cards"} aria-hidden="true">
    <span className="st-card" />
    <span className="st-card" />
    <span className="st-card">{missing ? <b>?</b> : <BrandMark icon={icon} />}</span>
  </div>;
}

/**
 * Waiting for data. A game theme colours it with the --st-* tokens in its own CSS; without them it follows the site
 * theme. `full` fills the window, for screens that have no header of their own.
 */
export function LoadingScreen({ title, hint, icon = "partyquest", full }: { title: string; hint?: string; icon?: string; full?: boolean }) {
  return <div className={full ? "st is-full" : "st"} role="status">
    <StatusCards icon={icon} />
    <h2 className="st-title">{title}</h2>
    {hint && <p className="st-text">{hint}</p>}
  </div>;
}

/** Something that cannot be opened. `children` are the ways out: links styled with `st-button`, or a form. */
export function StatusScreen({ title, text, children, full }: { title: string; text: string; children?: ReactNode; full?: boolean }) {
  return <section className={full ? "st is-full" : "st"}>
    <StatusCards icon="partyquest" missing />
    <h1 className="st-title">{title}</h1>
    <p className="st-text" role="alert">{text}</p>
    {children && <div className="st-actions">{children}</div>}
  </section>;
}
