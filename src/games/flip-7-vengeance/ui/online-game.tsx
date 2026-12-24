"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./flip-7-vengeance.css";
import { GameButton } from "@/components/ui/game-ui";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import type { Card, Flip7PublicState, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { hasZeroLock, liveRoundScore, validActionTargets, validModifierTargets, wouldBust } from "@/games/flip-7-vengeance/rules";
import { RulesSheet } from "@/games/flip-7-vengeance/ui/rules-sheet";
import { sfx, useSfxState } from "@/games/flip-7-vengeance/ui/sfx";
import { useTableSounds } from "@/games/flip-7-vengeance/ui/table-sounds";
import { ACTION_LABEL, CardBack, CardFace } from "@/games/flip-7-vengeance/ui/card-face";

/**
 * Flip 7: Vengeance phone controller (docs/05 Fase 2-3, docs/03 §1 "Layar HP"). Every player's row, cards, and
 * modifiers are public (docs/04 §3), so there is nothing to hide and nothing to tab between. The host-only
 * restart menu stays a plain inline sheet (a different concern from the shared Aturan sheet).
 * Design Read: MVP utility screen for a party game, dial ENERGY 2 / RHYTHM 1 / MOTION 1 (one accent on
 * danger/bust, no section variety needed for a single always-visible screen, hover/active states only).
 */

interface ViewPayload { stateVersion: number; public: Flip7PublicState; meId: string | null; isHost: boolean; tvConnected?: boolean }
interface ApiPayload { data?: ViewPayload & Record<string, unknown>; error?: { message?: string } }

const POLL_MS = 1500;

function statusLabel(status: PlayerPublicState["status"]) {
  if (status === "STAY") return "STAY";
  if (status === "BUST") return "BUST";
  return "Aktif";
}

function nameOf(pub: Flip7PublicState, playerId: string | null): string {
  return pub.players.find((player) => player.id === playerId)?.name ?? "Pemain";
}

/** True when any of this player's number cards is The Zero or Lucky 13: both deserve a Mini-Card Strip warning. */
function hasWarningCard(player: PlayerPublicState | null): boolean {
  return !!player?.numberCards.some((card) => card.kind === "NUMBER" && (card.special === "ZERO" || card.special === "LUCKY_13"));
}

/** Lucky 13 forgives exactly one extra ordinary 13 (docs/02 §1): once two 13s are already in hand, the next one busts. */
function lucky13Warning(player: PlayerPublicState | null): string | null {
  const thirteens = player?.numberCards.filter((card) => card.kind === "NUMBER" && card.value === 13).length ?? 0;
  if (thirteens === 0) return null;
  return thirteens >= 2
    ? "Kamu sudah punya dua kartu 13: kartu 13 berikutnya tetap membuatmu BUST."
    : "Kamu memegang Lucky 13: satu kartu 13 lagi masih aman, yang ketiga tetap BUST.";
}

export default function Flip7OnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const [view, setView] = useState<ViewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [restartConfirm, setRestartConfirm] = useState(false);
  const versionRef = useRef(0);
  const sound = useSfxState();

  // One gate for every source of a view (poll, room event, own action): an older answer landing after a newer one
  // would replay sound cues and walk `versionRef` backwards, breaking the next action's expectedVersion.
  const apply = useCallback((next: Partial<ViewPayload> & { stateVersion: number }) => {
    if (next.stateVersion < versionRef.current) return;
    versionRef.current = next.stateVersion;
    // An action's answer has no `tvConnected`, so keep what the last view said.
    setView((previous) => ({ ...previous, ...next }) as ViewPayload);
    setError(null);
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/view`);
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Permainan belum dapat dimuat."); return; }
      apply(payload.data);
    } catch {
      setError("Tidak bisa terhubung ke permainan. Memeriksa ulang...");
    }
  }, [sessionId, apply]);

  // Room events deliver another player's move at once; the poll stays for networks that block streaming.
  useRoomEvents(roomCode, load);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const send = useCallback(async (action: Record<string, unknown>) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/sessions/${sessionId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion: versionRef.current, action }) });
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Aksi belum tersimpan."); return; }
      // The answer already holds the new view: show the drawn card now instead of fetching it again.
      apply(payload.data);
    } finally {
      setBusy(false);
    }
  }, [sessionId, apply]);

  useTableSounds(view?.public ?? null, { mode: "phone", viewerId: view?.meId ?? null, tvConnected: view?.tvConnected, isHost: view?.isHost });

  if (error && !view) return <p className="f7v-state f7v-state-error" role="alert">{error}</p>;
  if (!view) return <p className="f7v-state" role="status">Memuat permainan Flip 7: Vengeance...</p>;

  const { public: pub, meId, isHost } = view;
  const me = pub.players.find((player) => player.id === meId) ?? null;
  const liveScore = me ? (pub.phase === "ROUND_OVER" || pub.phase === "GAME_OVER" ? me.roundScore : liveRoundScore(me, pub.brutalMode)) : 0;
  const current = pub.players[pub.currentPlayerIndex];
  const myTurn = pub.phase === "DRAWING" && me !== null && current?.id === meId && me.status === "ACTIVE";
  const pending = pub.pendingAction;
  const iAmActor = pending !== null && pending.actorId === meId;
  const brutalChoice = pub.pendingBrutalFlip7;
  const iAmBrutalChooser = brutalChoice !== null && brutalChoice.playerId === meId;
  const myZeroLock = me ? hasZeroLock(me.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER")) : false;

  // Audio unlock only works from a real user gesture, but it must never gate the actual game action behind its
  // own await: a slow/stalled `resume()` (iOS, backgrounded tabs) would otherwise leave HIT doing nothing, and
  // without `busy` held during the wait a double-tap could queue two draws.
  function unlockAndPlay(callback: () => void) {
    void sfx().unlock();
    callback();
  }

  return <div className="f7v-screen" onPointerDown={() => { if (!sound.muted && !sound.ready) void sfx().unlock(); }}>
    <header className="f7v-header">
      <h1>Flip 7: Vengeance</h1>
      <p className="f7v-sub">Room {roomCode}{me && <> &middot; Total <b>{me.totalScore}</b> / Target <b>{pub.targetScore}</b></>}</p>
      <div className="f7v-utility">
        <GameButton variant="secondary" onClick={() => void unlockAndPlay(() => setShowRules(true))}>Aturan Singkat</GameButton>
        <button type="button" className="f7v-chip-button f7v-sound-button" aria-pressed={!sound.muted && sound.ready} onClick={() => { if (sound.muted) sfx().setMuted(false); else if (!sound.ready) void sfx().unlock(); else sfx().setMuted(true); }}>{sound.muted ? "Suara mati" : sound.ready ? "Suara nyala" : "Aktifkan suara"}</button>
        {isHost && <GameButton variant="secondary" onClick={() => setShowHostMenu(true)}>Host</GameButton>}
      </div>
    </header>

    {error && <p className="f7v-state f7v-state-error" role="alert">{error}</p>}

    {me && pub.phase !== "GAME_OVER" && <section className={`f7v-mini-strip${myTurn ? " is-turn" : ""}`} aria-label="Kartu kamu">
      <div className="f7v-mini-strip-head">
        <b>Kartu Kamu</b>
        {myTurn && <span className="f7c-badge">GILIRANMU</span>}
        {me.status === "STAY" && <span className="f7c-badge">STAY</span>}
        <span className="f7v-mini-strip-score">Ronde ini: {liveScore >= 0 ? "+" : ""}{liveScore}</span>
      </div>
      <div className={`f7v-mini-strip-cards f7c-row is-${me.status.toLowerCase()}`}>
        {me.numberCards.length === 0 && me.modifiers.length === 0
          ? <span className="f7v-mini-empty">Belum ada kartu ronde ini.</span>
          : <>
            {me.numberCards.map((card) => (me.status === "BUST" ? <CardBack key={card.id} size="mini" /> : <CardFace key={card.id} card={card} size="mini" />))}
            {me.modifiers.map((card) => <CardFace key={card.id} card={card} size="mini" />)}
          </>}
        {me.status === "BUST" && <span className="f7c-stamp">BUST</span>}
      </div>
      {hasWarningCard(me) && <p className="f7v-mini-warning" role="status">
        {myZeroLock ? "Kamu memegang The Zero: skor ronde terkunci ke 0 dan kamu wajib terus menarik kartu." : lucky13Warning(me)}
      </p>}
    </section>}

    {pub.phase === "DRAWING" && !pending && !brutalChoice && <p className="f7v-banner" role="status">{myTurn ? "Giliranmu! Tarik kartu atau STAY." : `Menunggu giliran ${current?.name ?? "pemain lain"}...`}</p>}

    {pending && <div className="f7v-pending" role="status">
      {iAmActor ? <>
        <div className="f7v-pending-card"><CardFace card={pending.card} size="hero" /></div>
        {(pending.step === "PLAYER" || pending.step === "SECOND_PLAYER") && <>
          <p className="f7v-banner">Pilih target untuk {ACTION_LABEL[pending.type]}.</p>
          <ul className="f7v-choice-list">
            {(pending.type === "MODIFIER" ? validModifierTargets(pub.players, pub.brutalMode) : validActionTargets(pub.players, pending.type, pending.actorId))
              .filter((id) => pending.step !== "SECOND_PLAYER" || id !== pending.firstPlayerId)
              .map((id) => <li key={id}><button type="button" className="f7v-choice-item" disabled={busy} onClick={() => void send({ type: "pick-target-player", targetPlayerId: id })}>{nameOf(pub, id)}</button></li>)}
          </ul>
        </>}
        {(pending.step === "CARD" || pending.step === "SECOND_CARD") && (() => {
          const rowPlayerId = pending.step === "CARD" ? pending.firstPlayerId! : pending.secondPlayerId!;
          const row = pub.players.find((player) => player.id === rowPlayerId);
          const cards = row ? (pending.type === "DISCARD" ? [...row.numberCards, ...row.modifiers] : row.numberCards) : [];
          const numberCardsOf = (playerId: string) => pub.players.find((player) => player.id === playerId)?.numberCards.filter((candidate): candidate is Extract<Card, { kind: "NUMBER" }> => candidate.kind === "NUMBER") ?? [];
          // Risk only applies to whichever hand actually receives a card: Steal always gives it to the actor; Swap
          // trades both ways, so its SECOND_CARD step (the only step where both cards and both players are fixed)
          // can check both directions at once: this card busting the first player, and the first player's already-
          // chosen card busting the second player once this card leaves their hand. Swap's first pick and every
          // Discard have no resolved recipient yet, so neither gets a hint.
          const giveRecipientNumberCards: Array<Extract<Card, { kind: "NUMBER" }>> = pending.type === "STEAL" ? numberCardsOf(pending.actorId)
            : pending.type === "SWAP" && pending.step === "SECOND_CARD" ? numberCardsOf(pending.firstPlayerId!).filter((card) => card.id !== pending.firstCardId)
            : [];
          const incomingCard = pending.type === "SWAP" && pending.step === "SECOND_CARD" ? numberCardsOf(pending.firstPlayerId!).find((card) => card.id === pending.firstCardId) : undefined;
          return <>
            <p className="f7v-banner">Pilih kartu milik {nameOf(pub, rowPlayerId)} untuk {ACTION_LABEL[pending.type]}.</p>
            <ul className="f7v-choice-list">
              {cards.map((card) => {
                const givesBust = card.kind === "NUMBER" && giveRecipientNumberCards.length > 0 && wouldBust(giveRecipientNumberCards, card);
                const getsBust = incomingCard?.kind === "NUMBER" && wouldBust(numberCardsOf(rowPlayerId).filter((candidate) => candidate.id !== card.id), incomingCard);
                return <li key={card.id}><button type="button" className="f7v-choice-item" disabled={busy} onClick={() => void send({ type: "pick-target-card", targetPlayerId: rowPlayerId, cardId: card.id })}>
                  <CardFace card={card} size="mini" focusable={false} />
                  {givesBust && <span className="f7v-risk-badge">RISIKO BUST untuk {nameOf(pub, pending.type === "STEAL" ? pending.actorId : pending.firstPlayerId!)}</span>}
                  {getsBust && <span className="f7v-risk-badge">RISIKO BUST untuk {nameOf(pub, rowPlayerId)}</span>}
                </button></li>;
              })}
            </ul>
          </>;
        })()}
      </> : <p className="f7v-banner">Menunggu {nameOf(pub, pending.actorId)} memilih {(pending.step === "CARD" || pending.step === "SECOND_CARD") ? "kartu" : "target"} untuk {ACTION_LABEL[pending.type]}...</p>}
    </div>}

    {brutalChoice && <div className="f7v-pending" role="status">
      {iAmBrutalChooser ? <div className="f7v-brutal-choice">
        <p className="f7v-banner f7v-banner-win">Flip 7! Pilih bonusmu.</p>
        <div className="f7v-picker">
          <GameButton wide highlighted disabled={busy} onClick={() => void send({ type: "choose-flip7-bonus", mode: "self" })}>+15 untuk diri sendiri</GameButton>
          {pub.players.filter((player) => player.id !== meId).map((player) => (
            <GameButton key={player.id} wide variant="secondary" disabled={busy} onClick={() => void send({ type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: player.id })}>-15 ke {player.name}</GameButton>
          ))}
        </div>
      </div> : <p className="f7v-banner f7v-banner-win">{nameOf(pub, brutalChoice.playerId)} mencapai Flip 7, memilih bonus...</p>}
    </div>}

    <ul className="f7v-players">
      {pub.players.map((player) => <li key={player.id} className={`f7v-player f7v-player-${player.status.toLowerCase()}${player.id === meId ? " f7v-player-me" : ""}`}>
        <div className="f7v-player-head">
          <span className="f7v-player-name">{player.name}{player.id === meId ? " (kamu)" : ""}</span>
          <span className="f7v-player-status">{statusLabel(player.status)}</span>
        </div>
        <div className={`f7v-player-cards f7c-row is-${player.status.toLowerCase()}`}>
          {player.numberCards.length === 0 && player.modifiers.length === 0 && <span className="f7v-mini-empty">Belum ada kartu</span>}
          {player.numberCards.map((card) => (player.status === "BUST" ? <CardBack key={card.id} size="mini" /> : <CardFace key={card.id} card={card} size="mini" />))}
          {player.modifiers.map((card) => <CardFace key={card.id} card={card} size="mini" />)}
          {player.status === "BUST" && <span className="f7c-stamp">BUST</span>}
        </div>
        <p className="f7v-player-score">Total {player.totalScore}{(pub.phase === "ROUND_OVER" || pub.phase === "GAME_OVER") && ` (ronde ini: ${player.roundScore})`}</p>
      </li>)}
    </ul>

    {pub.phase === "DRAWING" && <div className="f7v-actions">
      <GameButton wide disabled={!myTurn || busy} onClick={() => void unlockAndPlay(() => void send({ type: "hit" }))}>Tarik Kartu</GameButton>
      <GameButton wide variant="secondary" disabled={!myTurn || busy || myZeroLock} onClick={() => void send({ type: "stay" })}>STAY</GameButton>
    </div>}

    {pub.phase === "ROUND_OVER" && <div className="f7v-actions">
      <p className="f7v-state" role="status">Ronde selesai. Siapa saja boleh melanjutkan ke ronde berikutnya.</p>
      <GameButton wide disabled={busy} onClick={() => void send({ type: "next-round" })}>Ronde Berikutnya</GameButton>
    </div>}

    {pub.phase === "GAME_OVER" && <p className="f7v-banner f7v-banner-win" role="status">
      {pub.winnerId ? `${nameOf(pub, pub.winnerId)} menang dengan ${pub.players.find((player) => player.id === pub.winnerId)?.totalScore} poin!` : "Permainan selesai."}
    </p>}

    {showRules && <RulesSheet onClose={() => setShowRules(false)} />}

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
