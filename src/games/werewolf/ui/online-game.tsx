"use client";

import "./werewolf.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CatalogLink } from "@/components/site/catalog-link";
import { ConnectionNote, SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import type { ClassicRole } from "@/games/werewolf/contract";
import { FakeTap } from "@/games/werewolf/ui/fake-tap";
import { FACTION_LABELS, isNightPhase, PHASE_LABELS, roleName, type WerewolfSnapshot } from "@/games/werewolf/ui/labels";
import { NightActionPanel } from "@/games/werewolf/ui/night-actions";
import { HunterShot } from "@/games/werewolf/ui/hunter-shot";
import { RoleCard } from "@/games/werewolf/ui/role-card";
import { SoundToggle } from "@/games/werewolf/ui/sound-toggle";
import { TAP_COOLDOWN_MS } from "@/games/werewolf/ui/use-cooldown";
import { formatSeconds, useCountdown, useElapsed } from "@/games/werewolf/ui/use-countdown";
import { useNarration } from "@/games/werewolf/ui/use-narration";
import { abstainLast } from "@/games/werewolf/ui/vote-order";
import { useRoomEvents, type RoomEventStatus } from "@/lib/realtime/use-room-events";

/**
 * Dev sandbox hook-up (`/dev/werewolf`): the screen shows `snapshot` and sends actions to `perform` instead of
 * talking to the server. `perform` returns the rule error, or null when the action went through.
 */
export interface DevBridge {
  snapshot: WerewolfSnapshot | null;
  perform: (action: Record<string, unknown>) => string | null;
}

/** Werewolf Classic screen for Online Room. All state comes from the server's per-player view. */
export default function WerewolfOnlineGame({ roomCode, sessionId, dev }: { roomCode: string; sessionId: string; dev?: DevBridge }) {
  const router = useRouter();
  const [fetched, setSnapshot] = useState<WerewolfSnapshot | null>(null);
  const snapshot = dev ? dev.snapshot : fetched;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [connection, setConnection] = useState("Menghubungkan…");

  const load = useCallback(async () => {
    if (dev) return;
    try {
      const response = await fetch(`/api/sessions/${sessionId}/view`, { cache: "no-store" });
      const payload = await response.json() as { data?: Omit<WerewolfSnapshot, "receivedAt">; error?: { message?: string } };
      if (!response.ok || !payload.data) {
        setError(payload.error?.message ?? "Permainan belum dapat dimuat.");
        return;
      }
      setSnapshot({ ...payload.data, receivedAt: Date.now() });
      setConnection("Terhubung");
    } catch {
      setConnection("Menyambungkan ulang…");
    }
  }, [sessionId, dev]);

  useEffect(() => {
    if (dev) return;
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), 8000);
    return () => { window.clearTimeout(first); window.clearInterval(poll); };
  }, [load, dev]);

  const onEventStatus = useCallback((status: RoomEventStatus) => setConnection(status === "live" ? "Terhubung" : status === "connecting" ? "Menghubungkan…" : "Menyambungkan ulang…"), []);
  useRoomEvents(snapshot && !dev ? roomCode : null, load, onEventStatus);

  // Refetch right after the server deadline so the phase advances (server time, not the browser's).
  const deadlineAt = snapshot?.public.phaseDeadlineAt ?? null;
  const skew = snapshot ? snapshot.serverNow - snapshot.receivedAt : 0;
  useEffect(() => {
    if (!deadlineAt || dev) return;
    const wait = Math.max(0, Date.parse(deadlineAt) - skew - Date.now()) + 400;
    const timer = window.setTimeout(() => void load(), wait);
    // Past the deadline the phase may still be running on (a holder's overtime): keep asking until it moves on.
    const overdue = window.setInterval(() => { if (Date.now() + skew > Date.parse(deadlineAt) + 400) void load(); }, 2000);
    return () => { window.clearTimeout(timer); window.clearInterval(overdue); };
  }, [deadlineAt, skew, load, dev]);

  const secondsLeft = useCountdown(deadlineAt, snapshot?.serverNow ?? 0, snapshot?.receivedAt ?? 0);
  /** Seconds past the shared countdown; only meaningful on the screen of the player whose turn it is. */
  const overtimeSeconds = useElapsed(deadlineAt, snapshot?.serverNow ?? 0, snapshot?.receivedAt ?? 0);
  // The narrator speaks first; the players' own countdown only starts once the voice is done.
  const narratorLeft = useCountdown(snapshot?.public.actionStartsAt ?? null, snapshot?.serverNow ?? 0, snapshot?.receivedAt ?? 0);
  const narratorSpeaking = narratorLeft !== null && narratorLeft > 0;
  const narration = useNarration(snapshot?.public ?? null, sessionId, Boolean(snapshot?.you.isHost && !snapshot.tvConnected), secondsLeft);

  /** The Apprentice Seer's one-time "you inherited the Seer's power" card (remembered per game on this device). */
  const [inheritanceSeen, setInheritanceSeen] = useState(() => inheritanceRemembered(sessionId));
  const performing = useRef(false);

  // Once a role's result has sat on screen for a few seconds, drop back into Fake Tap early: the server's own turn
  // window often runs much longer than the player's actual decision, and that idle gap is what gives a real turn
  // away. Reset whenever a new role's turn starts (during render, not an effect, so the next result gets its own
  // few seconds without an extra render in between: https://react.dev/learn/you-might-not-need-an-effect).
  const [actedEarly, setActedEarly] = useState(false);
  const onResultSettled = useCallback(() => setActedEarly(true), []);
  const activeNightRole = snapshot?.public.activeNightRole;
  const [seenNightRole, setSeenNightRole] = useState(activeNightRole);
  if (activeNightRole !== seenNightRole) {
    setSeenNightRole(activeNightRole);
    setActedEarly(false);
  }

  async function perform(action: Record<string, unknown>) {
    // A second click while one action is in flight (or just finished) is ignored.
    if (!snapshot || performing.current) return;
    performing.current = true;
    setBusy(true);
    setError("");
    if (dev) {
      setError(dev.perform(action) ?? "");
      window.setTimeout(() => { performing.current = false; setBusy(false); }, TAP_COOLDOWN_MS);
      return;
    }
    try {
      const response = await fetch(`/api/sessions/${sessionId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion: snapshot.stateVersion, action }) });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) setError(payload.error?.message ?? "Aksi belum tersimpan.");
    } catch {
      setError("Aksi belum tersimpan. Periksa koneksi.");
    } finally {
      await load();
      // Keep the buttons locked a moment after the answer, so actions cannot be fired back to back.
      window.setTimeout(() => { performing.current = false; setBusy(false); }, TAP_COOLDOWN_MS);
    }
  }

  function forceAdvance() {
    if (window.confirm("Paksa lanjut? Pemain yang belum beraksi dianggap AFK.")) void perform({ type: "force-advance" });
  }

  const view = snapshot;
  const phase = view?.public.phase;
  const night = phase ? isNightPhase(phase) : false;
  /** The Hunter's own screen for the last shot (a dedicated view instead of the generic eliminated card). */
  const hunterTurn = phase === "HUNTER_REVENGE" && view?.public.hunterId === view?.you.playerId;
  const lastLog = view?.public.log.at(-1);
  const me = view?.public.players.find((player) => player.id === view.you.playerId);
  /** How many tiles the real night picker shows (everyone alive but me); the Fake Tap grid copies it. */
  const targetCount = view ? view.public.players.filter((player) => player.alive && player.id !== view.you.playerId).length : 0;
  /** This player's stable position in the roster, so Fake Tap can assign a different activity per seat. */
  const seatIndex = view ? view.public.players.findIndex((player) => player.id === view.you.playerId) : 0;
  const nameOf = (id: string | null | undefined) => view?.public.players.find((player) => player.id === id)?.name ?? "—";

  return <main className={`page-shell werewolf-theme${night && view?.you.alive ? " ww-is-night" : ""}`}>
    <SiteHeader icon="werewolf"><ConnectionNote label={connection} /></SiteHeader>
    <section className="ww-game">
      <div className="ww-topline">
        <span className="topline-links"><button type="button" className="text-button" onClick={() => router.push(`/room/${roomCode}`)}>← Lobi</button><span aria-hidden="true">{"\u00b7"}</span><CatalogLink /></span>
        <span>ROOM {roomCode}{view ? ` · ${view.public.dayNumber > 0 ? `HARI ${view.public.dayNumber}` : `MALAM ${Math.max(1, view.public.nightNumber)}`}` : ""}</span>
      </div>

      {!view || !phase ? <div className="ww-panel"><span className="section-kicker">MEMUAT</span><h2>Menyiapkan desa…</h2>{error && <p className="ww-alert" role="alert">{error}</p>}</div> : <>
        {phase !== "GAME_OVER" && <header className="ww-phase">
          <span className="section-kicker">{PHASE_LABELS[phase]}{view.public.activeNightRole && phase === "NIGHT_TURN" && ((view.you.isMyTurn && !actedEarly) || !view.you.alive) ? ` · ${roleName(view.public.activeNightRole)}` : ""}</span>
          {secondsLeft !== null && (narratorSpeaking
            ? <span className="ww-timer ww-timer-wait" role="status">Narator berbicara…</span>
            : view.you.isMyTurn && !actedEarly && phase === "NIGHT_TURN" && overtimeSeconds > 0
              ? <time className="ww-timer ww-timer-over" aria-label={`Waktu habis, lewat ${overtimeSeconds} detik`}>+{formatSeconds(overtimeSeconds)}</time>
              : <time className="ww-timer" aria-label={`Sisa waktu ${secondsLeft} detik`}>{formatSeconds(secondsLeft)}</time>)}
        </header>}

        {view.notices.map((notice) => <p key={notice} className="ww-notice" role="status">{notice}</p>)}

        {phase === "ROLE_REVEAL" && <div className="ww-panel ww-center">
          <RoleCard role={view.you.role} />
          <KnownTeam view={view} nameOf={nameOf} />
          <button type="button" className="ww-button ww-primary" disabled={busy || view.you.ready} onClick={() => void perform({ type: "ready" })}>{view.you.ready ? "Menunggu pemain lain…" : "Saya siap"}</button>
          <p className="ww-muted">{view.public.readyPlayerIds.length}/{view.public.players.length} pemain siap</p>
        </div>}

        {night && (!view.you.alive ? <DeadView view={view} nameOf={nameOf} /> : <div className="ww-night-stage">
          {view.you.role === "APPRENTICE_SEER" && view.seerAlive === false && !inheritanceSeen && <InheritanceCard onDismiss={() => { setInheritanceSeen(true); rememberInheritance(sessionId); }} />}
          {view.you.isMyTurn && !actedEarly
            ? <div key={`turn-${view.public.activeNightRole}`} className="ww-panel ww-fade"><span className="ww-your-turn">GILIRANMU</span><NightActionPanel view={view} busy={busy} perform={perform} onResultSettled={onResultSettled} /></div>
            // Re-keyed on the night number too: the activity is chosen once in state at mount, so without this a
            // night where the alive count (targetCount) happens not to change would never see it move on.
            : <div key="fake" className="ww-fade"><FakeTap key={`${targetCount}-${view.public.nightNumber}`} size={targetCount} seatIndex={seatIndex} nightNumber={view.public.nightNumber} /></div>}
        </div>)}

        {hunterTurn && <HunterShot
          meId={view.you.playerId}
          targets={view.public.players.filter((player) => player.alive && player.id !== view.you.playerId)}
          votes={view.public.log.at(-1)?.type === "EXECUTION" ? view.public.lastVoteReveal : null}
          nightResult={lastLog?.type === "DAWN" ? (lastLog.deadPlayerIds.length === 0 ? "Tidak ada korban semalam." : `Korban semalam: ${lastLog.deadPlayerIds.map(nameOf).join(", ")}.`) : null}
          nameOf={nameOf}
          busy={busy}
          onShoot={(targetId) => perform({ type: "hunter-shot", targetId })}
          secondsLeft={secondsLeft}
          windowSeconds={view.public.phaseDeadlineAt && view.public.actionStartsAt ? Math.max(1, (Date.parse(view.public.phaseDeadlineAt) - Date.parse(view.public.actionStartsAt)) / 1000) : null}
          speaking={narratorSpeaking}
        />}

        {!hunterTurn && !night && phase !== "ROLE_REVEAL" && phase !== "GAME_OVER" && <div className="ww-panel">
          {!view.you.alive && <DeadView view={view} nameOf={nameOf} />}
          <DayAnnouncement view={view} nameOf={nameOf} />
          {phase === "HUNTER_REVENGE" && <h2>Sang Pemburu sedang membidik…</h2>}
          {phase === "DAY_DISCUSSION" && <>
            <h2>Diskusikan secara langsung</h2>
            <p className="ww-muted">Bicarakan siapa yang mencurigakan. Voting dimulai saat waktu habis atau mayoritas setuju melewati diskusi.</p>
            {view.you.alive && <button type="button" className="ww-button" disabled={busy || view.public.skipDiscussionIds.includes(view.you.playerId)} onClick={() => void perform({ type: "skip-discussion" })}>Lewati diskusi ({view.public.skipDiscussionIds.length}/{view.public.players.filter((player) => player.alive).length})</button>}
          </>}
          {phase === "TIE_DEFENSE" && <><h2>Pembelaan kandidat seri</h2><p className="ww-muted">{view.public.tiedPlayerIds.map(nameOf).join(", ")} punya waktu untuk membela diri sebelum voting ulang.</p></>}
          {(phase === "OPEN_VOTING" || phase === "TIE_REVOTE") && <Voting view={view} busy={busy} perform={perform} nameOf={nameOf} />}
        </div>}

        {phase === "GAME_OVER" && <GameOver view={view} nameOf={nameOf} onLobby={() => router.push(`/room/${roomCode}`)} />}

        {view.you.alive && phase !== "ROLE_REVEAL" && phase !== "GAME_OVER" && <MyCardPanel><RoleCard role={view.you.role} initiallyOpen /><KnownTeam view={view} nameOf={nameOf} /></MyCardPanel>}

        {error && <p className="ww-alert" role="alert">{error}</p>}

        {view.you.isHost && phase !== "GAME_OVER" && <div className="ww-host">
          <span className="section-kicker">KONTROL HOST</span>
          {view.tvConnected && <span className="ww-muted">Suara moderator diputar di layar TV.</span>}
          {narration.isAudioDevice && <SoundToggle enabled={narration.enabled} onEnable={() => void narration.enable()} onDisable={narration.disable} />}
          <button type="button" className="ww-button" disabled={busy} onClick={forceAdvance}>Paksa lanjut</button>
        </div>}
        {me && !me.canVote && me.alive && <p className="ww-notice">Hak voting kamu dicabut untuk putaran ini karena AFK.</p>}
      </>}
    </section>
    <SiteFooter left="WEREWOLF · ONLINE" right="Suara moderator: Microsoft Edge Neural (cadangan: suara browser)" />
  </main>;
}

type ViewProps = { view: WerewolfSnapshot; nameOf: (id: string | null | undefined) => string };

function KnownTeam({ view, nameOf }: ViewProps) {
  const team = Object.entries(view.knownRoles).filter(([id]) => id !== view.you.playerId);
  const lovers = view.lovers?.filter((id) => id !== view.you.playerId);
  if (team.length === 0 && !lovers?.length) return null;
  return <div className="ww-team">
    {team.length > 0 && <p>Kamu mengenali: {team.map(([id, role]) => `${nameOf(id)} (${roleName(role as ClassicRole)})`).join(", ")}</p>}
    {view.lovers && <p>Sepasang kekasih: {view.lovers.map(nameOf).join(" & ")}</p>}
  </div>;
}

function DeadView({ view, nameOf }: ViewProps) {
  const spectator = Object.keys(view.knownRoles).length > 1;
  return <div className="ww-panel ww-dead" role="status">
    <span className="section-kicker">KAMU TELAH TERELIMINASI</span>
    <p className="ww-muted">Kamu tidak dapat beraksi di malam hari atau memilih di siang hari. Tetap diam dan ikuti permainan.</p>
    {spectator && <ul className="ww-role-list">{Object.entries(view.knownRoles).map(([id, role]) => <li key={id}><span>{nameOf(id)}</span><strong>{roleName(role as ClassicRole)}</strong></li>)}</ul>}
  </div>;
}

function DayAnnouncement({ view, nameOf }: ViewProps) {
  const last = view.public.log.at(-1);
  const reveal = view.public.lastVoteReveal;
  return <>
    {last?.type === "DAWN" && <p className="ww-result">{last.deadPlayerIds.length === 0 ? "Tidak ada korban semalam." : `Korban semalam: ${last.deadPlayerIds.map(nameOf).join(", ")}.`}</p>}
    {last?.type === "PRINCE" && <p className="ww-result is-prince">{nameOf(last.playerId)} ternyata seorang Pangeran — eksekusi dibatalkan!</p>}
    {last?.type === "HUNTER" && <p className="ww-result">Pemburu menembak {nameOf(last.targetId)}.</p>}
    {reveal && reveal.length > 0 && (view.public.phase === "TIE_DEFENSE" || view.public.phase === "NIGHT_INTRO" || view.public.phase === "HUNTER_REVENGE") && <VoteMatrix reveal={reveal} nameOf={nameOf} />}
  </>;
}

function VoteMatrix({ reveal, nameOf }: { reveal: NonNullable<WerewolfSnapshot["public"]["lastVoteReveal"]>; nameOf: ViewProps["nameOf"] }) {
  return <ul className="ww-matrix" aria-label="Hasil voting terbuka">{abstainLast(reveal).map((vote) => <li key={vote.voterId} className={vote.targetId ? undefined : "is-abstain"}><span>{nameOf(vote.voterId)}</span><span aria-hidden="true">→</span><strong>{vote.targetId ? nameOf(vote.targetId) : "tidak memilih"}</strong>{vote.weight > 1 && <small>×{vote.weight}</small>}</li>)}</ul>;
}

/**
 * The Troublemaker's once-per-game ability, shown only to them during the first vote of a day: it calls a second vote
 * that is played the same day after this execution. A second press confirms it, so a stray tap cannot spend it.
 */
function inheritanceKey(sessionId: string) { return `pq-ww-inherit-${sessionId}`; }
function inheritanceRemembered(sessionId: string) {
  try { return window.sessionStorage.getItem(inheritanceKey(sessionId)) === "1"; } catch { return false; }
}
function rememberInheritance(sessionId: string) {
  try { window.sessionStorage.setItem(inheritanceKey(sessionId), "1"); } catch { /* the card simply shows again after a reload */ }
}

/** Private to the Apprentice Seer: shown once, on the first night after the Seer has fallen. */
function InheritanceCard({ onDismiss }: { onDismiss: () => void }) {
  return <section className="ww-inherit" role="status" aria-label="Warisan mata batin aktif">
    <span className="ww-inherit-badge">SEER (PEWARIS)</span>
    <h2>WARISAN MATA BATIN AKTIF</h2>
    <p>Seer utama telah gugur. Mulai malam ini, kamu resmi mengambil alih peran Seer dan dapat menerawang satu pemain setiap malam.</p>
    <button type="button" className="ww-button" onClick={onDismiss}>Mengerti</button>
  </section>;
}

function SecondVote({ view, busy, perform }: Pick<ViewProps, "view"> & { busy: boolean; perform: (action: Record<string, unknown>) => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  if (!view.troublemaker || !view.you.alive) return null;
  if (view.public.secondVoteQueued) return <p className="ww-result is-prince" role="status">Voting kedua sudah kamu panggil: dimainkan setelah eksekusi ini.</p>;
  if (!view.troublemaker.available) return <p className="ww-muted">Kemampuan voting keduamu sudah terpakai.</p>;
  return <div className="ww-second-vote">
    <p className="ww-muted">Kemampuan Troublemaker (sekali dalam permainan): panggil voting kedua yang dimainkan hari ini setelah eksekusi pertama, sehingga dua pemain bisa tereliminasi dalam sehari. Kamu tidak memilih target di sini; seluruh desa yang memilih.</p>
    <button type="button" className={`ww-button ww-lock${confirming ? " is-confirming" : ""}`} disabled={busy} onClick={() => { if (confirming) { setConfirming(false); void perform({ type: "second-vote" }); } else setConfirming(true); }}>{confirming ? "Tekan lagi untuk memastikan" : "Pakai voting kedua"}</button>
    {confirming && <button type="button" className="ww-button" onClick={() => setConfirming(false)}>Batal</button>}
  </div>;
}

function Voting({ view, busy, perform, nameOf }: ViewProps & { busy: boolean; perform: (action: Record<string, unknown>) => Promise<void> }) {
  const revote = view.public.phase === "TIE_REVOTE";
  const candidates = view.public.players.filter((player) => player.alive && player.id !== view.you.playerId && (!revote || view.public.tiedPlayerIds.includes(player.id)));
  const eligible = view.public.players.filter((player) => player.alive && player.canVote);
  const canVote = view.you.alive && view.you.canVote;
  return <>
    <h2>{revote ? "Voting ulang" : "Pilih yang akan dieksekusi"}</h2>
    <p className="ww-muted">Pilihan tersembunyi sampai semua memilih, lalu dibuka bersamaan.</p>
    {canVote && <div className="ww-targets">
      {candidates.map((player) => <button key={player.id} type="button" className={`ww-target${view.you.myVote === player.id ? " is-selected" : ""}`} aria-pressed={view.you.myVote === player.id} disabled={busy} onClick={() => void perform({ type: "vote", targetId: player.id })}>{player.name}</button>)}
    </div>}
    {!revote && <SecondVote view={view} busy={busy} perform={perform} />}
    {canVote && <button type="button" className={`ww-target ww-abstain${view.you.myVote === null ? " is-selected" : ""}`} aria-pressed={view.you.myVote === null} disabled={busy} onClick={() => void perform({ type: "vote", targetId: null })}>Tidak memilih</button>}
    <ul className="ww-voted" aria-label="Status voting">{eligible.map((player) => <li key={player.id} className={view.public.votedPlayerIds.includes(player.id) ? "is-voted" : ""}>{view.public.votedPlayerIds.includes(player.id) ? "✓" : "…"} {nameOf(player.id)}</li>)}</ul>
  </>;
}

function GameOver({ view, nameOf, onLobby }: ViewProps & { onLobby: () => void }) {
  const winner = view.public.winner;
  const roles = view.public.finalRoles ?? {};
  const faction = winner?.faction;
  const tone = faction === "VILLAGER" ? "village" : faction === "WEREWOLF" ? "werewolf" : "neutral";
  return <div className="ww-game-over">
    <section className={`ww-victory ww-victory-${tone}`}>
      <span className="section-kicker">PERMAINAN SELESAI</span>
      <h2>{winner ? `${FACTION_LABELS[winner.faction]} menang!` : "Permainan selesai"}</h2>
      <p>{view.public.winReason}</p>
      {winner && <div className="ww-winners"><span>Pemenang:</span>{view.public.players.filter((player) => winner.playerIds.includes(player.id)).map((player) => <span className="ww-winner-pill" key={player.id}>{"\uD83C\uDFC6"} {player.name}</span>)}</div>}
    </section>
    <div className="ww-summary-grid">
      <section className="ww-summary-card ww-identity">
        <header><span className="section-kicker">IDENTITAS SEMUA PEMAIN</span><span className="ww-count-badge">{view.public.players.length} pemain</span></header>
        <ul className="ww-role-list">{view.public.players.map((player) => {
          const role = roles[player.id] as ClassicRole | undefined;
          const original = view.public.originalRoles?.[player.id] as ClassicRole | undefined;
          const winning = winner?.playerIds.includes(player.id);
          const roleTone = role && ["WEREWOLF", "ALPHA_WOLF", "DIRE_WOLF", "LONE_WOLF", "DREAM_WOLF"].includes(role) ? "is-wolf" : role && ["TANNER", "VAMPIRE"].includes(role) ? "is-neutral" : "is-village";
          return <li key={player.id} className={`ww-player-card${player.alive ? "" : " is-eliminated"}`}>
            <div className="ww-player-info"><span className="ww-avatar">{player.name.slice(0, 1).toLocaleUpperCase("id-ID")}</span><span className="ww-player-name">{player.name}<small className={player.alive ? "is-alive" : "is-dead"}>{player.alive ? "Bertahan hidup" : "Gugur \u2020"}</small></span></div>
            <span className="ww-player-role"><strong className={`ww-role-badge ${roleTone}`}>{role ? roleName(role) : "\u2014"}{original && original !== role ? ` (awalnya ${roleName(original)})` : ""}</strong>{winning && <small className="ww-win-tag">MENANG</small>}</span>
          </li>;
        })}</ul>
        {view.public.lovers && <p className="ww-muted">Sepasang kekasih: {view.public.lovers.map(nameOf).join(" & ")}</p>}
      </section>
      <div className="ww-summary-side">
        <section className="ww-summary-card"><header><span className="section-kicker">HASIL VOTING TERAKHIR</span><span className="ww-count-badge">HARI {view.public.dayNumber}</span></header>{view.public.lastVoteReveal?.length ? <VoteMatrix reveal={view.public.lastVoteReveal} nameOf={nameOf} /> : <p className="ww-muted">Tidak ada voting.</p>}</section>
        <section className="ww-summary-card"><header><span className="section-kicker">RIWAYAT PERMAINAN</span></header>
          <ol className="ww-timeline" aria-label="Linimasa permainan">{view.public.log.map((entry, index) => <li key={index}>{
            entry.type === "DAWN" ? `Malam ${entry.night}: ${entry.deadPlayerIds.length ? `${entry.deadPlayerIds.map(nameOf).join(", ")} tewas` : "tidak ada korban"}`
              : entry.type === "EXECUTION" ? `Hari ${entry.day}: ${entry.playerId ? `${nameOf(entry.playerId)} dieksekusi` : "tidak ada eksekusi"}`
                : entry.type === "HUNTER" ? `Pemburu ${nameOf(entry.hunterId)} ${entry.targetId ? `menembak ${nameOf(entry.targetId)}` : "tidak menembak"}`
                  : `${nameOf(entry.playerId)} tereliminasi karena AFK`
          }</li>)}</ol>
        </section>
      </div>
    </div>
    <button type="button" className="ww-button ww-primary" onClick={onLobby}>Kembali ke lobi untuk main ulang</button>
  </div>;
}


/**
 * "Kartu role saya" drop-down. It sits at the bottom of the screen, so opening it grows downwards: the page
 * scrolls up to bring the card into view and the card eases open a little at a time instead of popping in.
 * The content stays mounted once opened, so closing and reopening keeps the card where it was.
 */
function MyCardPanel({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bringIntoView = () => panel.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "end" });

  function toggle() {
    if (open) { setOpen(false); return; }
    setMounted(true);
    // Start growing on the next frame (so the closed height is painted first), then follow it with the scroll.
    window.requestAnimationFrame(() => setOpen(true));
    window.setTimeout(bringIntoView, reduced() ? 0 : 120);
  }

  return <section ref={panel} className="ww-mycard">
    <button type="button" className="ww-mycard-toggle" aria-expanded={open} onClick={toggle}>Kartu role saya<span aria-hidden="true">{open ? "▴" : "▾"}</span></button>
    <div className={`ww-mycard-body${open ? " is-open" : ""}`} aria-hidden={!open} inert={!open} onTransitionEnd={() => { if (open) bringIntoView(); }}>
      <div className="ww-mycard-inner">{mounted && children}</div>
    </div>
  </section>;
}
