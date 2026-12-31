"use client";

import { NavMenu } from "@/components/ui/nav-menu";
import { BotTag, StandIns } from "@/components/ui/bot-tag";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import "./nine-lives.css";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AutoReturnNotice } from "@/components/lobby/auto-return-notice";
import { CatalogLink } from "@/components/site/catalog-link";
import { botTurnAt } from "@/games/nine-lives/bot";
import { BUST_LIMIT, turnHeld, type Card, type NineLivesPublicState } from "@/games/nine-lives/contract";
import { totalAfter } from "@/games/nine-lives/deck";
import type { NineLivesPlayerView } from "@/games/nine-lives/server/online";
import { playerColorHex, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import { END_REASONS, finalTitle, TrackBadges } from "@/games/nine-lives/ui/final";
import { TweenNumber } from "@/components/ui/tween-number";
import { EffectBurst, LootScene } from "@/games/nine-lives/ui/fx";
import { sfx, useSfxState } from "@/games/nine-lives/ui/sfx";
import { useHeartbeat, useTableSounds } from "@/games/nine-lives/ui/table-sounds";
import { isOlderSnapshot } from "@/games/nine-lives/ui/fresh-state";
import { CLOCK_WARNING_MS, clockLeftMs, formatClock, secondsUntil, useServerNow } from "@/games/nine-lives/ui/clock";
import { RulesSheet } from "@/games/nine-lives/ui/rules-sheet";
import { BookIcon, type CardDragHandlers, effectName, FAN_POSES, GearIcon, HandCard, microDesc, SoundIcon, TableCard, TrophyIcon, TvIcon } from "@/games/nine-lives/ui/phone-parts";
import { BustPanel, TableSheetBody, turnPill } from "@/games/nine-lives/ui/table-sheet";
import { useRoomEvents, type RoomEventStatus } from "@/lib/realtime/use-room-events";
import { BrandMark } from "@/components/site/site-chrome";

interface ViewResponse extends NineLivesPlayerView {
  standIns?: string[];
  tvConnected?: boolean;
  stateVersion: number;
  status: string;
  serverNow: number;
}
interface ApiPayload { data?: ViewResponse; error?: { message?: string } }

/** "Total akan menjadi X" preview for a card (docs/03 §3.1); computed from the own hand and the public total only. */
export function previewOf(card: Pick<Card, "effect" | "value">, total: number) {
  const next = totalAfter(total, card);
  const zone = totalZone(next);
  return { next, zone, busts: next > BUST_LIMIT, label: next > BUST_LIMIT ? "Kamu akan meledak" : TOTAL_ZONES[zone].label };
}

/**
 * With a TV the table lives on the TV, so a bust or a Curi 9 pick shows on the phone only as one line about you
 * (task 4.8): what you lost or won, or that someone else is up and the story is on the TV.
 */
export function controllerNote(pub: NineLivesPublicState, viewerId: string): { text: string; tone: "loss" | "gain" | "info" } | null {
  const nameOf = (id: string | null) => pub.players.find((player) => player.id === id)?.name ?? "Pemain";
  if (pub.phase === "SUPER_STEAL_SELECT") {
    return pub.activeSuperStealByPlayerId === viewerId ? null : { text: `${nameOf(pub.activeSuperStealByPlayerId)} sedang memilih target Curi 9. Lihat TV.`, tone: "info" };
  }
  const bust = pub.phase === "BUST_ANIMATION" ? pub.lastBust : null;
  if (!bust) return null;
  const gain = bust.stolenScoreCards + bust.sweptDiscardCards;
  const robbed = bust.victimPlayerId === viewerId && bust.stolenScoreCards > 0;
  if (bust.receiverPlayerId === viewerId) return { text: `Kamu dapat +${gain} poin dari ledakan ${nameOf(bust.bustPlayerId)}.`, tone: "gain" };
  if (bust.bustPlayerId === viewerId) return { text: robbed ? `Kamu meledak di ${bust.bustTotal}. ${nameOf(bust.receiverPlayerId)} mencuri ${bust.stolenScoreCards} poinmu.` : `Kamu meledak di ${bust.bustTotal}.`, tone: "loss" };
  if (robbed) return { text: `${nameOf(bust.receiverPlayerId)} mencuri ${bust.stolenScoreCards} poinmu.`, tone: "loss" };
  return { text: `${nameOf(bust.bustPlayerId)} meledak. Lihat TV.`, tone: "info" };
}

/** Nine Lives phone controller (docs/03 §3): mini HUD, turn banner with the chess clock, the hand, and the table panel. */
export default function NineLivesOnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<ViewResponse | null>(null);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const sound = useSfxState();
  const [panel, setPanel] = useState<"none" | "table" | "rules" | "host">("none");
  const [hostConfirm, setHostConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [connection, setConnection] = useState("Menghubungkan…");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/view`, { cache: "no-store" });
      const payload = await response.json() as ApiPayload;
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Permainan belum dapat dimuat."); setConnection("Menyambungkan ulang…"); return; }
      const fresh = payload.data;
      setSnapshot((current) => isOlderSnapshot(fresh, current) ? current : fresh);
      setReceivedAt(Date.now());
      setConnection("Terhubung");
      setError("");
    } catch {
      setConnection("Menyambungkan ulang…");
    }
  }, [sessionId]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), 8000);
    const onFocus = () => void load();
    // Mobile browsers often skip "focus" when a phone is unlocked; visibilitychange catches it.
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearTimeout(first); window.clearInterval(poll); window.removeEventListener("focus", onFocus); document.removeEventListener("visibilitychange", onVisible); };
  }, [load]);
  const onEventStatus = useCallback((status: RoomEventStatus) => setConnection(status === "live" ? "Terhubung" : status === "connecting" ? "Menghubungkan…" : "Menyambungkan ulang…"), []);
  useRoomEvents(snapshot ? roomCode : null, load, onEventStatus);

  const pub = snapshot?.public;
  const now = useServerNow(snapshot?.serverNow ?? null, receivedAt);

  // The server moves timed steps on (clock out, Curi 9 pick, bust pause) when asked: ask right after the deadline.
  const deadlineAt = pub?.phaseDeadlineAt ?? null;
  useEffect(() => {
    if (!deadlineAt || !snapshot) return;
    const wait = Math.max(300, Date.parse(deadlineAt) - snapshot.serverNow + 300);
    const timer = window.setTimeout(() => void load(), Math.min(wait, 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [deadlineAt, snapshot, load]);

  // A bot's turn is played by the server when someone asks, so ask when it is due.
  // A stand-in for an absent player is a bot too, so their turn is asked for at the same pace.
  const standIns = snapshot?.standIns ?? [];
  const botAt = pub ? botTurnAt({ ...pub, players: pub.players.map((player) => standIns.includes(player.id) ? { ...player, bot: true } : player) }) : null;
  useEffect(() => {
    if (botAt === null || !snapshot) return;
    const timer = window.setTimeout(() => void load(), Math.max(300, botAt - snapshot.serverNow + 100));
    return () => window.clearTimeout(timer);
  }, [botAt, snapshot, load]);

  const me = pub?.players.find((player) => player.id === snapshot?.playerId);
  const turnPlayer = pub?.players[pub.currentTurnIndex];
  const nextIsMe = pub?.phase === "PLAYING" && turnPlayer?.id === snapshot?.playerId;
  // During the REVERSE hold the turn is already mine but not open yet.
  const myTurn = nextIsMe && !!snapshot && !turnHeld(pub, now ?? snapshot.serverNow);
  useTableSounds(pub ?? null, { mode: "phone", viewerId: snapshot?.playerId, tvConnected: snapshot?.tvConnected, isHost: snapshot?.isHost, serverNow: snapshot?.serverNow });
  useHeartbeat(pub ?? null, { mode: "phone", tvConnected: snapshot?.tvConnected, isHost: snapshot?.isHost });
  useEffect(() => { if (myTurn) navigator.vibrate?.(80); }, [myTurn]);

  // Keep the screen on during a round: a sleeping phone stops its heartbeat and counts as offline after 45 s (K6).
  const running = Boolean(pub && pub.phase !== "GAME_OVER");
  useEffect(() => {
    if (!running || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((sentinel) => { if (cancelled) void sentinel.release(); else lock = sentinel; }).catch(() => { /* not allowed (battery saver, iframe): fine */ });
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", acquire); void lock?.release(); };
  }, [running]);

  async function perform(action: Record<string, unknown>) {
    if (!snapshot) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/sessions/${sessionId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion: snapshot.stateVersion, action }) });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Aksi belum tersimpan.");
      setSelectedId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Aksi belum tersimpan.");
    } finally {
      setBusy(false);
      await load();
    }
  }

  // Drag a card up onto the drop zone to play it (your turn only). A short move is still a tap.
  const zoneRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ id: string; x: number; y: number; pointerId: number; moved: boolean; over: boolean } | null>(null);
  const skipTap = useRef(false);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; over: boolean } | null>(null);
  const [dropped, setDropped] = useState<string | null>(null);
  const overZone = (x: number, y: number) => {
    const box = zoneRef.current?.getBoundingClientRect();
    return Boolean(box && box.width > 0 && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);
  };
  function dragHandlers(cardId: string): CardDragHandlers {
    return {
      onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
        skipTap.current = false;
        if (!myTurn || busy || dropped || (event.pointerType === "mouse" && event.button !== 0)) return;
        dragStart.current = { id: cardId, x: event.clientX, y: event.clientY, pointerId: event.pointerId, moved: false, over: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event) => {
        const start = dragStart.current;
        if (!start || start.pointerId !== event.pointerId) return;
        const x = event.clientX - start.x;
        const y = event.clientY - start.y;
        if (!start.moved && Math.hypot(x, y) < 10) return;
        if (!start.moved) { start.moved = true; setSelectedId(start.id); }
        const over = overZone(event.clientX, event.clientY);
        if (over && !start.over) navigator.vibrate?.(25);
        start.over = over;
        setDrag({ id: start.id, x, y, over });
      },
      onPointerUp: (event) => {
        const start = dragStart.current;
        if (!start || start.pointerId !== event.pointerId) return;
        dragStart.current = null;
        if (!start.moved) return;
        skipTap.current = true;
        if (overZone(event.clientX, event.clientY) && myTurn && !busy) {
          setDropped(start.id);
          void perform({ type: "play-card", cardId: start.id }).finally(() => { setDropped(null); setDrag(null); });
        } else setDrag(null);
      },
      onPointerCancel: () => { dragStart.current = null; setDrag(null); },
    };
  }

  /** First tap previews a card; a second tap on the same card plays it (on your turn). */
  function tapCard(cardId: string) {
    if (skipTap.current) { skipTap.current = false; return; }
    if (cardId !== selectedId) { setSelectedId(cardId); sfx().play("select"); return; }
    if (myTurn && !busy) void perform({ type: "play-card", cardId });
    else setSelectedId(null);
  }

  const hand = snapshot?.hand ?? [];
  const selected = hand.find((card) => card.id === selectedId) ?? null;
  const preview = selected && pub ? previewOf(selected, pub.currentTotal) : null;
  const myClock = pub && me ? clockLeftMs(pub, me, now) : 0;
  const turnClock = pub && turnPlayer ? clockLeftMs(pub, turnPlayer, now) : 0;
  const stealOwner = pub?.phase === "SUPER_STEAL_SELECT" && pub.activeSuperStealByPlayerId === snapshot?.playerId;
  const stealSeconds = pub ? secondsUntil(pub.phaseDeadlineAt, now) : null;
  // A connected TV shows the table: the phone keeps only the hand, your points, your turn, and the rules (task 4.8).
  const tvMode = Boolean(snapshot?.tvConnected);
  const note = tvMode && pub && snapshot ? controllerNote(pub, snapshot.playerId) : null;



  // Without a TV the turn banner rides on top of the sticky hand, so the hand can never cover it on a short screen.
  const turnBanner = pub && pub.phase === "PLAYING" && (nextIsMe || !tvMode) ? (myTurn
    ? <p className="nl-turn is-mine" role="status"><i className="nl-blink" aria-hidden="true" /><span><b>GILIRAN KAMU</b> · Pilih 1 kartu untuk dimainkan</span>{!pub.untimed && <span className={`nl-turn-clock${myClock < CLOCK_WARNING_MS ? " is-low" : ""}`}>{formatClock(myClock)}</span>}</p>
    : nextIsMe
    ? <p className="nl-turn" role="status"><span>Arah berbalik. Giliranmu sebentar lagi...</span></p>
    : <p className="nl-turn" role="status"><span>Menunggu giliran <b>{turnPlayer?.name}</b>{turnPlayer && <BotTag id={turnPlayer.id} />}...</span>{!pub.untimed && <span className={`nl-turn-clock${turnClock < CLOCK_WARNING_MS ? " is-low" : ""}`}>{formatClock(turnClock)}</span>}</p>) : null;
  return <StandIns ids={snapshot?.standIns}><main ref={rootRef} className="nine-lives-theme nl-phone" onPointerDown={() => { if (!sound.muted && !sound.ready) void sfx().unlock(); }}>
    <header className="nl-nav">
      <Link className="brand" href="/"><BrandMark icon="nine-lives" />partyquest</Link>
      <span className="nl-nav-right">
        <span className={`nl-conn${connection === "Terhubung" ? " is-ok" : ""}`}><i aria-hidden="true" />{connection}</span>
        <NavMenu>
          <button type="button" onClick={() => router.push(`/room/${roomCode}`)}>← Lobi</button>
          <CatalogLink className="" />
          {snapshot?.isHost && <button type="button" onClick={() => setPanel("host")}><GearIcon /> Menu host</button>}
        </NavMenu>
      </span>
    </header>
    <div className="nl-sub"><span>NINE LIVES · ROOM {roomCode}</span></div>

    {!snapshot || !pub ? <section>{error ? <StatusScreen title="Permainan belum terbuka" text={error}><a className="st-button" href={`/room/${roomCode}`}>Kembali ke lobi</a></StatusScreen> : <LoadingScreen icon="nine-lives" title="Menyiapkan meja…" hint={connection} back={{ href: `/room/${roomCode}`, label: "Kembali ke lobi" }} />}</section> : <div className="nl-body">
      {!tvMode && <EffectBurst pub={pub} viewerId={snapshot.playerId} />}
      {!tvMode && <LootScene pub={pub} viewerId={snapshot.playerId} />}
      {pub.phase === "PLAYING" && totalZone(pub.currentTotal) !== "safe" && <div className={`nl-vignette is-${totalZone(pub.currentTotal)}`} aria-hidden="true" />}
      <div className="nl-util">
        <button type="button" className="nl-util-button" onClick={() => setPanel("rules")}><BookIcon /> Aturan</button>
        {!tvMode && <button type="button" className="nl-util-button" onClick={() => setPanel("table")}><TvIcon /> Lihat Meja</button>}
        <button type="button" className="nl-util-button nl-sound-button" aria-label={sound.muted ? "Nyalakan suara" : "Matikan suara"} aria-pressed={!sound.muted} onClick={() => sfx().setMuted(!sound.muted)}><SoundIcon off={sound.muted} /></button>
        <span className="nl-score"><TrophyIcon /> Poin Kamu: <b><TweenNumber value={me?.scoreCount ?? 0} delay={900} /></b></span>
      </div>

      {!tvMode && <TableCard pub={pub} viewerId={snapshot.playerId} />}

      {tvMode && turnBanner}
      {pub.phase === "PLAYING" && myTurn && pub.activeSuperStealByPlayerId && <p className="nl-steal-note">Siaga Curi 9 milik {pub.players.find((player) => player.id === pub.activeSuperStealByPlayerId)?.name}: kalau kamu meledak sekarang, poinmu bisa dicuri hingga 9 kartu.</p>}
      {note && <p className={`nl-controller-note is-${note.tone}`} role="status">{note.text}</p>}
      {pub.phase === "PLAYING" && myTurn && (tvMode || drag || dropped) && <div ref={zoneRef} className={`nl-drop-zone${tvMode ? "" : " is-floating"}${drag ? " is-armed" : ""}${drag?.over || dropped ? " is-over" : ""}`} role="status" aria-label={`Total meja ${pub.currentTotal}`}>
        {(() => {
          const dragged = hand.find((card) => card.id === (drag?.id ?? dropped));
          const after = dragged ? previewOf(dragged, pub.currentTotal) : null;
          return <span className={`nl-drop-total is-${totalZone(pub.currentTotal)}`}>
            <small>Total meja</small>
            <b>{pub.currentTotal}{after && <> <i aria-hidden="true">→</i> <em className={`is-${after.busts ? "bust" : after.zone}`}>{after.next}</em></>}</b>
          </span>;
        })()}
        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
        <b>{drag?.over || dropped ? "Lepas untuk memainkan" : "Geser kartu ke sini"}</b>
        <small>untuk menaruhnya di meja</small>
      </div>}
      {!tvMode && (pub.phase === "BUST_ANIMATION" || (pub.phase === "SUPER_STEAL_SELECT" && !stealOwner)) && <BustPanel pub={pub} viewerId={snapshot.playerId} now={now} />}

      {pub.phase !== "GAME_OVER" && pub.phase !== "BUST_ANIMATION" && pub.phase !== "SUPER_STEAL_SELECT" && <section className={`nl-hand${myTurn ? " is-draggable" : ""}`} aria-label="Kartu di tanganmu">
        {!tvMode && turnBanner}
        <div className="nl-hand-fan">
          {hand.map((card, index) => <HandCard key={card.id} card={card} order={index} pose={(FAN_POSES[hand.length] ?? FAN_POSES[4])[index]} selected={card.id === selectedId} disabled={busy} onTap={() => tapCard(card.id)} drag={drag?.id === card.id ? drag : null} dropped={dropped === card.id} handlers={dragHandlers(card.id)} ariaLabel={`${card.label}${effectName(card) ? ` ${effectName(card)}` : ""}: ${microDesc(card)}. ${card.id === selectedId ? (myTurn ? "Ketuk lagi untuk memainkan." : "Belum giliranmu.") : "Ketuk untuk melihat dampaknya."}`} />)}
          {hand.length === 0 && <p className="nl-muted">Tanganmu kosong.</p>}
        </div>
        <div className="nl-tray">
          {selected && preview && myTurn && pub.phase === "PLAYING"
            ? <><p className="nl-tray-total" role="status"><b>{effectName(selected) ?? selected.label}</b><span>{microDesc(selected)}</span><em className={`nl-tray-next is-${preview.busts ? "bust" : preview.zone}`}>{preview.busts ? `Total ${preview.next}, meledak` : `Total jadi ${preview.next}`}</em></p>
              <button type="button" className="nl-confirm-button" disabled={busy} onClick={() => void perform({ type: "play-card", cardId: selected.id })}>Mainkan Kartu</button></>
            : <p className="nl-hint">{selected && !nextIsMe ? "Belum giliranmu. Kartu ini bisa dimainkan saat giliranmu tiba." : myTurn ? "Geser kartu ke atas, atau ketuk untuk lihat dampaknya" : "Kartu siap dimainkan begitu giliranmu tiba"}</p>}
        </div>
      </section>}

      {pub.phase === "GAME_OVER" && snapshot.standings && <section className="nl-panel nl-final">
        <span className="section-kicker">PERMAINAN SELESAI</span>
        <h2>{finalTitle(pub)}</h2>
        <p className="nl-muted">{END_REASONS[pub.endReason ?? ""] ?? ""}</p>
        <ol className="nl-standings">{snapshot.standings.map((row) => <li key={row.playerId} className={pub.winnerIds.includes(row.playerId) ? "is-winner" : ""} style={{ "--nl-player": playerColorHex(pub.players.find((player) => player.id === row.playerId)?.color) } as CSSProperties}><span>#{row.rank}</span><b>{row.name}{row.playerId === snapshot.playerId ? " (kamu)" : ""}</b><span>{row.score} poin</span><TrackBadges pub={pub} playerId={row.playerId} /></li>)}</ol>
        <AutoReturnNotice onReturn={() => router.push(`/room/${roomCode}`)} />
      </section>}

      {error && <p className="nl-error" role="alert">{error}</p>}

      {stealOwner && <div className="nl-sheet-backdrop">
        <section className="nl-sheet nl-steal" role="dialog" aria-modal="true" aria-label="Pilih target Curi 9">
          <header className="nl-sheet-head nl-steal-head"><b>Curi 9 berhasil</b>{stealSeconds !== null && <span>{stealSeconds} dtk</span>}</header>
          <div className="nl-sheet-body">
            <p>Pilih 1 lawan untuk dicuri hingga 9 kartu poinnya. Kalau waktu habis, sistem memilih lawan dengan poin terbanyak.</p>
            <div className="nl-targets">{pub.stealTargetIds.map((id) => { const player = pub.players.find((item) => item.id === id); return player && <button key={id} type="button" className="nl-target" disabled={busy} style={{ "--nl-player": playerColorHex(player.color) } as CSSProperties} onClick={() => void perform({ type: "pick-steal-target", targetPlayerId: id })}><b>{player.name}</b><span>{player.scoreCount} kartu poin</span></button>; })}</div>
          </div>
        </section>
      </div>}

      {panel === "table" && !tvMode && <div className="nl-sheet-backdrop" onClick={() => setPanel("none")}>
        <section className="nl-sheet" role="dialog" aria-modal="true" aria-label="Papan Meja" onClick={(event) => event.stopPropagation()}>
          <header className="nl-sheet-head"><b className="nl-sheet-title">Papan Meja</b>{(() => { const pill = turnPill(pub, snapshot.playerId); return pill && <span className={`nl-turn-pill${pill.mine ? " is-mine" : ""}`}>{pill.mine && <i className="nl-blink" aria-hidden="true" />}{pill.text}</span>; })()}<button type="button" className="nl-icon-button" aria-label="Tutup Papan Meja" autoFocus onClick={() => setPanel("none")}>✕</button></header>
          <div className="nl-sheet-body"><TableSheetBody pub={pub} viewerId={snapshot.playerId} now={now} /></div>
        </section>
      </div>}
      {panel === "rules" && <RulesSheet onClose={() => setPanel("none")} />}
      {panel === "host" && <div className="nl-sheet-backdrop" onClick={() => { setPanel("none"); setHostConfirm(false); }}>
        <section className="nl-sheet" role="dialog" aria-modal="true" aria-label="Menu host" onClick={(event) => event.stopPropagation()}>
          <header className="nl-sheet-head"><b>Menu Host</b><button type="button" className="nl-icon-button" aria-label="Tutup menu host" autoFocus onClick={() => { setPanel("none"); setHostConfirm(false); }}>✕</button></header>
          <div className="nl-sheet-body nl-host-body">
            {pub.phase === "GAME_OVER" ? <p className="nl-muted">Permainan sudah selesai. Kembali ke lobi untuk mulai lagi.</p> : !hostConfirm
              ? <button type="button" className="nl-host-action" onClick={() => setHostConfirm(true)}><b>Ulang game</b><small>Hentikan permainan ini dan kembalikan semua pemain ke lobi.</small></button>
              : <div className="nl-host-confirm" role="alertdialog" aria-label="Konfirmasi ulang game">
                <p><b>Ulang permainan?</b> Skor ronde ini hilang dan semua pemain kembali ke lobi. Host bisa mengganti mode lalu mulai lagi.</p>
                <div className="nl-host-confirm-row"><button type="button" className="nl-chip-button" onClick={() => setHostConfirm(false)}>Batal</button><button type="button" className="nl-danger-button" disabled={busy} onClick={() => { setHostConfirm(false); setPanel("none"); void perform({ type: "restart-game" }); }}>Ya, ulang game</button></div>
              </div>}
          </div>
        </section>
      </div>}
    </div>}
  </main></StandIns>;
}
