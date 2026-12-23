"use client";

import "./nine-lives.css";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField, GameTabs } from "@/components/ui/game-ui";
import { SwapPanel } from "@/components/ui/swap-panel";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";
import { QUICK_RULES } from "@/games/nine-lives/rules";
import { RulesSheet } from "@/games/nine-lives/ui/rules-sheet";
import { ensureBrowserGuest } from "@/lib/auth/browser-guest";

/** Nine Lives setup: create or join a room. The chess-clock length is set by the host in the lobby; colors are picked there too. */
export default function NineLivesSetup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [rules, setRules] = useState(false);
  const [tab, setTab] = useState<"create" | "join">("create");

  useEffect(() => {
    let cancelled = false;
    void ensureBrowserGuest().then(() => { if (!cancelled) setReady(true); }).catch((cause: unknown) => { if (!cancelled) setMessage(cause instanceof Error ? cause.message : "Sesi tamu belum siap."); });
    return () => { cancelled = true; };
  }, []);

  async function submit(event: FormEvent, mode: "create" | "join") {
    event.preventDefault();
    if (!name.trim()) { setMessage("Isi nama panggilanmu dulu ya!"); document.getElementById("nl-name")?.focus(); return; }
    if (mode === "join" && code.length !== 6) { setMessage("Kode room terdiri dari 6 karakter."); document.getElementById("nl-code")?.focus(); return; }
    setWorking(true);
    setMessage("");
    try {
      await ensureBrowserGuest();
      const response = await fetch(mode === "create" ? "/api/rooms" : "/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "create" ? { gameKey: "nine-lives", displayName: name } : { displayName: name, code }),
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

  const RULE_TONES = ["blue", "red", "purple", "gold"];
  const pick = (next: "create" | "join") => { setTab(next); setMessage(""); };

  return <main className="page-shell nine-lives-theme">
    <SiteHeader icon="nine-lives"><span className="topbar-note"><span className="live-dot" /> Nine Lives: Edisi Indonesia · HP + TV</span></SiteHeader>
    <section className="nl-setup">
      <div className="nl-setup-copy">
        <nav className="nl-crumbs" aria-label="Navigasi"><Link className="nl-back" href="/">← Kembali ke katalog</Link></nav>
        <span className="section-kicker">GAME · NINE LIVES</span>
        <div className="nl-title-row">
          <span className="nl-mini-fan" aria-hidden="true"><span className="nl-mini nl-mini-a"><b>-2</b></span><span className="nl-mini nl-mini-b"><b>+4</b></span><span className="nl-mini nl-mini-c"><b>9</b><i>BATAS: 9</i></span></span>
          <h1>Hitung sampai 9, <em>jangan sampai meledak!</em></h1>
        </div>
        <p className="nl-muted">Mainkan satu kartu tiap giliran dan jaga total meja tetap 9 ke bawah. Yang membuat total lewat 9 meledak, dan kartu poinnya dicuri.</p>
        <ul className="nl-facts"><li>2–8 Pemain</li><li>15–20 Menit</li><li>Satu HP per pemain</li><li>91 Kartu Taktis</li></ul>
        <ol className="nl-quick">{QUICK_RULES.map((rule, index) => <li key={rule}><span className={`nl-quick-icon nl-tone-${RULE_TONES[index] ?? "blue"}`} aria-hidden="true">{index + 1}</span><span>{rule}</span></li>)}</ol>
        <button type="button" className="nl-chip-button nl-rules-button" onClick={() => setRules(true)}>Baca aturan lengkap</button>
      </div>

      <GameCard aria-labelledby="nl-setup-title" className="nl-room-card">
        <GameCardSection>
          <GameCardHeading kicker="ONLINE ROOM" title="Main bareng teman" id="nl-setup-title" />
          <GameField label="Nama panggilan" htmlFor="nl-name">
            <FilledInput id="nl-name" maxLength={24} value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} placeholder="Masukkan nama panggilan…" />
          </GameField>
          <GameTabs id="nl" label="Buat atau gabung room" tabs={[{ key: "create", label: "Buat Room" }, { key: "join", label: "Gabung Room" }]} value={tab} onChange={pick} />
          <SwapPanel swapKey={tab} id="nl-panel" role="tabpanel" aria-labelledby={`nl-${tab}`}>
            {tab === "create"
              ? <form className="gx-field" onSubmit={(event) => void submit(event, "create")}>
                <GameButton variant="primary" wide disabled={!ready || working}>Buat room baru</GameButton>
                <p className="gx-hint">Host mengatur waktu bermain per pemain di lobi. Semua pemain memilih warna kartunya di lobi.</p>
              </form>
              : <form onSubmit={(event) => void submit(event, "join")}>
                <GameField label="Kode room" htmlFor="nl-code">
                  <FilledInput id="nl-code" code maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => { setCode(event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "")); setMessage(""); }} placeholder="ABC234" />
                </GameField>
                <GameButton variant="primary" wide disabled={!ready || working}>Gabung ke Room</GameButton>
              </form>}
          </SwapPanel>
          {!ready && !message && <p className="gx-hint">Menghubungkan sesi tamu…</p>}
          {message && <p className="nl-error" role="alert">{message}</p>}
        </GameCardSection>
        <TvDeviceSection href={NINE_LIVES_TV_PATH} description="Buka halaman ini di laptop atau smart TV untuk menampilkan meja dan skor di layar besar. Kodenya diberikan HP host dari lobi." />
      </GameCard>
    </section>
    {rules && <RulesSheet onClose={() => setRules(false)} />}
    <SiteFooter left="NINE LIVES" right="91 Kartu • Mendukung 2–8 Pemain" />
  </main>;
}
