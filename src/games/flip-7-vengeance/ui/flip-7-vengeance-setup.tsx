"use client";

import "./landing.css";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField, GameTabs } from "@/components/ui/game-ui";
import { SwapPanel } from "@/components/ui/swap-panel";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { FLIP_7_VENGEANCE_TV_PATH } from "@/games/flip-7-vengeance/paths";
import { QUICK_RULES } from "@/games/flip-7-vengeance/rules";
import { CardBack, CardFace, cardDescription } from "@/games/flip-7-vengeance/ui/card-face";
import { ACTION_MOMENTS, FAN, LOOP, NAV_LINKS, SHOWCASE } from "@/games/flip-7-vengeance/ui/landing-content";
import { ensureBrowserGuest } from "@/lib/auth/browser-guest";
import { isPlayerName, PLAYER_NAME_ERROR, PLAYER_NAME_HINT, PLAYER_NAME_MAX } from "@/lib/player-name";
import { cleanRoomInput } from "@/lib/room-code";

/**
 * Flip 7's landing and setup page: a retro arcade poster with its own fixed cream/navy identity (it does not follow
 * the site theme), and the create/join room panel as its second section.
 */
export default function Flip7VengeanceSetup() {
  const [menu, setMenu] = useState(false);
  return <div className="f7l">
    <header className="f7l-nav">
      <Link className="f7l-brand" href="/" title="Kembali ke katalog"><BrandMark />partyquest</Link>
      <button type="button" className="f7l-menu" aria-expanded={menu} aria-controls="f7l-links" onClick={() => setMenu(!menu)}>{menu ? "Tutup" : "Menu"}</button>
      <nav id="f7l-links" className={menu ? "f7l-links is-open" : "f7l-links"} aria-label="Bagian halaman">
        {NAV_LINKS.map((link) => <a key={link.href} href={link.href} onClick={() => setMenu(false)}>{link.label}</a>)}
        <Link href="/">Katalog</Link>
        <a className="f7l-button is-yellow" href="#main-online" onClick={() => setMenu(false)}>MAIN ONLINE</a>
      </nav>
    </header>

    <main>
      <section className="f7l-hero" aria-labelledby="f7l-title">
        <div className="f7l-hero-copy">
          <Logo />
          <h1 id="f7l-title">MAIN BERANI.<br /><em>JANGAN PERCAYA KARTU.</em></h1>
          <p>Uji keberuntunganmu, hindari angka kembar, dan balikkan keadaan ke lawan. Tidak ada yang benar-benar aman.</p>
          <div className="f7l-actions">
            <a className="f7l-button is-yellow" href="#how-to-play">CARA MAIN</a>
            <a className="f7l-button is-outline" href="#the-cards">LIHAT KARTUNYA</a>
          </div>
          <span className="f7l-sticker">GAME KARTU ADU NYALI</span>
        </div>
        <div className="f7l-fan">
          {FAN.map((card) => <span key={card.id}><CardFace card={card} size="hero" /></span>)}
          <span className="is-flipping" aria-hidden="true"><CardBack size="hero" /></span>
        </div>
      </section>

      <RoomSection />

      <section className="f7l-band" id="the-game" aria-labelledby="f7l-game-title">
        <h2 id="f7l-game-title">SATU KARTU LAGI. SATU RISIKO LAGI.</h2>
        <p className="f7l-lead">Tarik kartu, jangan sampai angkanya kembar, lalu putuskan kapan STAY. Skor tertinggi di meja yang menang.</p>
        <ol className="f7l-loop">
          {LOOP.map((step) => <li key={step.name} className={`is-${step.tone}`}>
            <span className="f7l-loop-cards">{step.cards.map((card) => <CardFace key={card.id} card={card} size="tv-small" />)}</span>
            <h3>{step.name}</h3>
            <p>{step.text}</p>
          </li>)}
        </ol>
      </section>

      <section className="f7l-band is-navy" aria-labelledby="f7l-action-title">
        <h2 id="f7l-action-title">MERASA AMAN? <em>PIKIR LAGI.</em></h2>
        <p className="f7l-lead">Kartu aksi dan modifier bisa mengubah barisan serta skor pemain lain, termasuk yang sudah STAY.</p>
        <ul className="f7l-moments">
          {ACTION_MOMENTS.map((moment) => <li key={moment.title}>
            <CardFace card={moment.card} size="tv" />
            <div><h3>{moment.title}</h3><p>{moment.text}</p></div>
          </li>)}
        </ul>
      </section>

      <section className="f7l-band" id="the-cards" aria-labelledby="f7l-cards-title">
        <h2 id="f7l-cards-title">KARTUNYA</h2>
        <p className="f7l-lead">Arahkan kursor atau ketuk kartu untuk membaca efeknya. Ini contoh, bukan seluruh 108 kartu.</p>
        <ul className="f7l-gallery">{SHOWCASE.map((item) => <li key={item.card.id}><FlipCard {...item} /></li>)}</ul>
      </section>

      <section className="f7l-band is-teal" id="how-to-play" aria-labelledby="f7l-how-title">
        {/* The anchor the lobby's "Cara Main" link uses in every game. */}
        <span id="cara-main" style={{ position: "absolute" }} />
        <h2 id="f7l-how-title">CARA MAIN</h2>
        <ol className="f7l-rules">{QUICK_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        <p className="f7l-note">Ini ringkasan aturan versi online. Beberapa detailnya bisa berbeda dari buku aturan cetak.</p>
      </section>

      <section className="f7l-band is-yellow f7l-final" aria-labelledby="f7l-night-title">
        <span className="f7l-final-cards">{FAN.map((card) => <CardFace key={card.id} card={card} size="tv-small" />)}</span>
        <h2 id="f7l-night-title">MALAM MAIN BERIKUTNYA BUTUH SEDIKIT KEKACAUAN.</h2>
        <div className="f7l-actions">
          <a className="f7l-button is-navy" href="#main-online">MAIN ONLINE</a>
          <a className="f7l-button is-outline" href="#how-to-play">PELAJARI ATURANNYA</a>
        </div>
        <p className="f7l-placeholder"><b>BELI GAMENYA</b> Link toko belum tersedia.</p>
      </section>
    </main>

    <footer className="f7l-footer">
      <b>FLIP 7: WITH A VENGEANCE</b>
      <nav aria-label="Tautan kaki halaman">{NAV_LINKS.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}<Link href="/">Katalog PartyQuest</Link></nav>
    </footer>
  </div>;
}

/** The production lockup (docs/logo-flip7): path-only SVG, so it needs no font. */
function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here
  return <img className="f7l-logo" src="/icons/flip-7-vengeance/logo.svg" width={467} height={200} alt="Flip 7: With a Vengeance" />;
}

