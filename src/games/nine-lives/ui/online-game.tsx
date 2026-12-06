"use client";

import "./nine-lives.css";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CatalogLink } from "@/components/site/catalog-link";
import { BUST_LIMIT, type Card } from "@/games/nine-lives/contract";
import { totalAfter } from "@/games/nine-lives/deck";
import type { NineLivesPlayerView } from "@/games/nine-lives/server/online";
import { playerColorHex, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import { CardFace } from "@/games/nine-lives/ui/card-face";
import { EffectToast } from "@/games/nine-lives/ui/effect-toast";
import { CLOCK_WARNING_MS, clockLeftMs, formatClock, secondsUntil, useServerNow } from "@/games/nine-lives/ui/clock";
import { RulesSheet } from "@/games/nine-lives/ui/rules-sheet";
import { statusLine, TableBoard } from "@/games/nine-lives/ui/table-board";
import { useRoomEvents, type RoomEventStatus } from "@/lib/realtime/use-room-events";

interface ViewResponse extends NineLivesPlayerView {
  stateVersion: number;
  status: string;
  serverNow: number;
}
interface ApiPayload { data?: ViewResponse; error?: { message?: string } }

const END_REASONS: Record<string, string> = {
  "bust-after-empty-pile": "Ada pemain yang meledak setelah Draw Pile habis.",
  "hand-empty": "Seorang pemain menghabiskan kartu terakhirnya dengan aman.",
  "too-few-players": "Pemain yang tersisa kurang dari dua.",
  "host-restart": "Host mengulang permainan. Semua kembali ke lobi; host bisa mengganti mode lalu mulai lagi.",
};

/** "Total akan menjadi X" preview for a card (docs/03 §3.1); computed from the own hand and the public total only. */
export function previewOf(card: Pick<Card, "effect" | "value">, total: number) {
  const next = totalAfter(total, card);
  const zone = totalZone(next);
  return { next, zone, busts: next > BUST_LIMIT, label: next > BUST_LIMIT ? "⚠️ KAMU AKAN MELEDAK!" : TOTAL_ZONES[zone].label };
}

/** Nine Lives phone controller (docs/03 §3): mini HUD, turn banner with the chess clock, the hand, and the table panel. */
export default function NineLivesOnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<ViewResponse | null>(null);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panel, setPanel] = useState<"none" | "table" | "rules">("none");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [connection, setConnection] = useState("Menghubungkan…");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/view`, { cache: "no-store" });
      const payload = await response.json() as ApiPayload;
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Permainan belum dapat dimuat."); setConnection("Menyambungkan ulang…"); return; }
      setSnapshot(payload.data);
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

  // The server moves timed steps on (clock out, Super Steal pick, bust pause) when asked: ask right after the deadline.
  const deadlineAt = pub?.phaseDeadlineAt ?? null;
  useEffect(() => {
    if (!deadlineAt || !snapshot) return;
    const wait = Math.max(300, Date.parse(deadlineAt) - snapshot.serverNow + 300);
    const timer = window.setTimeout(() => void load(), Math.min(wait, 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [deadlineAt, snapshot, load]);

  const me = pub?.players.find((player) => player.id === snapshot?.playerId);
  const turnPlayer = pub?.players[pub.currentTurnIndex];
  const myTurn = pub?.phase === "PLAYING" && turnPlayer?.id === snapshot?.playerId;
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

  /** First tap previews a card; a second tap on the same card plays it (on your turn). */
  function tapCard(cardId: string) {
    if (cardId !== selectedId) { setSelectedId(cardId); return; }
    if (myTurn && !busy) void perform({ type: "play-card", cardId });
    else setSelectedId(null);
  }

  const hand = snapshot?.hand ?? [];
  const selected = hand.find((card) => card.id === selectedId) ?? null;
  const preview = selected && pub ? previewOf(selected, pub.currentTotal) : null;
  const zone = pub ? totalZone(pub.currentTotal) : "safe";
  const myClock = pub && me ? clockLeftMs(pub, me, now) : 0;
  const turnClock = pub && turnPlayer ? clockLeftMs(pub, turnPlayer, now) : 0;
  const stealOwner = pub?.phase === "SUPER_STEAL_SELECT" && pub.activeSuperStealByPlayerId === snapshot?.playerId;
  const stealSeconds = pub ? secondsUntil(pub.phaseDeadlineAt, now) : null;

  return <main className="page-shell nine-lives-theme nl-phone">
    <header className="topbar"><Link className="brand" href="/"><span className="brand-mark">P</span>partyquest</Link><span className="topbar-note"><span className="live-dot" />{connection}</span></header>
    <div className="nl-topline"><span className="topline-links"><button className="text-button" onClick={() => router.push(`/room/${roomCode}`)}>← Lobi</button><CatalogLink /></span><span>NINE LIVES · ROOM {roomCode}</span></div>

    {!snapshot || !pub ? <section className="nl-panel"><span className="section-kicker">MEMUAT</span><h2>Menyiapkan meja…</h2><p className="nl-muted">{connection}</p>{error && <p className="nl-error" role="alert">{error}</p>}</section> : <>
      <EffectToast pub={pub} viewerId={snapshot.playerId} />
      <section className="nl-hud" aria-label="Ringkasan meja">
        <span className={`nl-hud-total is-${zone}`} style={{ "--nl-zone": TOTAL_ZONES[zone].color, "--nl-zone-bg": TOTAL_ZONES[zone].background, "--nl-zone-ink": TOTAL_ZONES[zone].text } as CSSProperties}>Total: <b>{pub.currentTotal}</b> / {BUST_LIMIT}</span>
        <span className="nl-hud-item">Poin: <b>{me?.scoreCount ?? 0}</b></span>
        {!pub.untimed && <span className={`nl-hud-item${myClock < CLOCK_WARNING_MS ? " is-low" : ""}`}>⏱ {formatClock(myClock)}</span>}
        <span className="nl-hud-actions">
          <button type="button" className="nl-chip-button" onClick={() => setPanel("table")}>Lihat meja</button>
          <button type="button" className="nl-chip-button" onClick={() => setPanel("rules")}>📖 Aturan</button>
          {snapshot.isHost && pub.phase !== "GAME_OVER" && <button type="button" className="nl-chip-button" disabled={busy} onClick={() => { if (window.confirm("Ulang permainan? Permainan yang berjalan dihentikan dan semua kembali ke lobi.")) void perform({ type: "restart-game" }); }}>🔄 Ulang game</button>}
        </span>
      </section>

      {pub.phase === "PLAYING" && (myTurn
        ? <p className="nl-banner is-mine" role="status">GILIRAN KAMU! Pilih 1 kartu untuk dibuang {!pub.untimed && <span className={myClock < CLOCK_WARNING_MS ? "is-low" : ""}>⏱ {formatClock(myClock)}</span>}</p>
        : <p className="nl-banner" role="status">Menunggu giliran <b style={{ color: playerColorHex(turnPlayer?.color) }}>{turnPlayer?.name}</b>… {!pub.untimed && <span className={turnClock < CLOCK_WARNING_MS ? "is-low" : ""}>⏱ {formatClock(turnClock)}</span>}</p>)}
      {pub.phase === "PLAYING" && pub.activeSuperStealByPlayerId && <p className="nl-steal-alert">⚡ SUPER STEAL ALERT (Milik {pub.players.find((player) => player.id === pub.activeSuperStealByPlayerId)?.name}){myTurn ? ": kalau kamu meledak sekarang, poinmu bisa dirampas hingga 9 kartu." : ""}</p>}
      {(pub.phase === "BUST_ANIMATION" || (pub.phase === "SUPER_STEAL_SELECT" && !stealOwner)) && <section className="nl-panel nl-bust-panel"><TableBoard pub={pub} now={now} variant="sheet" viewerId={snapshot.playerId} /></section>}

      {pub.phase !== "GAME_OVER" && <section className="nl-hand" aria-label="Kartu di tanganmu">
        <div className="nl-hand-grid">
          {hand.map((card) => <button key={card.id} type="button" className={`nl-hand-card${card.id === selectedId ? " is-selected" : ""}`} aria-pressed={card.id === selectedId} disabled={busy} aria-label={card.id === selectedId && myTurn ? `Buang ${card.label} ${card.indonesianTitle}` : `${card.label} ${card.indonesianTitle}`} onClick={() => tapCard(card.id)}><CardFace card={card} /></button>)}
          {hand.length === 0 && <p className="nl-muted">Tanganmu kosong.</p>}
        </div>
        {selected && preview && <div className={`nl-preview is-${preview.busts ? "bust" : preview.zone}`} role="status">
          <p>Total akan menjadi <b>{preview.next}</b> ({preview.label})</p>
          <small>{selected.indonesianDesc}</small>
          <b className="nl-preview-next">{myTurn ? "Ketuk kartu ini sekali lagi atau tekan Konfirmasi untuk membuangnya." : "Belum giliranmu: kartu bisa dibuang saat giliranmu tiba."}</b>
        </div>}
        {!selected && myTurn && <p className="nl-muted nl-hint">Ketuk kartu untuk melihat hasilnya, ketuk lagi atau tekan Konfirmasi untuk membuangnya.</p>}
      </section>}
      {selected && myTurn && pub.phase === "PLAYING" && <div className="nl-confirm-bar"><button type="button" className="nl-confirm-button" disabled={busy} onClick={() => void perform({ type: "play-card", cardId: selected.id })}>Konfirmasi · Buang {selected.label}</button></div>}

      {pub.phase === "GAME_OVER" && snapshot.standings && <section className="nl-panel nl-final">
        <span className="section-kicker">PERMAINAN SELESAI</span>
        <h2>{pub.endReason === "host-restart" ? "Permainan diulang" : pub.winnerIds.length > 1 ? "Juara Bersama!" : `${pub.players.find((player) => player.id === pub.winnerIds[0])?.name ?? "—"} juara!`}</h2>
        <p className="nl-muted">{END_REASONS[pub.endReason ?? ""] ?? ""}</p>
        <ol className="nl-standings">{snapshot.standings.map((row) => <li key={row.playerId} className={pub.winnerIds.includes(row.playerId) ? "is-winner" : ""} style={{ "--nl-player": playerColorHex(pub.players.find((player) => player.id === row.playerId)?.color) } as CSSProperties}><span>#{row.rank}</span><b>{row.name}{row.playerId === snapshot.playerId ? " (kamu)" : ""}</b><span>🏆 {row.score} kartu</span></li>)}</ol>
        <button type="button" className="nl-play-button" onClick={() => router.push(`/room/${roomCode}`)}>Kembali ke lobi →</button>
      </section>}

      {error && <p className="nl-error" role="alert">{error}</p>}

      {stealOwner && <div className="nl-sheet-backdrop">
        <section className="nl-sheet nl-steal" role="dialog" aria-modal="true" aria-label="Pilih target Super Steal">
          <header className="nl-sheet-head nl-steal-head"><b>SUPER STEAL BERHASIL!</b>{stealSeconds !== null && <span>{stealSeconds} dtk</span>}</header>
          <div className="nl-sheet-body">
            <p>Pilih 1 lawan untuk dirampas hingga 9 kartu poinnya. Kalau waktu habis, lawan dengan poin terbanyak dipilih otomatis.</p>
            <div className="nl-targets">{pub.stealTargetIds.map((id) => { const player = pub.players.find((item) => item.id === id); return player && <button key={id} type="button" className="nl-target" disabled={busy} style={{ "--nl-player": playerColorHex(player.color) } as CSSProperties} onClick={() => void perform({ type: "pick-steal-target", targetPlayerId: id })}><b>{player.name}</b><span>🏆 {player.scoreCount} kartu poin</span></button>; })}</div>
          </div>
        </section>
      </div>}

      {panel === "table" && <div className="nl-sheet-backdrop" onClick={() => setPanel("none")}>
        <section className="nl-sheet" role="dialog" aria-modal="true" aria-label="Keadaan meja" onClick={(event) => event.stopPropagation()}>
          <header className="nl-sheet-head"><b>{statusLine(pub, now, snapshot.playerId)}</b><button type="button" className="nl-icon-button" aria-label="Tutup panel meja" autoFocus onClick={() => setPanel("none")}>✕</button></header>
          <div className="nl-sheet-body"><TableBoard pub={pub} now={now} variant="sheet" viewerId={snapshot.playerId} showStatus={false} /></div>
        </section>
      </div>}
      {panel === "rules" && <RulesSheet onClose={() => setPanel("none")} />}
    </>}
    <footer className="footer"><span>PARTYQUEST <span className="footer-star">✦</span> NINE LIVES</span><span>Kartu lawan tidak pernah dikirim ke HP-mu</span></footer>
  </main>;
}
