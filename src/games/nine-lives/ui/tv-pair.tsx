"use client";

import "./nine-lives.css";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField } from "@/components/ui/game-ui";
import { NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";

/** TV / laptop pairing for Nine Lives: room code + the 6-digit code the host shows in the lobby. */
export default function NineLivesTvPair() {
  const router = useRouter();
  const [roomCode, setRoomCode] = useState("");
  const [pairingCode, setPairingCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${roomCode}/tv/pair`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pairingCode }) });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "TV belum dapat dihubungkan.");
      router.push(`${NINE_LIVES_TV_PATH}/${roomCode}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "TV belum dapat dihubungkan.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="page-shell nine-lives-theme">
    <SiteHeader icon="nine-lives"><span className="topbar-note"><span className="live-dot" /> Layar TV</span></SiteHeader>
    <section className="nl-setup nl-setup-narrow">
      <GameCard aria-labelledby="nl-tv-title">
        <GameCardSection>
          <form onSubmit={(event) => void submit(event)}>
            <GameCardHeading kicker="LAYAR BERSAMA · OPSIONAL" title="Hubungkan TV" id="nl-tv-title" description="Host membuat kode TV di lobi. TV menampilkan total meja, tumpukan, dan skor tanpa membuka kartu siapa pun." />
            <GameField label="Kode room" htmlFor="nl-tv-room">
              <FilledInput id="nl-tv-room" code maxLength={6} value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, ""))} placeholder="ABC234" />
            </GameField>
            <GameField label="Kode TV (6 angka)" htmlFor="nl-tv-pair">
              <FilledInput id="nl-tv-pair" code inputMode="numeric" maxLength={6} value={pairingCode} onChange={(event) => setPairingCode(event.target.value.replace(/\D/g, ""))} placeholder="123456" />
            </GameField>
            <GameButton variant="primary" wide disabled={busy || roomCode.length !== 6 || pairingCode.length !== 6}>Hubungkan</GameButton>
            {error && <p className="nl-error" role="alert">{error}</p>}
          </form>
        </GameCardSection>
      </GameCard>
    </section>
    <SiteFooter left="NINE LIVES · TV" right="Layar baca-saja: tidak menampilkan kartu tangan" />
  </main>;
}
