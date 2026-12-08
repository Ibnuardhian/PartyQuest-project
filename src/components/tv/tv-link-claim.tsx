"use client";

import "./tv-pair.css";
import Link from "next/link";
import { useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { GameButton, GameCard, GameCardHeading, GameCardSection } from "@/components/ui/game-ui";
import { formatLinkCode, PAIR_CODE_LENGTH } from "@/components/tv/pair-codes";

/**
 * Host phone, after scanning a TV's QR code. Linking needs an explicit tap, so a link sent by someone else cannot
 * put your room on their screen by itself. The server picks the host's newest open room of the TV's game.
 */
export function TvLinkClaim({ code }: { code: string }) {
  const [state, setState] = useState<{ kind: "idle" | "busy" } | { kind: "done"; roomCode: string } | { kind: "error"; message: string }>({ kind: "idle" });
  const valid = code.length === PAIR_CODE_LENGTH;

  async function claim() {
    setState({ kind: "busy" });
    try {
      const response = await fetch("/api/tv/link/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const payload = await response.json() as { data?: { roomCode: string }; error?: { code?: string; message?: string } };
      if (response.ok && payload.data) { setState({ kind: "done", roomCode: payload.data.roomCode }); return; }
      const message = payload.error?.code === "unauthorized"
        ? "Buka QR ini dengan HP yang membuat room (HP host)."
        : payload.error?.message ?? "TV belum dapat dihubungkan.";
      setState({ kind: "error", message });
    } catch {
      setState({ kind: "error", message: "HP belum tersambung ke internet. Coba lagi." });
    }
  }

  return <main className="page-shell catalog-page">
    <SiteHeader><span className="topbar-note">Layar TV</span></SiteHeader>
    <section className="tvp-page">
      <GameCard aria-labelledby="tvl-title" className="tvp-card">
        <GameCardSection>
          {state.kind === "done" ? <div className="tvp-wait-main" role="status">
            <GameCardHeading kicker="LAYAR TV" title="TV terhubung" id="tvl-title" description={`Layar TV sekarang menampilkan room ${state.roomCode}. Suara dan tampilan meja pindah ke TV.`} />
            <Link className="gx-button gx-button-primary gx-button-wide" href={`/room/${state.roomCode}`}>Kembali ke room</Link>
          </div> : <div className="tvp-wait-main">
            <GameCardHeading kicker="LAYAR TV" title="Hubungkan TV ke room kamu?" id="tvl-title" description="TV yang menampilkan kode ini akan membuka room yang kamu buat untuk game di TV itu. Pastikan kodenya sama dengan yang tampil di TV." />
            {valid ? <strong className="tvp-big" aria-label={code.split("").join(" ")}>{formatLinkCode(code)}</strong> : <p className="tvp-error" role="alert">Kode TV di tautan ini tidak lengkap. Pindai lagi QR di layar TV.</p>}
            {state.kind === "error" && <p className="tvp-error" role="alert">{state.message}</p>}
            <GameButton variant="primary" wide className="tvp-connect" disabled={!valid || state.kind === "busy"} onClick={() => void claim()}>{state.kind === "busy" ? "Menghubungkan…" : "Hubungkan TV"}</GameButton>
            <Link className="gx-button gx-button-secondary gx-button-wide" href="/">Batal</Link>
          </div>}
        </GameCardSection>
      </GameCard>
    </section>
    <SiteFooter left="LAYAR TV" right="TV hanya menampilkan info umum room" />
  </main>;
}
