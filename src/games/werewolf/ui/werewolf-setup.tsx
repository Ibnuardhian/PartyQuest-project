"use client";

import "./werewolf.css";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { RulesSheet } from "@/components/ui/rules-sheet";
import { SwapPanel } from "@/components/ui/swap-panel";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/werewolf/rules";
import { AccentPill, FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField, GameLinkButton, GameTabs } from "@/components/ui/game-ui";
import { RoleFlipGrid } from "@/games/werewolf/ui/role-flip-grid";
import { TvDeviceSection } from "@/components/tv/tv-device-section";
import { WEREWOLF_ONUW_PATH, WEREWOLF_TV_PATH, WEREWOLF_VOICE_PILOT_PATH } from "@/games/werewolf/paths";
import { ensureBrowserGuest } from "@/lib/auth/browser-guest";

/** Werewolf setup: create or join a Classic room. Composition and timers are set by the host in the lobby. */
export default function WerewolfSetup({ showVoicePilot = false }: { showVoicePilot?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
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
    if (!name.trim()) { setMessage("Isi nama tampilanmu dulu ya!"); document.getElementById("ww-name")?.focus(); return; }
    if (mode === "join" && code.length !== 6) { setMessage("Kode room terdiri dari 6 karakter."); document.getElementById("ww-code")?.focus(); return; }
    setWorking(true);
    setMessage("");
    try {
      await ensureBrowserGuest();
      const response = await fetch(mode === "create" ? "/api/rooms" : "/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "create" ? { gameKey: "werewolf", displayName: name } : { displayName: name, code }),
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

  return <main className="page-shell werewolf-theme">
    <SiteHeader icon="werewolf"><span className="topbar-note"><span className="live-dot" /> Werewolf · Online Room</span></SiteHeader>
    <section className="ww-setup">
      <div className="ww-setup-copy">
        <Link className="text-button" href="/">← Kembali ke katalog</Link>
        <span className="section-kicker">GAME · WEREWOLF</span>
        <h1>Desa ini <em>menyimpan rahasia.</em></h1>
        <p className="ww-setup-lead">Tidak ada yang harus mengalah jadi moderator: narator suara memandu malam dari HP host atau TV. Setiap pemain beraksi dari HP sendiri. Saat malam semua layar sama gelapnya, dan pemain yang sedang tidak beraksi tetap mengetuk mini-game di layar yang sama, jadi gerak-gerik tidak membocorkan role siapa pun.</p>
        <ul className="ww-facts"><li>5–16 pemain</li><li>Satu HP per pemain</li><li>Narator suara di HP host atau TV</li></ul>
        <GameButton type="button" className="ww-rules-button" onClick={() => setRulesOpen(true)}>Baca aturan lengkap</GameButton>
        <RoleFlipGrid />
        {/* Hidden for now: the default narrator is the ElevenLabs pack. Set WEREWOLF_VOICE_PILOT=1 to show the voice page link. */}
        {showVoicePilot && <AccentPill href={WEREWOLF_VOICE_PILOT_PATH}><SpeakerIcon /> Coba suara moderator <span aria-hidden="true">→</span></AccentPill>}
      </div>

      <GameCard aria-labelledby="ww-setup-title">
        <GameCardSection>
          <GameCardHeading kicker="MODE 1 · HYBRID CLASSIC" title="Main bareng teman" id="ww-setup-title" />
          <GameField label="Nama tampilan" htmlFor="ww-name">
            <FilledInput id="ww-name" maxLength={24} value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} placeholder="Nama yang dilihat teman" />
          </GameField>
          <GameTabs id="ww" label="Buat atau gabung room" tabs={[{ key: "create", label: "Buat Room" }, { key: "join", label: "Gabung Room" }]} value={tab} onChange={(next) => { setTab(next); setMessage(""); }} />
          <SwapPanel swapKey={tab} id="ww-panel" role="tabpanel" aria-labelledby={`ww-${tab}`} className="gx-section">
            {tab === "create"
              ? <form className="gx-field" onSubmit={(event) => void submit(event, "create")}>
                <GameButton variant="primary" wide disabled={!ready || working}>Buat room baru</GameButton>
                <p className="gx-hint">Host mengatur komposisi role, mode pemain tereliminasi, dan durasi di lobi.</p>
              </form>
              : <form className="gx-section" onSubmit={(event) => void submit(event, "join")}>
                <GameField label="Kode room" htmlFor="ww-code">
                  <FilledInput id="ww-code" code maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => { setCode(event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "")); setMessage(""); }} placeholder="ABC234" />
                </GameField>
                <GameButton variant="primary" wide disabled={!ready || working}>Gabung ke Room</GameButton>
              </form>}
          </SwapPanel>
          {!ready && !message && <p className="gx-hint">Menghubungkan sesi tamu…</p>}
          {message && <p className="ww-alert" role="alert">{message}</p>}
        </GameCardSection>
        <TvDeviceSection href={WEREWOLF_TV_PATH} description="Buka halaman ini di laptop atau smart TV untuk memutar suara moderator di layar besar (Mode 1). Kodenya diberikan HP host dari lobi." />
        <GameCardSection divided>
          <GameCardHeading kicker="MODE 2 · ONUW (1 HP + KARTU FISIK)" description="Satu HP di tengah meja memvalidasi kartu dan memandu malam dengan suara." />
          <GameLinkButton wide href={WEREWOLF_ONUW_PATH} icon={<PhoneIcon />}>Main ONUW</GameLinkButton>
        </GameCardSection>
      </GameCard>
    </section>
    {rulesOpen && <RulesSheet gameName="Werewolf" quick={QUICK_RULES} sections={RULE_SECTIONS} onClose={() => setRulesOpen(false)} />}
    <SiteFooter left="WEREWOLF" right="Game kedua di katalog PartyQuest" />
  </main>;
}

function SpeakerIcon() {
  return <svg className="gx-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>;
}

function PhoneIcon() {
  return <svg className="gx-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></svg>;
}
