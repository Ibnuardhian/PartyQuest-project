"use client";

import "./landing.css";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField, GameTabs } from "@/components/ui/game-ui";
import { SwapPanel } from "@/components/ui/swap-panel";
import { ensureBrowserGuest } from "@/lib/auth/browser-guest";
import { isPlayerName, PLAYER_NAME_ERROR, PLAYER_NAME_HINT, PLAYER_NAME_MAX } from "@/lib/player-name";
import { cleanRoomInput } from "@/lib/room-code";

/**
 * The shared skeleton of a game's landing and setup page: section order and interaction only. It holds no game rules
 * or copy about a game; colours and fonts come from the game's `--lp-*` tokens.
 */

export interface LandingLink { href: string; label: string }

/** Nav, `<main>`, and footer. The play button stays outside the phone menu, so the room form is always one tap away. */
export function LandingPage({ className, name, links, playLabel = "MAIN ONLINE", children }: { className: string; name: string; links: readonly LandingLink[]; playLabel?: string; children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const close = () => setMenu(false);
  return <div className={`lp ${className}`}>
    <header className="lp-nav">
      {/* The platform mark, not the game's: the hero right below already shows the game's lockup, and this link leaves for the catalog. */}
      <Link className="lp-brand" href="/" title="Kembali ke katalog"><BrandMark /><span className="lp-brand-name">partyquest</span></Link>
      <button type="button" className="lp-menu" aria-expanded={menu} aria-controls="lp-links" onClick={() => setMenu(!menu)}>{menu ? "Tutup" : "Menu"}</button>
      <nav id="lp-links" className={menu ? "lp-links is-open" : "lp-links"} aria-label="Bagian halaman">
        {links.map((link) => <a key={link.href} href={link.href} onClick={close}>{link.label}</a>)}
        <Link href="/">Katalog</Link>
      </nav>
      <a className="lp-button is-primary lp-play-link" href="#main-online" onClick={close}>{playLabel}</a>
    </header>
    <main>{children}</main>
    <footer className="lp-footer">
      <b>PARTYQUEST <span aria-hidden="true">✦</span> {name}</b>
      <nav aria-label="Tautan kaki halaman">{links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}<Link href="/">Katalog PartyQuest</Link></nav>
    </footer>
  </div>;
}

export function LandingHero({ logo, title, lead, primary, secondary, sticker, visual }: { logo?: ReactNode; title: ReactNode; lead: string; primary: LandingLink; secondary: LandingLink; sticker: string; visual: ReactNode }) {
  return <section className="lp-hero" aria-labelledby="lp-title">
    <div className="lp-hero-copy">
      {logo}
      <h1 className="lp-h1" id="lp-title">{title}</h1>
      <p className="lp-lead">{lead}</p>
      <div className="lp-actions">
        <a className="lp-button is-primary" href={primary.href}>{primary.label}</a>
        <a className="lp-button is-outline" href={secondary.href}>{secondary.label}</a>
      </div>
      <span className="lp-sticker">{sticker}</span>
    </div>
    <div className="lp-visual">{visual}</div>
  </section>;
}

export function LandingBand({ id, tone, title, lead, children }: { id: string; tone?: "alt" | "dark"; title: ReactNode; lead?: string; children: ReactNode }) {
  return <section className={tone ? `lp-band is-${tone}` : "lp-band"} id={id} aria-labelledby={`${id}-title`}>
    <h2 className="lp-h2" id={`${id}-title`}>{title}</h2>
    {lead && <p className="lp-lead">{lead}</p>}
    {children}
  </section>;
}

/** The core loop of a game, in order. */
export function LandingSteps({ steps }: { steps: ReadonlyArray<{ title: string; text: string; visual: ReactNode }> }) {
  return <ol className="lp-steps">
    {steps.map((step) => <li key={step.title}>
      <div className="lp-step-visual" aria-hidden="true">{step.visual}</div>
      <h3 className="lp-h3">{step.title}</h3>
      <p>{step.text}</p>
    </li>)}
  </ol>;
}

/** The game's quick rules as a numbered list, with the button to its full rules sheet. */
export function LandingRules({ rules, onReadAll }: { rules: readonly string[]; onReadAll: () => void }) {
  return <>
    <ol className="lp-rules">{rules.map((rule) => <li key={rule}>{rule}</li>)}</ol>
    <button type="button" className="lp-button is-outline lp-start" onClick={onReadAll}>Baca aturan lengkap</button>
  </>;
}

/** Closing call: back to the room form, or open the rules. */
export function LandingFinal({ title, lead, playLabel = "MAIN ONLINE", onReadAll }: { title: string; lead: string; playLabel?: string; onReadAll: () => void }) {
  return <section className="lp-band lp-final" aria-labelledby="lp-final-title">
    <h2 className="lp-h2" id="lp-final-title">{title}</h2>
    <p className="lp-lead">{lead}</p>
    <div className="lp-actions">
      <a className="lp-button is-primary" href="#main-online">{playLabel}</a>
      <button type="button" className="lp-button is-outline" onClick={onReadAll}>Baca aturan lengkap</button>
    </div>
  </section>;
}

interface RoomFormProps {
  gameKey: string;
  /** Prefix of the field and tab ids. */
  idPrefix: string;
  kicker: string;
  nameLabel: string;
  namePlaceholder: string;
  /** What the host still sets up in the lobby. */
  createHint: string;
  errorClass: string;
  /** Sent with the create request, for a game whose server has no default room settings. */
  createSettings?: Record<string, unknown>;
}

/** The second section of the page: facts on one side, the create/join room card on the other. `children` are extra card sections (TV, other modes). */
export function LandingPlay({ lead, facts, children, ...form }: RoomFormProps & { lead: string; facts: readonly string[]; children?: ReactNode }) {
  return <LandingPlayBand title="Main online sekarang" lead={lead} facts={facts} aria-labelledby={`${form.idPrefix}-setup-title`}>
    <RoomForm {...form} />
    {children}
  </LandingPlayBand>;
}

/**
 * The layout of that section, for a game that composes the card itself. `children` fill the card. `aside` sits under
 * the facts (after the card on a phone). `fit` compacts the section so the whole card fits one desktop screen.
 */
export function LandingPlayBand({ title, lead, facts, children, aside, fit, ...card }: { title: string; lead: string; facts: readonly string[]; children: ReactNode; aside?: ReactNode; fit?: boolean; "aria-label"?: string; "aria-labelledby"?: string }) {
  return <section className={`lp-band lp-play${fit ? " is-fit" : ""}${aside ? " has-aside" : ""}`} id="main-online" aria-labelledby="main-online-title">
    <div className="lp-play-copy">
      <h2 className="lp-h2" id="main-online-title">{title}</h2>
      <p className="lp-lead">{lead}</p>
      <ul className="lp-facts">{facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
    </div>
    <GameCard {...card} className="lp-room">{children}</GameCard>
    {aside && <div className="lp-play-aside">{aside}</div>}
  </section>;
}

/** Create or join an Online Room as a guest. */
export function RoomForm({ gameKey, idPrefix, kicker, nameLabel, namePlaceholder, createHint, errorClass, createSettings }: RoomFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<"create" | "join">("create");

  useEffect(() => {
    let cancelled = false;
    void ensureBrowserGuest().then(() => { if (!cancelled) setReady(true); }).catch((cause: unknown) => { if (!cancelled) setMessage(cause instanceof Error ? cause.message : "Sesi tamu belum siap."); });
    return () => { cancelled = true; };
  }, []);

  async function submit(event: FormEvent, mode: "create" | "join") {
    event.preventDefault();
    if (!isPlayerName(name)) { setMessage(name.trim() ? PLAYER_NAME_ERROR : `Isi ${nameLabel.toLowerCase()}mu dulu ya!`); document.getElementById(`${idPrefix}-name`)?.focus(); return; }
    if (mode === "join" && code.length !== 6) { setMessage("Kode room terdiri dari 6 karakter."); document.getElementById(`${idPrefix}-code`)?.focus(); return; }
    setWorking(true);
    setMessage("");
    try {
      await ensureBrowserGuest();
      const response = await fetch(mode === "create" ? "/api/rooms" : "/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "create" ? { gameKey, displayName: name, settings: createSettings } : { displayName: name, code }),
      });
      const payload = await response.json() as { data?: { code?: string }; error?: { message?: string } };
      if (!response.ok || !payload.data?.code) throw new Error(payload.error?.message ?? "Room belum dapat diproses.");
      router.push(`/room/${payload.data.code}`);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Room belum dapat diproses.");
    } finally {
      setWorking(false);
    }
  }

  return <GameCardSection>
    <GameCardHeading kicker={kicker} title="Main bareng teman" id={`${idPrefix}-setup-title`} />
    <GameField label={`${nameLabel} · ${PLAYER_NAME_HINT}`} htmlFor={`${idPrefix}-name`}>
      <FilledInput id={`${idPrefix}-name`} maxLength={PLAYER_NAME_MAX} value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} placeholder={namePlaceholder} />
    </GameField>
    <GameTabs id={idPrefix} label="Buat atau gabung room" tabs={[{ key: "create", label: "Buat Room" }, { key: "join", label: "Gabung Room" }]} value={tab} onChange={(next) => { setTab(next); setMessage(""); }} />
    <SwapPanel swapKey={tab} id={`${idPrefix}-panel`} role="tabpanel" aria-labelledby={`${idPrefix}-${tab}`}>
      {tab === "create"
        ? <form className="gx-stack" onSubmit={(event) => void submit(event, "create")}>
          <GameButton variant="primary" wide disabled={!ready || working}>Buat room baru</GameButton>
          <p className="gx-hint">{createHint}</p>
        </form>
        : <form className="gx-stack" onSubmit={(event) => void submit(event, "join")}>
          <GameField label="Kode room" htmlFor={`${idPrefix}-code`}>
            <FilledInput id={`${idPrefix}-code`} code maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => { setCode(cleanRoomInput(event.target.value)); setMessage(""); }} placeholder="ABC123" />
          </GameField>
          <GameButton variant="primary" wide disabled={!ready || working}>Gabung ke Room</GameButton>
        </form>}
    </SwapPanel>
    {!ready && !message && <p className="gx-hint">Menghubungkan sesi tamu…</p>}
    {message && <p className={errorClass} role="alert">{message}</p>}
  </GameCardSection>;
}
