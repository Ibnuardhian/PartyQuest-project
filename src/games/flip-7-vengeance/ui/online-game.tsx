"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./flip-7-vengeance.css";
import { GameButton } from "@/components/ui/game-ui";
import type { Card, Flip7PublicState, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { QUICK_RULES, validActionTargets, validModifierTargets } from "@/games/flip-7-vengeance/rules";

/**
 * Flip 7: Vengeance phone controller (docs/05 Fase 2 task 2.1-2.2). Deliberately plain: every player's row,
 * cards, and modifiers are public (docs/04 §3), so there is nothing to hide and nothing to tab between. Target
 * pickers, the Brutal Flip 7 bonus choice, a short rules sheet, and the host-only restart are functional-only
 * here (no visual polish); that is Fase 3/4's job.
 * Design Read: MVP utility screen for a party game, dial ENERGY 2 / RHYTHM 1 / MOTION 1 (one accent on
 * danger/bust, no section variety needed for a single always-visible screen, hover/active states only).
 */

interface ViewPayload { stateVersion: number; public: Flip7PublicState; meId: string | null; isHost: boolean }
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

function cardLabel(card: Card): string {
  if (card.kind === "NUMBER") return CARD_LABEL[card.value] ?? String(card.value);
  if (card.kind === "MODIFIER") return modifierLabel(card.effect);
  return card.action;
}

function nameOf(pub: Flip7PublicState, playerId: string | null): string {
  return pub.players.find((player) => player.id === playerId)?.name ?? "Pemain";
}

export default function Flip7OnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const [view, setView] = useState<ViewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [restartConfirm, setRestartConfirm] = useState(false);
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

  const { public: pub, meId, isHost } = view;
  const me = pub.players.find((player) => player.id === meId) ?? null;
  const current = pub.players[pub.currentPlayerIndex];
  const myTurn = pub.phase === "DRAWING" && me !== null && current?.id === meId && me.status === "ACTIVE";
  const pending = pub.pendingAction;
  const iAmActor = pending !== null && pending.actorId === meId;
  const brutalChoice = pub.pendingBrutalFlip7;
  const iAmBrutalChooser = brutalChoice !== null && brutalChoice.playerId === meId;

  return <div className="f7v-screen">
    <header className="f7v-header">
      <h1>Flip 7: Vengeance</h1>
      <p className="f7v-sub">Room {roomCode} &middot; Target {pub.targetScore} poin</p>
      <div className="f7v-utility">
        <GameButton variant="secondary" onClick={() => setShowRules(true)}>Aturan Singkat</GameButton>
        {isHost && <GameButton variant="secondary" onClick={() => setShowHostMenu(true)}>Host</GameButton>}
      </div>
    </header>

    {error && <p className="f7v-state f7v-state-error" role="alert">{error}</p>}

    {pub.phase === "DRAWING" && !pending && !brutalChoice && <p className="f7v-banner" role="status">{myTurn ? "Giliranmu! Tarik kartu atau berhenti." : `Menunggu giliran ${current?.name ?? "pemain lain"}...`}</p>}

    {pending && <div className="f7v-pending" role="status">
      {iAmActor ? <>
        {(pending.step === "PLAYER" || pending.step === "SECOND_PLAYER") && <>
          <p className="f7v-banner">Pilih target untuk {pending.type}.</p>
          <div className="f7v-picker">
            {(pending.type === "MODIFIER" ? validModifierTargets(pub.players, pub.brutalMode) : validActionTargets(pub.players, pending.type, pending.actorId))
              .filter((id) => pending.step !== "SECOND_PLAYER" || id !== pending.firstPlayerId)
              .map((id) => <GameButton key={id} wide disabled={busy} onClick={() => void send({ type: "pick-target-player", targetPlayerId: id })}>{nameOf(pub, id)}</GameButton>)}
          </div>
        </>}
        {(pending.step === "CARD" || pending.step === "SECOND_CARD") && (() => {
          const rowPlayerId = pending.step === "CARD" ? pending.firstPlayerId! : pending.secondPlayerId!;
          const row = pub.players.find((player) => player.id === rowPlayerId);
          const cards = row ? (pending.type === "DISCARD" ? [...row.numberCards, ...row.modifiers] : row.numberCards) : [];
          return <>
            <p className="f7v-banner">Pilih kartu milik {nameOf(pub, rowPlayerId)} untuk {pending.type}.</p>
            <div className="f7v-picker">
              {cards.map((card) => <GameButton key={card.id} wide disabled={busy} onClick={() => void send({ type: "pick-target-card", targetPlayerId: rowPlayerId, cardId: card.id })}>{cardLabel(card)}</GameButton>)}
            </div>
          </>;
        })()}
      </> : <p className="f7v-banner">Menunggu {nameOf(pub, pending.actorId)} memilih target {pending.type}...</p>}
    </div>}

    {brutalChoice && <div className="f7v-pending" role="status">
      {iAmBrutalChooser ? <>
        <p className="f7v-banner f7v-banner-win">Flip 7! Pilih bonusmu.</p>
        <div className="f7v-picker">
          <GameButton wide disabled={busy} onClick={() => void send({ type: "choose-flip7-bonus", mode: "self" })}>+15 untuk diri sendiri</GameButton>
          {pub.players.filter((player) => player.id !== meId).map((player) => (
            <GameButton key={player.id} wide variant="secondary" disabled={busy} onClick={() => void send({ type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: player.id })}>-15 ke {player.name}</GameButton>
          ))}
        </div>
      </> : <p className="f7v-banner f7v-banner-win">{nameOf(pub, brutalChoice.playerId)} mencapai Flip 7, memilih bonus...</p>}
    </div>}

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
      <p className="f7v-state" role="status">Ronde selesai. Siapa saja boleh melanjutkan ke ronde berikutnya.</p>
      <GameButton wide disabled={busy} onClick={() => void send({ type: "next-round" })}>Ronde Berikutnya</GameButton>
    </div>}

    {pub.phase === "GAME_OVER" && <p className="f7v-banner f7v-banner-win" role="status">
      {pub.winnerId ? `${nameOf(pub, pub.winnerId)} menang dengan ${pub.players.find((player) => player.id === pub.winnerId)?.totalScore} poin!` : "Permainan selesai."}
    </p>}

    {showRules && <div className="f7v-sheet-backdrop" onClick={() => setShowRules(false)}>
      <section className="f7v-sheet" role="dialog" aria-modal="true" aria-label="Aturan singkat Flip 7: Vengeance" onClick={(event) => event.stopPropagation()}>
        <header className="f7v-sheet-head"><b>Aturan Singkat</b><button type="button" onClick={() => setShowRules(false)} aria-label="Tutup aturan">&times;</button></header>
        <ul>{QUICK_RULES.map((rule) => <li key={rule}>{rule}</li>)}</ul>
      </section>
    </div>}

    {showHostMenu && <div className="f7v-sheet-backdrop" onClick={() => { setShowHostMenu(false); setRestartConfirm(false); }}>
      <section className="f7v-sheet" role="dialog" aria-modal="true" aria-label="Kontrol host" onClick={(event) => event.stopPropagation()}>
        <header className="f7v-sheet-head"><b>Kontrol Host</b><button type="button" onClick={() => { setShowHostMenu(false); setRestartConfirm(false); }} aria-label="Tutup menu host">&times;</button></header>
        {!restartConfirm
          ? <GameButton wide variant="secondary" onClick={() => setRestartConfirm(true)}>Ulang game</GameButton>
          : <div className="f7v-actions">
            <p className="f7v-state">Yakin ingin menghentikan permainan ini dan mengembalikan semua pemain ke lobi?</p>
            <GameButton wide disabled={busy} onClick={() => { setRestartConfirm(false); setShowHostMenu(false); void send({ type: "restart-game" }); }}>Ya, ulang game</GameButton>
            <GameButton wide variant="secondary" onClick={() => setRestartConfirm(false)}>Batal</GameButton>
          </div>}
      </section>
    </div>}
  </div>;
}
