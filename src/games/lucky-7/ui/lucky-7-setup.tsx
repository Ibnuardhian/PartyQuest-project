"use client";

import "./landing.css";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField, GameTabs } from "@/components/ui/game-ui";
import { SwapPanel } from "@/components/ui/swap-panel";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { LUCKY_7_TV_PATH } from "@/games/lucky-7/paths";
import { QUICK_RULES } from "@/games/lucky-7/rules";
import { CardBack, CardFace, cardDescription } from "@/games/lucky-7/ui/card-face";
import { ACTION_MOMENTS, FAN, LOOP, NAV_LINKS, SHOWCASE } from "@/games/lucky-7/ui/landing-content";
import { ensureBrowserGuest } from "@/lib/auth/browser-guest";
import { isPlayerName, PLAYER_NAME_ERROR, PLAYER_NAME_HINT, PLAYER_NAME_MAX } from "@/lib/player-name";
import { cleanRoomInput } from "@/lib/room-code";

/**
 * Lucky 7's landing and setup page: a retro arcade poster with its own fixed cream/navy identity (it does not follow
 * the site theme), and the create/join room panel as its second section.
 */
export default function Lucky7Setup() {
  const [menu, setMenu] = useState(false);
  return <div className="l7l">
    <header className="l7l-nav">
      <Link className="l7l-brand" href="/" title="Kembali ke katalog"><BrandMark />partyquest</Link>
      <button type="button" className="l7l-menu" aria-expanded={menu} aria-controls="l7l-links" onClick={() => setMenu(!menu)}>{menu ? "Tutup" : "Menu"}</button>
      <nav id="l7l-links" className={menu ? "l7l-links is-open" : "l7l-links"} aria-label="Bagian halaman">
        {NAV_LINKS.map((link) => <a key={link.href} href={link.href} onClick={() => setMenu(false)}>{link.label}</a>)}
        <Link href="/">Katalog</Link>
        <a className="l7l-button is-yellow" href="#main-online" onClick={() => setMenu(false)}>MAIN ONLINE</a>
      </nav>
    </header>

    <main>
      <section className="l7l-hero" aria-labelledby="l7l-title">
        <div className="l7l-hero-copy">
          <Logo />
          <h1 id="l7l-title">MAIN BERANI.<br /><em>JANGAN PERCAYA KARTU.</em></h1>
          <p>Uji keberuntunganmu, hindari angka kembar, dan balikkan keadaan ke lawan. Tidak ada yang benar-benar aman.</p>
          <div className="l7l-actions">
            <a className="l7l-button is-yellow" href="#how-to-play">CARA MAIN</a>
            <a className="l7l-button is-outline" href="#the-cards">LIHAT KARTUNYA</a>
          </div>
          <span className="l7l-sticker">GAME KARTU ADU NYALI</span>
        </div>
        <div className="l7l-fan">
          {FAN.map((card) => <span key={card.id}><CardFace card={card} size="hero" /></span>)}
          <span className="is-flipping" aria-hidden="true"><CardBack size="hero" /></span>
        </div>
      </section>

      <RoomSection />

      <section className="l7l-band" id="the-game" aria-labelledby="l7l-game-title">
        <h2 id="l7l-game-title">SATU KARTU LAGI. SATU RISIKO LAGI.</h2>
        <p className="l7l-lead">Tarik kartu, jangan sampai angkanya kembar, lalu putuskan kapan STAY. Skor tertinggi di meja yang menang.</p>
        <ol className="l7l-loop">
          {LOOP.map((step) => <li key={step.name} className={`is-${step.tone}`}>
            <span className="l7l-loop-cards">{step.cards.map((card) => <CardFace key={card.id} card={card} size="tv-small" />)}</span>
            <h3>{step.name}</h3>
            <p>{step.text}</p>
          </li>)}
        </ol>
      </section>

      <section className="l7l-band is-navy" aria-labelledby="l7l-action-title">
        <h2 id="l7l-action-title">MERASA AMAN? <em>PIKIR LAGI.</em></h2>
        <p className="l7l-lead">Kartu aksi dan modifier bisa mengubah barisan serta skor pemain lain, termasuk yang sudah STAY.</p>
        <ul className="l7l-moments">
          {ACTION_MOMENTS.map((moment) => <li key={moment.title}>
            <CardFace card={moment.card} size="tv" />
            <div><h3>{moment.title}</h3><p>{moment.text}</p></div>
          </li>)}
        </ul>
      </section>

      <section className="l7l-band" id="the-cards" aria-labelledby="l7l-cards-title">
        <h2 id="l7l-cards-title">KARTUNYA</h2>
        <p className="l7l-lead">Arahkan kursor atau ketuk kartu untuk membaca efeknya. Ini contoh, bukan seluruh 108 kartu.</p>
        <ul className="l7l-gallery">{SHOWCASE.map((item) => <li key={item.card.id}><FlipCard {...item} /></li>)}</ul>
      </section>

      <section className="l7l-band is-teal" id="how-to-play" aria-labelledby="l7l-how-title">
        {/* The anchor the lobby's "Cara Main" link uses in every game. */}
        <span id="cara-main" style={{ position: "absolute" }} />
        <h2 id="l7l-how-title">CARA MAIN</h2>
        <ol className="l7l-rules">{QUICK_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        <p className="l7l-note">Ini ringkasan aturan versi online. Beberapa detailnya bisa berbeda dari buku aturan cetak.</p>
      </section>

      <section className="l7l-band is-yellow l7l-final" aria-labelledby="l7l-night-title">
        <span className="l7l-final-cards">{FAN.map((card) => <CardFace key={card.id} card={card} size="tv-small" />)}</span>
        <h2 id="l7l-night-title">MALAM MAIN BERIKUTNYA BUTUH SEDIKIT KEKACAUAN.</h2>
        <div className="l7l-actions">
          <a className="l7l-button is-navy" href="#main-online">MAIN ONLINE</a>
          <a className="l7l-button is-outline" href="#how-to-play">PELAJARI ATURANNYA</a>
        </div>
      </section>
    </main>

    <footer className="l7l-footer">
      <b>LUCKY 7</b>
      <nav aria-label="Tautan kaki halaman">{NAV_LINKS.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}<Link href="/">Katalog PartyQuest</Link></nav>
    </footer>
  </div>;
}

/** The production lockup (docs/logo-lucky7): path-only SVG, so it needs no font. */
function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here
  return <img className="l7l-logo" src="/icons/lucky-7/logo.svg" width={822} height={200} alt="Lucky 7" />;
}