function FlipCard({ card, name }: (typeof SHOWCASE)[number]) {
  const [flipped, setFlipped] = useState(false);
  return <button type="button" className={flipped ? "f7l-flip is-flipped" : "f7l-flip"} aria-pressed={flipped} onClick={() => setFlipped(!flipped)}>
    <span className="f7l-flip-inner">
      <span className="f7l-flip-front" aria-hidden={flipped}><CardFace card={card} size="hero" tip={false} /></span>
      <span className="f7l-flip-back" aria-hidden={!flipped}><b>{name}</b>{cardDescription(card)}</span>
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
    if (!isPlayerName(name)) { setMessage(name.trim() ? PLAYER_NAME_ERROR : "Isi nama panggilanmu dulu ya!"); document.getElementById("f7v-name")?.focus(); return; }
    if (mode === "join" && code.length !== 6) { setMessage("Kode room terdiri dari 6 karakter."); document.getElementById("f7v-code")?.focus(); return; }
    setWorking(true);
    setMessage("");
    try {
      await ensureBrowserGuest();
      const response = await fetch(mode === "create" ? "/api/rooms" : "/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "create" ? { gameKey: "flip-7-vengeance", displayName: name } : { displayName: name, code }),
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

  return <section className="f7l-band is-navy f7l-play" id="main-online" aria-labelledby="f7l-play-title">
    <div>
      <h2 id="f7l-play-title">MAIN ONLINE <em>SEKARANG</em></h2>
      <p className="f7l-lead">Satu HP per pemain. Host membuat room, teman bergabung dengan kode 6 karakter, dan layar TV bisa dipakai sebagai papan bersama.</p>
      <ul className="f7l-facts"><li>2–12 pemain</li><li>15–25 menit</li><li>108 kartu</li></ul>
    </div>
    <GameCard aria-labelledby="f7v-setup-title" className="f7l-room">
      <GameCardSection>
        <GameCardHeading kicker="ONLINE ROOM" title="Main bareng teman" id="f7v-setup-title" />
        <GameField label={`Nama panggilan · ${PLAYER_NAME_HINT}`} htmlFor="f7v-name">
          <FilledInput id="f7v-name" maxLength={PLAYER_NAME_MAX} value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} placeholder="Masukkan nama panggilan…" />
        </GameField>
        <GameTabs id="f7v" label="Buat atau gabung room" tabs={[{ key: "create", label: "Buat Room" }, { key: "join", label: "Gabung Room" }]} value={tab} onChange={pick} />
        <SwapPanel swapKey={tab} id="f7v-panel" role="tabpanel" aria-labelledby={`f7v-${tab}`}>
          {tab === "create"
            ? <form className="gx-stack" onSubmit={(event) => void submit(event, "create")}>
              <GameButton variant="primary" wide disabled={!ready || working}>Buat room baru</GameButton>
              <p className="gx-hint">Host mengatur target skor dan Brutal Mode di lobi.</p>
            </form>
            : <form className="gx-stack" onSubmit={(event) => void submit(event, "join")}>
              <GameField label="Kode room" htmlFor="f7v-code">
                <FilledInput id="f7v-code" code maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => { setCode(cleanRoomInput(event.target.value)); setMessage(""); }} placeholder="ABC123" />
              </GameField>
              <GameButton variant="primary" wide disabled={!ready || working}>Gabung ke Room</GameButton>
            </form>}
        </SwapPanel>
        {!ready && !message && <p className="gx-hint">Menghubungkan sesi tamu…</p>}
        {message && <p className="f7l-error" role="alert">{message}</p>}
      </GameCardSection>
      <TvDeviceSection href={FLIP_7_VENGEANCE_TV_PATH} description="Buka halaman ini di laptop atau smart TV untuk menampilkan papan semua pemain di layar besar. Kodenya diberikan HP host dari lobi." />
    </GameCard>
  </section>;
}
