"use client";

import { NavMenu } from "@/components/ui/nav-menu";
import { StandIns } from "@/components/ui/bot-tag";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import "./flip-7-vengeance.css";
import { GameButton } from "@/components/ui/game-ui";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import { AutoReturnNotice } from "@/components/lobby/auto-return-notice";
import type { Card, Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { serverTurnAt } from "@/games/flip-7-vengeance/motion";
import { canStay, hasZeroLock } from "@/games/flip-7-vengeance/rules";
import { RulesSheet } from "@/games/flip-7-vengeance/ui/rules-sheet";
import { preloadAssets, sfx, useSfxState } from "@/games/flip-7-vengeance/ui/sfx";
import { isTableSpeaker, useTableSounds } from "@/games/flip-7-vengeance/ui/table-sounds";
import { ACTION_LABEL } from "@/games/flip-7-vengeance/ui/card-face";
import { EMPTY_DRAFT, brutalBonus, choicesFor, openRowOf, swapFirst, type Choice, type Draft } from "@/games/flip-7-vengeance/ui/choices";
import { FirstPickNote, PickDialog } from "@/games/flip-7-vengeance/ui/pick-dialog";
import { PlayerRow, warningFor } from "@/games/flip-7-vengeance/ui/player-row";
import { SoundIcon } from "@/games/flip-7-vengeance/ui/sound-icon";
import { CardFlights, TablePiles } from "@/games/flip-7-vengeance/ui/table-motion";
import { isDealing } from "@/games/flip-7-vengeance/ui/staging";
import { useServerClock, useStagedTable } from "@/games/flip-7-vengeance/ui/use-staged-table";
import { Flip7Toast } from "@/games/flip-7-vengeance/ui/flip7-notice";

/**
 * Flip 7: Vengeance phone controller (docs/05 Fase 2-3, docs/03 §1 "Layar HP"). Every card is public (docs/04 §3),
 * so each player has exactly one row on the table. Tapping a player opens their row in a modal, and one more tap (a
 * card, or the row's button) sends the whole choice; Swap's first card closes the modal so the second player is tapped
 * next. With a TV connected the table is on the TV: the phone keeps only the viewer's row, and the modal lists the
 * players first. HIT and STAY stick to the bottom.
 * Design Read: MVP utility screen for a party game, dial ENERGY 2 / RHYTHM 1 / MOTION 1 (one accent on
 * danger/bust, no section variety needed for a single always-visible screen, hover/active states only).
 */

interface ViewPayload { stateVersion: number; public: Flip7PublicState; meId: string | null; isHost: boolean; tvConnected?: boolean; serverNow?: number; standIns?: string[] }
interface ApiPayload { data?: ViewPayload & Record<string, unknown>; error?: { message?: string; code?: string } }

const POLL_MS = 1500;

export default function Flip7OnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const [view, setView] = useState<ViewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showHostMenu, setShowHostMenu] = useState(false);
  const [restartConfirm, setRestartConfirm] = useState(false);
  const router = useRouter();
  const [drafted, setDrafted] = useState<{ version: number; draft: Draft } | null>(null);
  const versionRef = useRef(0);
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const clock = useServerClock();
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
      const sentAt = Date.now();
      const response = await fetch(`/api/sessions/${sessionId}/view`);
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Permainan belum dapat dimuat."); return; }
      clock.sample(payload.data.serverNow, sentAt);
      apply(payload.data);
    } catch {
      setError("Tidak bisa terhubung ke permainan. Memeriksa ulang...");
    }
  }, [sessionId, apply, clock]);

  // Room events deliver another player's move at once; the poll stays for networks that block streaming.
  useRoomEvents(roomCode, load);

  // A game over without a winner is the host ending the round early: take every phone back to the lobby. (The /dev
  // bench has no lobby to go to.)
  const stoppedByHost = view?.public.phase === "GAME_OVER" && view.public.winnerId === null;
  useEffect(() => {
    if (stoppedByHost && roomCode !== "DEV") router.push(`/room/${roomCode}`);
  }, [stoppedByHost, roomCode, router]);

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
      if (!response.ok || !payload.data) {
        // The table moved first (the automatic HIT, or another phone): show it instead of an error.
        if (payload.error?.code === "version_conflict") void load();
        else setError(payload.error?.message ?? "Aksi belum tersimpan.");
        return;
      }
      // The answer already holds the new view: show the drawn card now instead of fetching it again.
      apply(payload.data);
    } catch {
      setError("Aksi belum terkirim. Periksa koneksi, lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }, [sessionId, apply, load]);

  // What the screen shows lags the server by the length of the animation on it.
  const speaker = isTableSpeaker({ mode: "phone", tvConnected: view?.tvConnected, isHost: view?.isHost });
  const frame = useStagedTable(sessionId, view?.public ?? null, clock.now, speaker);
  useTableSounds(frame?.pub ?? null, { mode: "phone", viewerId: view?.meId ?? null, tvConnected: view?.tvConnected, isHost: view?.isHost });

  // The server HITs for a turn with no number card or with The Zero when someone asks after the delay, so ask right then.
  const hitAt = view ? serverTurnAt(view.public) : null;
  useEffect(() => {
    if (hitAt === null) return;
    const timer = window.setTimeout(() => void load(), Math.max(0, hitAt - clock.now()) + 80);
    return () => window.clearTimeout(timer);
  }, [hitAt, load, clock]);

  useEffect(() => preloadAssets(), []);

  // The play route adds no theme wrapper, so every state of this screen carries `f7v-theme` itself.
  if (!view || !frame) return <div className="f7v-screen f7v-theme">{error
    ? <StatusScreen full title="Permainan belum terbuka" text={error}><a className="st-button" href={`/room/${roomCode}`}>Kembali ke lobi</a></StatusScreen>
    : <LoadingScreen icon="flip-7-vengeance" title="Menyiapkan meja…" back={{ href: `/room/${roomCode}`, label: "Kembali ke lobi" }} />}</div>;

  const { meId, isHost, tvConnected } = view;
  const pub = frame.pub;
  const moving = frame.running;
  const me = pub.players.find((player) => player.id === meId) ?? null;
  const current = pub.players[pub.currentPlayerIndex];
  const myTurn = pub.phase === "DRAWING" && me !== null && current?.id === meId && me.status === "ACTIVE";
  const pending = pub.pendingAction;
  const brutalChoice = pub.pendingBrutalFlip7;
  const iAmActor = pending !== null && pending.actorId === meId;
  const iAmBrutalChooser = brutalChoice !== null && brutalChoice.playerId === meId;
  const mine = iAmActor || iAmBrutalChooser;
  const picking = mine && !moving;
  const myNumbers = me?.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER") ?? [];
  const canAct = myTurn && !busy && !moving;
  // The server HITs for a Zero holder, so neither button invites a press.
  const zeroLocked = hasZeroLock(myNumbers);
  const nameOf = (playerId: string) => (playerId === meId ? "Kamu" : (pub.players.find((player) => player.id === playerId)?.name ?? "Pemain"));

  // A selection belongs to the state it was made on: once the table moves, it is gone.
  const draft = drafted?.version === view.stateVersion ? drafted.draft : EMPTY_DRAFT;
  // Choosing again also brings back a modal that was put away with "Lihat meja".
  const setDraft = (next: Draft) => { setDrafted({ version: view.stateVersion, draft: next }); setClosedAt(null); };
  const choices = moving ? [] : choicesFor(pub, meId, draft);
  const first = moving ? null : swapFirst(pub, meId, draft);
  const openId = openRowOf(choices);
  const choose = (choice: Choice) => {
    if (choice.action) { void send(choice.action); return; }
    const next = choice.next!;
    // A first Swap card closes the modal, so the second player is picked next.
    setDraft(next.first && next.first.cardId !== draft.first?.cardId ? { ...next, playerId: null } : next);
  };
  const pickTitle = iAmBrutalChooser ? (draft.playerId ? "Flip 7! Ketuk lagi untuk batal." : "Flip 7! Ambil +15, atau ketuk lawan untuk -15.")
    : !pending ? ""
    : first && openId === null ? `Pilih pemain kedua untuk ${ACTION_LABEL[pending.type]}.`
    : pending.step === "CARD" || pending.step === "SECOND_CARD" || choices.some((choice) => choice.cardId) ? `Pilih kartu untuk ${ACTION_LABEL[pending.type]}.`
    : openId ? `Pakai ${ACTION_LABEL[pending.type]}, atau pilih pemain lain.`
    : `Pilih pemain untuk ${ACTION_LABEL[pending.type]}.`;
  const firstNote = first && <FirstPickNote first={first} name={first.playerId === meId ? "kamu" : nameOf(first.playerId)}
    onChange={first.locked ? null : () => setDraft({ playerId: first.playerId, first: null })} />;
  // Closed to look at the table; the next state of the table opens it again.
  const dialogClosed = closedAt === view.stateVersion;
  const numbersOf = (playerId: string) => {
    const player = pub.players.find((other) => other.id === playerId);
    const held = player?.numberCards.flatMap((card) => (card.kind === "NUMBER" ? [card.value] : [])) ?? [];
    const numbers = held.length ? `Angka: ${held.join(" \u00b7 ")}` : "Belum ada angka";
    // Steal, Swap, and Discard can take a Negative Modifier too.
    return player?.modifiers.length ? `${numbers} \u00b7 ${player.modifiers.length} Modifier` : numbers;
  };
  const openPlayer = pub.players.find((player) => player.id === openId);
  const canGoBack = openId !== null && draft.playerId === openId && choices.some((choice) => choice.playerId !== openId);
  const rows = tvConnected && me ? [me] : pub.players;
  // On the table a player is only tapped; their cards (or the one button) show in the modal.
  const tableChoices = tvConnected ? [] : choices.filter((choice) => !choice.cardId && !choice.action);
  // A row the server already fixed cannot be left for the table, only put away.
  const canCloseRow = !tvConnected && openId !== null && !canGoBack;
  // A narrow column would stretch its whole grid row around this sentence, so the grid shows it over the buttons.
  const gridWarning = rows.length >= 4 && me ? warningFor(me) : null;
  const bonus = brutalBonus(pub, meId, draft);

  // Audio unlock only works from a real user gesture, but it must never gate the actual game action behind its
  // own await: a slow/stalled `resume()` (iOS, backgrounded tabs) would otherwise leave HIT doing nothing, and
  // without `busy` held during the wait a double-tap could queue two draws.
  function unlockAndPlay(callback: () => void) {
    void sfx().unlock();
    callback();
  }

  // The pick has been made and its cards are on the way; the table still says "waiting" until they land.
  const banner = frame.busts.length > 0 ? `${nameOf(frame.busts[0]!.playerId)}: angka kembar!`
    : pending && isDealing(frame) ? `${ACTION_LABEL[pending.type]} dijalankan...`
    : mine ? pickTitle
    : brutalChoice ? `${nameOf(brutalChoice.playerId)} mencapai Flip 7, memilih bonus...`
    : pending ? `Menunggu ${nameOf(pending.actorId)} memilih ${pending.step === "CARD" || pending.step === "SECOND_CARD" ? "kartu" : "target"} untuk ${ACTION_LABEL[pending.type]}...`
    : pub.phase === "DRAWING" ? (!myTurn ? `Menunggu giliran ${current?.name ?? "pemain lain"}...` : zeroLocked ? "The Zero: HIT berjalan otomatis." : myNumbers.length === 0 ? "Giliranmu! Belum ada kartu angka, HIT otomatis." : "Giliranmu! HIT atau STAY.")
    : pub.phase === "ROUND_OVER" ? "Ronde selesai. Siapa saja boleh melanjutkan."
    : pub.winnerId ? `${nameOf(pub.winnerId)} menang dengan ${pub.players.find((player) => player.id === pub.winnerId)?.totalScore} poin!` : "Permainan selesai.";

  return <StandIns ids={view.standIns}><div ref={screenRef} className="f7v-screen f7v-theme" onPointerDown={() => { if (!sound.muted && !sound.ready) void sfx().unlock(); }}>
    <header className="f7v-header">
      <div className="f7v-header-title">
        <div className="f7v-header-name"><h1>Flip 7</h1>{pub.brutalMode && <span className="f7v-brutal-tag">Brutal</span>}</div>
        <p className="f7v-sub">Room {roomCode} &middot; <span className="f7v-nowrap">Target <b>{pub.targetScore}</b></span></p>
      </div>
      <NavMenu>
        <button type="button" onClick={() => { sfx().setMuted(!sound.muted); if (sound.muted) void sfx().unlock(); }}><SoundIcon off={sound.muted} />{sound.muted ? "Nyalakan suara" : "Matikan suara"}</button>
        <button type="button" onClick={() => unlockAndPlay(() => setShowRules(true))}>Aturan</button>
        {isHost && <button type="button" onClick={() => setShowHostMenu(true)}>Kontrol host</button>}
      </NavMenu>
    </header>

    {error && <p className="f7v-state f7v-state-error" role="alert">{error}</p>}

    <p className={`f7v-banner${pub.phase === "GAME_OVER" || iAmBrutalChooser ? " f7v-banner-win" : ""}`} role="status">{banner}</p>
    <div className="f7v-table-center">
      <TablePiles pub={pub} size="mini" />
    </div>

    <ul className={`f7v-players${rows.length >= 4 ? " is-grid" : ""}${rows.length >= 7 ? " is-crowded" : ""}`}>
      {rows.map((player) => <PlayerRow key={player.id} pub={pub} player={player} mine={player.id === meId} turn={pub.phase === "DRAWING" && !pending && current?.id === player.id}
        picking={picking && !tvConnected} choices={tableChoices.filter((choice) => choice.playerId === player.id)} onSelect={choose}
        aimed={iAmBrutalChooser ? draft.playerId === player.id : undefined}
        pickedId={first?.card.id} busy={busy} motion={frame} />)}
    </ul>

    {/* With a TV the other rows are not on the phone, so the Brutal opponents are listed here. */}
    {tvConnected && iAmBrutalChooser && <ul className="f7v-choice-list">
      {choices.map((choice) => <li key={choice.id}><button type="button" className="f7v-choice-item" aria-pressed={draft.playerId === choice.playerId} onClick={() => choose(choice)}>
        {nameOf(choice.playerId)}
        <small>{numbersOf(choice.playerId)}</small>
      </button></li>)}
    </ul>}

    {picking && !iAmBrutalChooser && !dialogClosed && (tvConnected || openPlayer) && <PickDialog title={pickTitle} openId={openId} onBack={canGoBack ? () => setDraft({ ...draft, playerId: null }) : null}
      onClose={tvConnected || canCloseRow ? () => setClosedAt(view.stateVersion) : null}>
      {error && <p className="f7v-state f7v-state-error" role="alert">{error}</p>}
      {firstNote}
      {openPlayer
        ? <ul className="f7v-players"><PlayerRow key={openPlayer.id} pub={pub} player={openPlayer} mine={openPlayer.id === meId} turn={false} picking
          choices={choices.filter((choice) => choice.playerId === openPlayer.id)} onSelect={choose} pickedId={first?.card.id} busy={busy} /></ul>
        : <ul className="f7v-choice-list">
          {choices.map((choice) => <li key={choice.id}><button type="button" className="f7v-choice-item" onClick={() => choose(choice)}>
            {nameOf(choice.playerId)}
            <small>{numbersOf(choice.playerId)}</small>
          </button></li>)}
        </ul>}
    </PickDialog>}

    {/* A finished game (someone reached the target) returns to the lobby by itself, like the other games. */}
    {pub.phase === "GAME_OVER" && !stoppedByHost && <AutoReturnNotice onReturn={() => router.push(`/room/${roomCode}`)} />}

    {pub.phase !== "GAME_OVER" && <div className="f7v-action-bar">
      {!tvConnected && firstNote}
      {picking && dialogClosed && <GameButton wide variant="primary" onClick={() => setClosedAt(null)}>Pilih sasaran</GameButton>}
      {gridWarning && <p className="f7v-mini-warning f7v-bar-warning" role="status">{gridWarning}</p>}
      {pub.phase === "ROUND_OVER" ? <GameButton wide variant="primary" disabled={busy || moving} onClick={() => void send({ type: "next-round" })}>Ronde Berikutnya</GameButton>
        : bonus ? <GameButton wide variant="primary" disabled={busy || moving} onClick={(event) => { if (event.detail <= 1) void send(bonus.action); }}>{bonus.label}</GameButton>
        : <div className="f7v-action-pair">
          <GameButton wide variant="primary" disabled={!canAct || zeroLocked} onClick={() => unlockAndPlay(() => void send({ type: "hit" }))}>HIT</GameButton>
          <GameButton wide className="f7v-stay" disabled={!canAct || !canStay(myNumbers)} onClick={() => void send({ type: "stay" })}>STAY</GameButton>
        </div>}
    </div>}

    <Flip7Toast pub={pub} />

    <CardFlights frame={frame} scope={screenRef} now={clock.now} size="mini" follow={!tvConnected} />

    {showRules && <RulesSheet onClose={() => setShowRules(false)} />}

    {showHostMenu && <div className="f7v-sheet-backdrop" onClick={() => { setShowHostMenu(false); setRestartConfirm(false); }}>
      <section className="f7v-sheet" role="dialog" aria-modal="true" aria-label="Kontrol host" onClick={(event) => event.stopPropagation()}>
        <header className="f7v-sheet-head"><b>Kontrol Host</b><button type="button" onClick={() => { setShowHostMenu(false); setRestartConfirm(false); }} aria-label="Tutup menu host">&times;</button></header>
        {!restartConfirm
          ? <GameButton wide variant="secondary" onClick={() => setRestartConfirm(true)}>Kembali ke lobi</GameButton>
          : <div className="f7v-actions">
            <p className="f7v-state">Yakin ingin menghentikan permainan ini dan mengembalikan semua pemain ke lobi?</p>
            <GameButton wide disabled={busy} onClick={() => { setRestartConfirm(false); setShowHostMenu(false); void send({ type: "restart-game" }); }}>Ya, ke lobi</GameButton>
            <GameButton wide variant="secondary" onClick={() => setRestartConfirm(false)}>Batal</GameButton>
          </div>}
      </section>
    </div>}
  </div></StandIns>;
}
