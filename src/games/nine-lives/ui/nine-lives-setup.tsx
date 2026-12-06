"use client";

import "./nine-lives.css";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField } from "@/components/ui/game-ui";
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

  useEffect(() => {
    let cancelled = false;
    void ensureBrowserGuest().then(() => { if (!cancelled) setReady(true); }).catch((cause: unknown) => { if (!cancelled) setMessage(cause instanceof Error ? cause.message : "Sesi tamu belum siap."); });
    return () => { cancelled = true; };
  }, []);

  async function submit(event: FormEvent, mode: "create" | "join") {
    event.preventDefault();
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

  return <main className="page-shell nine-lives-theme">
    <SiteHeader><span className="topbar-note"><span className="live-dot" /> Nine Lives · Online Room</span></SiteHeader>
    <section className="nl-setup">
      <div className="nl-setup-copy">
        <Link className="text-button" href="/">← Kembali ke katalog</Link>
        <span className="section-kicker">GAME · NINE LIVES</span>
        <h1>Hitung sampai 9, <em>jangan sampai meledak!</em></h1>
        <p className="nl-muted">Buang satu kartu tiap giliran dan jaga total meja tetap 9 ke bawah. Yang membuat total lewat 9 meledak, dan kartu poinnya dirampas.</p>
        <ul className="nl-facts"><li>2–8 pemain</li><li>Satu HP per pemain</li><li>TV opsional</li><li>Jam catur per pemain</li></ul>
        <ol className="nl-quick">{QUICK_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ol>
        <button type="button" className="nl-chip-button" onClick={() => setRules(true)}>Baca aturan lengkap</button>
      </div>

      <GameCard aria-labelledby="nl-setup-title">
        <GameCardSection>
          <GameCardHeading kicker="ONLINE ROOM" title="Buat atau gabung" id="nl-setup-title" />
          <GameField label="Nama panggilan" htmlFor="nl-name">
            <FilledInput id="nl-name" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} placeholder="Masukkan nama panggilan…" />
          </GameField>
          <form className="gx-field" onSubmit={(event) => void submit(event, "create")}>
            <GameButton variant="primary" wide disabled={!ready || working || !name.trim()}>Buat room baru</GameButton>
            <p className="gx-hint">Host mengatur waktu bermain per pemain di lobi. Semua pemain memilih warna kartunya di lobi.</p>
          </form>
          <form onSubmit={(event) => void submit(event, "join")}>
            <GameField label="Kode room" htmlFor="nl-code">
              <div className="gx-row">
                <FilledInput id="nl-code" code maxLength={6} autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, ""))} placeholder="ABC234" />
                <GameButton highlighted={code.length === 6} disabled={!ready || working || code.length !== 6 || !name.trim()}>Gabung</GameButton>
              </div>
            </GameField>
          </form>
          {!ready && !message && <p className="gx-hint">Menghubungkan sesi tamu…</p>}
          {message && <p className="nl-error" role="alert">{message}</p>}
        </GameCardSection>
      </GameCard>
    </section>
    {rules && <RulesSheet onClose={() => setRules(false)} />}
    <SiteFooter left="NINE LIVES" right="Game ketiga di katalog PartyQuest" />
  </main>;
}