function FlipCard({ card, name }: (typeof SHOWCASE)[number]) {
  const [flipped, setFlipped] = useState(false);
  return <button type="button" className={flipped ? "l7l-flip is-flipped" : "l7l-flip"} aria-pressed={flipped} onClick={() => setFlipped(!flipped)}>
    <span className="l7l-flip-inner">
      <span className="l7l-flip-front" aria-hidden={flipped}><CardFace card={card} size="hero" tip={false} /></span>
      <span className="l7l-flip-back" aria-hidden={!flipped}><b>{name}</b>{cardDescription(card)}</span>
    </span>
  </button>;
}

/** Create or join a room. Target score and Brutal Mode are set by the host in the lobby. */
function RoomSection() {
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
    if (!isPlayerName(name)) { setMessage(name.trim() ? PLAYER_NAME_ERROR : "Isi nama panggilanmu dulu ya!"); document.getElementById("l7-name")?.focus(); return; }
    if (mode === "join" && code.length !== 6) { setMessage("Kode room terdiri dari 6 karakter."); document.getElementById("l7-code")?.focus(); return; }
    setWorking(true);
    setMessage("");
    try {
      await ensureBrowserGuest();
      const response = await fetch(mode === "create" ? "/api/rooms" : "/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "create" ? { gameKey: "lucky-7", displayName: name } : { displayName: name, code }),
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

  const pick = (next: "create" | "join") => { setTab(next); setMessage(""); };

  return <section className="l7l-band is-navy l7l-play" id="main-online" aria-labelledby="l7l-play-title">
    <div>
      <h2 id="l7l-play-title">MAIN ONLINE <em>SEKARANG</em></h2>
      <p className="l7l-lead">Satu HP per pemain. Host membuat room, teman bergabung dengan kode 6 karakter, dan layar TV bisa dipakai sebagai papan bersama.</p>
      <ul className="l7l-facts"><li>2–12 pemain</li><li>15–25 menit</li><li>108 kartu</li></ul>
    </div>
    <GameCard aria-labelledby="l7-setup-title" className="l7l-room">
      <GameCardSection>
        <GameCardHeading kicker="ONLINE ROOM" title="Main bareng teman" id="l7-setup-title" />
        <GameField label={`Nama panggilan · ${PLAYER_NAME_HINT}`} htmlFor="l7-name">
          <FilledInput id="l7-name" maxLength={PLAYER_NAME_MAX} value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} placeholder="Masukkan nama panggilan…" />
        </GameField>
        <GameTabs id="l7" label="Buat atau gabung room" tabs={[{ key: "create", label: "Buat Room" }, { key: "join", label: "Gabung Room" }]} value={tab} onChange={pick} />
        <SwapPanel swapKey={tab} id="l7-panel" role="tabpanel" aria-labelledby={`l7-${tab}`}>
          {tab === "create"
            ? <form className="gx-stack" onSubmit={(event) => void submit(event, "create")}>
              <GameButton variant="primary" wide disabled={!ready || working}>Buat room baru</GameButton>
              <p className="gx-hint">Host mengatur target skor dan Brutal Mode di lobi.</p>
            </form>
            : <form className="gx-stack" onSubmit={(event) => void submit(event, "join")}>
              <GameField label="Kode room" htmlFor="l7-code">
                <FilledInput id="l7-code" code maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => { setCode(cleanRoomInput(event.target.value)); setMessage(""); }} placeholder="ABC123" />
              </GameField>
              <GameButton variant="primary" wide disabled={!ready || working}>Gabung ke Room</GameButton>
            </form>}
        </SwapPanel>
        {!ready && !message && <p className="gx-hint">Menghubungkan sesi tamu…</p>}
        {message && <p className="l7l-error" role="alert">{message}</p>}
      </GameCardSection>
      <TvDeviceSection href={LUCKY_7_TV_PATH} description="Buka halaman ini di laptop atau smart TV untuk menampilkan papan semua pemain di layar besar. Kodenya diberikan HP host dari lobi." />
    </GameCard>
  </section>;
}
