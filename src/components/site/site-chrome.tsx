import Link from "next/link";
import type { ReactNode } from "react";

/**
 * The "P" icon of the platform or of one game (public/icons/<icon>/icon.svg), the same mark as that page's favicon.
 * `icon` is a registered game key or "partyquest". Decorative: the link names it.
 */
export function BrandMark({ icon = "partyquest" }: { icon?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- a 32px static SVG; next/image adds nothing here
  return <img className="brand-mark" src={`/icons/${icon}/icon.svg`} width={32} height={32} alt="" />;
}

export function SiteHeader({ icon, children }: { icon?: string; children?: ReactNode }) {
  return <header className="topbar">
    <Link className="brand" href="/" aria-label="PartyQuest beranda"><BrandMark icon={icon} />partyquest</Link>
    {children}
  </header>;
}

export function SiteFooter({ left, right }: { left: ReactNode; right: ReactNode }) {
  return <footer className="footer"><span>PARTYQUEST <span className="footer-star">✦</span> {left}</span><span>{right}</span></footer>;
}

export function ConnectionNote({ label }: { label: string }) {
  return <span className="topbar-note"><span className="live-dot" />{label}</span>;
}
