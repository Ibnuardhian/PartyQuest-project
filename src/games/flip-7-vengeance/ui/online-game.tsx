"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./flip-7-vengeance.css";
import { GameButton } from "@/components/ui/game-ui";
import type { Flip7PublicState, PlayerPublicState } from "@/games/flip-7-vengeance/contract";

/**
 * Flip 7: Vengeance v1 phone controller (docs/05 Fase 1 v1 step 4). Deliberately plain: every player's row,
 * cards, and modifiers are public (docs/04 §3), so there is nothing to hide and nothing to tab between.
 * Design Read: MVP utility screen for a party game, dial ENERGY 2 / RHYTHM 1 / MOTION 1 (one accent on
 * danger/bust, no section variety needed for a single always-visible screen, hover/active states only).
 */

interface ViewPayload { stateVersion: number; public: Flip7PublicState; meId: string | null }
interface ApiPayload { data?: ViewPayload & Record<string, unknown>; error?: { message?: string } }

const POLL_MS = 1500;

function statusLabel(status: PlayerPublicState["status"]) {
  if (status === "STAY") return "Berhenti";
  if (status === "BUST") return "Meledak";
  return "Aktif";
}

const CARD_LABEL: Record<number, string> = { 0: "0" };
function modifierLabel(effect: string) {
  return effect === "DIV_2" ? "÷2" : effect;
}

export default function Flip7OnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const [view, setView] = useState<ViewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const versionRef = useRef(0);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/view`);
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Permainan belum dapat dimuat."); return; }
      versionRef.current = payload.data.stateVersion;
      setView(payload.data);
      setError(null);
    } catch {
      setError("Tidak bisa terhubung ke permainan. Memeriksa ulang...");
    }
  }, [sessionId]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const send = useCallback(async (action: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/sessions/${sessionId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion: versionRef.current, action }) });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) { setError(payload.error?.message ?? "Aksi belum tersimpan."); return; }
      await load();
    } finally {
      setBusy(false);
    }
  }, [sessionId, load]);

  if (error && !view) return <p className="f7v-state f7v-state-error" role="alert">{error}</p>;
  if (!view) return <p className="f7v-state" role="status">Memuat permainan Flip 7: Vengeance...</p>;

  const { public: pub, meId } = view;
  const me = pub.players.find((player) => player.id === meId) ?? null;
  const current = pub.players[pub.currentPlayerIndex];
  const myTurn = pub.phase === "DRAWING" && me !== null && current?.id === meId && me.status === "ACTIVE";

  return <div className="f7v-screen">
    <header className="f7v-header">
      <h1>Flip 7: Vengeance</h1>
      <p className="f7v-sub">Room {roomCode} &middot; Target {pub.targetScore} poin</p>
    </header>

    {error && <p className="f7v-state f7v-state-error" role="alert">{error}</p>}

    {pub.phase === "DRAWING" && <p className="f7v-banner" role="status">{myTurn ? "Giliranmu! Tarik kartu atau berhenti." : `Menunggu giliran ${current?.name ?? "pemain lain"}...`}</p>}

    <ul className="f7v-players">
      {pub.players.map((player) => <li key={player.id} className={`f7v-player f7v-player-${player.status.toLowerCase()}${player.id === meId ? " f7v-player-me" : ""}`}>
        <div className="f7v-player-head">
          <span className="f7v-player-name">{player.name}{player.id === meId ? " (kamu)" : ""}</span>
          <span className="f7v-player-status">{statusLabel(player.status)}</span>
        </div>
        <p className="f7v-player-cards">
          Kartu: {player.numberCards.length === 0 ? "belum ada" : player.numberCards.map((card) => (card.kind === "NUMBER" ? (CARD_LABEL[card.value] ?? String(card.value)) : "")).join(", ")}
          {player.modifiers.length > 0 && ` · Modifier: ${player.modifiers.map((card) => (card.kind === "MODIFIER" ? modifierLabel(card.effect) : "")).join(", ")}`}
        </p>
        <p className="f7v-player-score">Total {player.totalScore}{(pub.phase === "ROUND_OVER" || pub.phase === "GAME_OVER") && ` (ronde ini: ${player.roundScore})`}</p>
      </li>)}
    </ul>

    {pub.phase === "DRAWING" && <div className="f7v-actions">
      <GameButton wide disabled={!myTurn || busy} onClick={() => void send({ type: "hit" })}>Tarik Kartu</GameButton>
      <GameButton wide variant="secondary" disabled={!myTurn || busy || me?.numberCards.some((card) => card.kind === "NUMBER" && card.special === "ZERO")} onClick={() => void send({ type: "stay" })}>Berhenti</GameButton>
    </div>}

    {pub.phase === "ROUND_OVER" && <div className="f7v-actions">
      <p className="f7v-state" role="status">Ronde selesai. Lanjut ke ronde berikutnya saat semua siap.</p>
      <GameButton wide disabled={busy} onClick={() => void send({ type: "next-round" })}>Ronde Berikutnya</GameButton>
    </div>}

    {pub.phase === "GAME_OVER" && <p className="f7v-banner f7v-banner-win" role="status">
      {pub.winnerId ? `${pub.players.find((player) => player.id === pub.winnerId)?.name ?? "Pemain"} menang dengan ${pub.players.find((player) => player.id === pub.winnerId)?.totalScore} poin!` : "Permainan selesai."}
    </p>}
  </div>;
}
