"use client";

import "./flip-7-vengeance.css";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField, GameTabs } from "@/components/ui/game-ui";
import { SwapPanel } from "@/components/ui/swap-panel";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { FLIP_7_VENGEANCE_TV_PATH } from "@/games/flip-7-vengeance/paths";
import { QUICK_RULES } from "@/games/flip-7-vengeance/rules";
import { RulesSheet } from "@/games/flip-7-vengeance/ui/rules-sheet";
import { ensureBrowserGuest } from "@/lib/auth/browser-guest";

const RULE_TONES = ["red", "amber", "purple", "slate", "green", "red"];

/** Flip 7: Vengeance setup: create or join a room. Target score and Brutal Mode are set by the host in the lobby. */
export default function Flip7VengeanceSetup() {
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
    if (!name.trim()) { setMessage("Isi nama panggilanmu dulu ya!"); document.getElementById("f7v-name")?.focus(); return; }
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

  return <main className="page-shell f7v-theme">
    <SiteHeader icon="flip-7-vengeance"><span className="topbar-note"><span className="live-dot" /> Flip 7: Vengeance · HP + TV</span></SiteHeader>
    <section className="f7v-setup">
      <div className="f7v-setup-copy">
        <nav className="f7v-crumbs" aria-label="Navigasi"><Link className="f7v-back" href="/">← Kembali ke katalog</Link></nav>
        <span className="section-kicker">GAME · FLIP 7: VENGEANCE</span>
        <div className="f7v-title-row">
          <span className="f7v-mini-fan" aria-hidden="true">
            <span className="f7v-mini f7v-mini-a"><b>0</b><i>The Zero</i></span>
            <span className="f7v-mini f7v-mini-b"><b>13</b><i>Lucky 13</i></span>
            <span className="f7v-mini f7v-mini-c"><b>7</b><i>Flip 7</i></span>
          </span>
          <h1>Tarik terus, <em>jangan sampai kembar!</em></h1>
        </div>
        <p className="f7v-muted">Kumpulkan tujuh kartu angka berbeda sebelum menarik kartu kembar, dan jatuhkan Negative Modifier serta kartu Action ke lawanmu di sepanjang jalan.</p>
        <ul className="f7v-facts"><li>2–8 Pemain</li><li>15–25 Menit</li><li>Satu HP per pemain</li><li>108 Kartu</li></ul>
        <ol className="f7v-quick">{QUICK_RULES.map((rule, index) => <li key={rule}><span className={`f7v-quick-icon f7v-tone-${RULE_TONES[index] ?? "red"}`} aria-hidden="true">{index + 1}</span><span>{rule}</span></li>)}</ol>
        <button type="button" className="f7v-chip-button f7v-rules-button" onClick={() => setRules(true)}>Baca aturan lengkap</button>
      </div>

      <GameCard aria-labelledby="f7v-setup-title" className="f7v-room-card">
        <GameCardSection>
          <GameCardHeading kicker="ONLINE ROOM" title="Main bareng teman" id="f7v-setup-title" />
          <GameField label="Nama panggilan" htmlFor="f7v-name">
            <FilledInput id="f7v-name" maxLength={24} value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} placeholder="Masukkan nama panggilan…" />
          </GameField>
          <GameTabs id="f7v" label="Buat atau gabung room" tabs={[{ key: "create", label: "Buat Room" }, { key: "join", label: "Gabung Room" }]} value={tab} onChange={pick} />
          <SwapPanel swapKey={tab} id="f7v-panel" role="tabpanel" aria-labelledby={`f7v-${tab}`}>
            {tab === "create"
              ? <form className="gx-field" onSubmit={(event) => void submit(event, "create")}>
                <GameButton variant="primary" wide disabled={!ready || working}>Buat room baru</GameButton>
                <p className="gx-hint">Host mengatur target skor dan Brutal Mode di lobi.</p>
              </form>
              : <form onSubmit={(event) => void submit(event, "join")}>
                <GameField label="Kode room" htmlFor="f7v-code">
                  <FilledInput id="f7v-code" code maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => { setCode(event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "")); setMessage(""); }} placeholder="ABC234" />
                </GameField>
                <GameButton variant="primary" wide disabled={!ready || working}>Gabung ke Room</GameButton>
              </form>}
          </SwapPanel>
          {!ready && !message && <p className="gx-hint">Menghubungkan sesi tamu…</p>}
          {message && <p className="f7v-error" role="alert">{message}</p>}
        </GameCardSection>
        <TvDeviceSection href={FLIP_7_VENGEANCE_TV_PATH} description="Buka halaman ini di laptop atau smart TV untuk menampilkan papan semua pemain di layar besar. Kodenya diberikan HP host dari lobi." />
      </GameCard>
    </section>
    {rules && <RulesSheet onClose={() => setRules(false)} />}
    <SiteFooter left="FLIP 7: VENGEANCE" right="108 Kartu • Mendukung 2–8 Pemain" />
  </main>;
}
