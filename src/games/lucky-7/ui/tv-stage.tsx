"use client";

import "./lucky-7.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { StandIns } from "@/components/ui/bot-tag";
import { QrCode } from "@/components/site/qr-code";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { LUCKY_7_TV_PATH } from "@/games/lucky-7/paths";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import type { TvLobbyMember } from "@/components/tv/tv-waiting-lobby";
import { MAX_PLAYERS, MIN_PLAYERS, type Lucky7PublicState } from "@/games/lucky-7/contract";
import { preloadAssets, sfx, useSfxState } from "@/games/lucky-7/ui/sfx";
import { useTableSounds } from "@/games/lucky-7/ui/table-sounds";
import { TvLobby } from "@/games/lucky-7/ui/tv-lobby";
import { TvBoard } from "@/games/lucky-7/ui/tv-board";
import { SoundIcon } from "@/games/lucky-7/ui/sound-icon";
import { isOlderTvSession } from "@/games/lucky-7/ui/fresh-state";
import { CardFlights } from "@/games/lucky-7/ui/table-motion";
import { useServerClock, useStagedTable } from "@/games/lucky-7/ui/use-staged-table";
import { Lucky7Toast } from "@/games/lucky-7/ui/lucky7-notice";

interface TvData {
  standIns?: string[];
  room: { code: string; status: string; gameKey: string; minPlayers: number; maxPlayers: number; inviteKey?: string };
  members: TvLobbyMember[];
  session: { sessionId: string; stateVersion: number; status: string; view: { public: Lucky7PublicState } } | null;
  serverNow: number;
}

/**
 * Shared TV screen (docs/03 §1, functional stage): before a round, the join QR and who is in; during a round,
 * the player grid, Last Action Banner, and header meta. Reads `/api/rooms/<code>/tv` (same route as every game).
 */
export default function Lucky7TvStage({ code }: { code: string }) {
  const [data, setData] = useState<TvData | null>(null);
  const [error, setError] = useState("");
  const [qr, setQr] = useState(false);
  const sessionRef = useRef<{ sessionId: string; stateVersion: number } | null>(null);
  const screenRef = useRef<HTMLElement>(null);
  const clock = useServerClock();

  const load = useCallback(async () => {
    try {
      const sentAt = Date.now();
      const response = await fetch(`/api/rooms/${code}/tv`, { cache: "no-store" });
      const payload = (await response.json()) as { data?: TvData; error?: { message?: string } };
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Data TV belum dapat dimuat."); return; }
      clock.sample(payload.data.serverNow, sentAt);
      // Overlapping polls can resolve out of order; drop a response older than the one already applied so sound
      // cues never replay and the board never flickers backward. A session change (lobby reopened, rematch
      // started) always wins even though its stateVersion resets low (docs/05 TASK-3.4, reconnect/rematch).
      const next = payload.data.session;
      if (isOlderTvSession(next, sessionRef.current)) return;
      sessionRef.current = next ? { sessionId: next.sessionId, stateVersion: next.stateVersion } : null;
      setData(payload.data);
      setError("");
    } catch {
      setError("Koneksi terputus, mencoba lagi…");
    }
  }, [code, clock]);

  useRoomEvents(code, load);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), 1500);
    return () => { window.clearTimeout(first); window.clearInterval(poll); };
  }, [load]);

  const frame = useStagedTable(data?.session?.sessionId ?? null, data?.session?.view.public ?? null, clock.now, true);
  const pub = frame?.pub ?? null;
  const sound = useSfxState();
  useTableSounds(pub, { mode: "tv" });
  useEffect(() => preloadAssets(), []);

  return <StandIns ids={data?.standIns}><main ref={screenRef} className="l7-theme l7-tv">
    <header className="l7-tv-head">
      {!pub ? <span className="l7-tv-badge">LUCKY 7 &middot; LOBI TV</span> : <button type="button" className="l7-tv-room" onClick={() => setQr(true)} aria-label={`Tampilkan kode QR room ${code}`}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4" /></svg>
        ROOM {code}
      </button>}
      <span className="l7-tv-title">LUCKY 7</span>
      <button type="button" className={`l7-chip-button l7-tv-sound${!sound.muted && !sound.ready ? " is-locked" : ""}`} aria-pressed={!sound.muted && sound.ready} onClick={() => { if (sound.muted) sfx().setMuted(false); else if (!sound.ready) void sfx().unlock(); else sfx().setMuted(true); }}>
        <SoundIcon off={sound.muted || !sound.ready} />{sound.muted ? "Bisu" : sound.ready ? "Suara aktif" : "Aktifkan suara"}
      </button>
    </header>
    {!data ? error
      ? <StatusScreen title="TV belum bisa membuka room" text={error}><a className="st-button" href={LUCKY_7_TV_PATH}>Hubungkan ulang</a></StatusScreen>
      : <LoadingScreen icon="lucky-7" title="Membuka room…" /> : frame ? <TvBoard pub={frame.pub} motion={frame} /> : <TvLobby code={code} inviteKey={data?.room.inviteKey} members={data?.members ?? []} minPlayers={data?.room.minPlayers ?? MIN_PLAYERS} maxPlayers={data?.room.maxPlayers ?? MAX_PLAYERS} />}
    {frame && <Lucky7Toast pub={frame.pub} />}
    {frame && <CardFlights frame={frame} scope={screenRef} now={clock.now} size="tv-small" />}
    {data && error && <p className="l7-error" role="alert">{error}</p>}
    {qr && <div className="l7-sheet-backdrop is-center" onClick={() => setQr(false)}>
      <section className="l7-tv-qr-modal" role="dialog" aria-modal="true" aria-label="Kode QR untuk bergabung" onClick={(event) => event.stopPropagation()}>
        <div className="l7-tv-qr"><QrCode path={`/room/${code}`} label="Pindai untuk bergabung" /></div>
        <strong className="l7-tv-code">{code}</strong>
        <p className="l7-muted">Pemain baru pindai QR ini dengan kamera HP.</p>
        <button type="button" className="l7-chip-button" autoFocus onClick={() => setQr(false)}>Tutup</button>
      </section>
    </div>}
  </main></StandIns>;
}
