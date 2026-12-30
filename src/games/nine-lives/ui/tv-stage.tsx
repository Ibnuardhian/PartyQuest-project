"use client";

import "./nine-lives.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { StandIns } from "@/components/ui/bot-tag";
import { QrCode } from "@/components/site/qr-code";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";
import { EffectBurst, LootScene, PlayDrawFlight } from "@/games/nine-lives/ui/fx";
import { sfx, useSfxState } from "@/games/nine-lives/ui/sfx";
import { nineLivesAssets } from "@/games/nine-lives/ui/assets";
import { preloadAssets } from "@/lib/asset-preload";
import { totalZone } from "@/games/nine-lives/theme";
import { useHeartbeat, useTableSounds } from "@/games/nine-lives/ui/table-sounds";
import { isOlderTvSession } from "@/games/nine-lives/ui/fresh-state";
import type { NineLivesTvView } from "@/games/nine-lives/server/online";
import { useServerNow } from "@/games/nine-lives/ui/clock";
import { RulesSheet } from "@/games/nine-lives/ui/rules-sheet";
import { SoundIcon } from "@/games/nine-lives/ui/phone-parts";
import { DirectionPill, TvBoard } from "@/games/nine-lives/ui/tv-board";
import type { TvLobbyMember } from "@/components/tv/tv-waiting-lobby";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import { TvLobby } from "@/games/nine-lives/ui/tv-lobby";

interface TvData {
  standIns?: string[];
  room: { code: string; status: string; gameKey: string; minPlayers: number; maxPlayers: number; inviteKey?: string };
  members: TvLobbyMember[];
  session: { sessionId: string; stateVersion: number; status: string; view: NineLivesTvView } | null;
  serverNow: number;
}

/**
 * Shared screen (docs/03 §2, Mode Ketegangan): the public table only. Before a round it shows the join QR and who is
 * in; during a round the total meter, piles, and player pods. Reads `/api/rooms/<code>/tv` (the dev bench answers it too).
 */
export default function NineLivesTvStage({ code }: { code: string }) {
  const [data, setData] = useState<TvData | null>(null);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [rules, setRules] = useState(false);
  const [qr, setQr] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/rooms/${code}/tv`, { cache: "no-store" });
      const payload = await response.json() as { data?: TvData; error?: { message?: string } };
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Data TV belum dapat dimuat."); return; }
      const fresh = payload.data;
      setData((current) => isOlderTvSession(fresh.session, current?.session) ? current : fresh);
      setReceivedAt(Date.now());
      setError("");
    } catch {
      setError("Koneksi terputus, mencoba lagi…");
    }
  }, [code]);

  useEffect(() => { void preloadAssets(nineLivesAssets()); }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), 1500);
    return () => { window.clearTimeout(first); window.clearInterval(poll); };
  }, [load]);
  // The poll alone can be 1.5 s late, which would leave the REVERSE sound playing after the hold has ended.
  useRoomEvents(data ? code : null, load);

  const now = useServerNow(data?.serverNow ?? null, receivedAt);
  const pub = data?.session?.view.public ?? null;
  const sound = useSfxState();
  useTableSounds(pub, { mode: "tv" });
  useHeartbeat(pub, { mode: "tv" });

  return <StandIns ids={data?.standIns}><main ref={rootRef} className="nine-lives-theme nl-tv">
    {pub && pub.phase === "PLAYING" && totalZone(pub.currentTotal) !== "safe" && <div className={`nl-vignette is-${totalZone(pub.currentTotal)}`} aria-hidden="true" />}
    <header className="nl-tv-head">
      {!pub ? <span className="nl-tv-badge"><CardsIcon />PARTYQUEST · LOBI TV</span> : <button type="button" className="nl-tv-room" onClick={() => setQr(true)} aria-label={`Tampilkan kode QR room ${code}`}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4" /></svg>ROOM {code}</button>}
      <span className="nl-tv-titlebox"><span className="nl-tv-title">NINE LIVES <small>• EDISI INDONESIA</small></span>{pub && <DirectionPill direction={pub.direction} />}</span>
      <span className="nl-tv-actions">
        <button type="button" className={`nl-chip-button nl-tv-sound${!sound.muted && !sound.ready ? " is-locked" : ""}`} aria-pressed={!sound.muted && sound.ready} onClick={() => { if (sound.muted) sfx().setMuted(false); else if (!sound.ready) void sfx().unlock(); else sfx().setMuted(true); }}>
          <SoundIcon off={sound.muted || !sound.ready} />{sound.muted ? "Bisu" : sound.ready ? "Suara aktif" : "Aktifkan suara"}
        </button>
        <button type="button" className="nl-chip-button nl-tv-rules" onClick={() => setRules(true)}>? Aturan</button>
      </span>
    </header>
    {pub && <EffectBurst pub={pub} viewerId={null} />}
    {pub && <LootScene pub={pub} viewerId={null} />}
    {pub && <PlayDrawFlight pub={pub} scope={rootRef} />}
    {!data ? error
      ? <StatusScreen title="TV belum bisa membuka room" text={error}><a className="st-button" href={NINE_LIVES_TV_PATH}>Hubungkan ulang</a></StatusScreen>
      : <LoadingScreen icon="nine-lives" title="Membuka room…" /> : pub ? <TvBoard pub={pub} now={now} /> : <TvLobby code={code} inviteKey={data?.room.inviteKey} members={data?.members ?? []} minPlayers={data?.room.minPlayers ?? 2} maxPlayers={data?.room.maxPlayers ?? 8} />}
    {data && error && <p className="nl-error" role="alert">{error}</p>}
    {rules && <RulesSheet onClose={() => setRules(false)} />}
    {qr && <div className="nl-sheet-backdrop is-center" onClick={() => setQr(false)}>
      <section className="nl-tv-qr-modal" role="dialog" aria-modal="true" aria-label="Kode QR untuk bergabung" onClick={(event) => event.stopPropagation()}>
        <div className="nl-tv-qr"><QrCode path={`/room/${code}`} label="Pindai untuk bergabung" /></div>
        <strong className="nl-tv-code">{code}</strong>
        <p className="nl-muted">Pemain baru pindai QR ini dengan kamera HP.</p>
        <button type="button" className="nl-chip-button" autoFocus onClick={() => setQr(false)}>Tutup</button>
      </section>
    </div>}
  </main></StandIns>;
}

function CardsIcon() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="11" height="15" rx="2" transform="rotate(-8 8.5 13.5)" /><rect x="10" y="3" width="11" height="15" rx="2" /></svg>;
}
