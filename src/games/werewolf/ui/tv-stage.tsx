"use client";

import "./werewolf.css";
import "./tv.css";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { TvWaitingLobby, type TvLobbyMember } from "@/components/tv/tv-waiting-lobby";
import type { ClassicRole } from "@/games/werewolf/contract";
import { WEREWOLF_TV_PATH } from "@/games/werewolf/paths";
import { FACTION_LABELS, PHASE_LABELS, roleName, type WerewolfView } from "@/games/werewolf/ui/labels";
import { FACTION_LABEL, deathInfo, factionOf, isDesignedPeacefulFirstNight, timeline, tvTheme, winnerTone, type DeathInfo } from "@/games/werewolf/ui/tv-model";
import { SoundToggle } from "@/games/werewolf/ui/sound-toggle";
import { MegaphoneIcon, MoonIcon, SunIcon, TrophyIcon } from "@/games/werewolf/ui/tv-icons";
import { formatSeconds, useCountdown } from "@/games/werewolf/ui/use-countdown";
import { useNarration } from "@/games/werewolf/ui/use-narration";
import { VoteLeaderboard } from "@/games/werewolf/ui/vote-leaderboard";

export interface TvData {
  room: { code: string; status: string; gameKey: string; minPlayers: number; maxPlayers: number; inviteKey?: string };
  members: TvLobbyMember[];
  session: { sessionId: string; stateVersion: number; status: string; view: WerewolfView["public"] } | null;
  serverNow: number;
  receivedAt: number;
}

type View = WerewolfView["public"];
type NameOf = (id: string | null | undefined) => string;

function VoteRecap({ view, nameOf }: { view: View; nameOf: NameOf }) {
  const votes = view.lastVoteReveal ?? [];
  return <div className="tv-panel tv-recap">
    <span className="section-kicker">HASIL VOTING TERBUKA</span>
    <VoteLeaderboard players={view.players} votes={votes} nameOf={nameOf} className="is-tv" limit={3} showAbstentions={false} />
  </div>;
}

function Roster({ view, deaths }: { view: View; deaths: Record<string, DeathInfo> }) {
  // More columns past 8 players (same threshold as the shared waiting lobby's `.tvl.is-many`) keeps rows short
  // enough that the grid's `1fr` rows can still absorb a full 16-player roster without needing to scroll.
  const many = view.players.length > 8;
  const voteEntry = [...view.log].reverse().find((entry) => entry.type === "EXECUTION" && entry.day === view.dayNumber);
  const revealedVotes = view.phase === "TIE_DEFENSE" ? view.lastVoteReveal : (view.phase === "NIGHT_INTRO" || view.phase === "HUNTER_REVENGE") && voteEntry?.type === "EXECUTION" ? voteEntry.votes : null;
  const voteSummary = new Map<string, { count: number; voters: string[] }>();
  for (const vote of revealedVotes ?? []) if (vote.targetId) { const item = voteSummary.get(vote.targetId) ?? { count: 0, voters: [] }; item.count += vote.weight; item.voters.push(view.players.find((player) => player.id === vote.voterId)?.name ?? "—"); voteSummary.set(vote.targetId, item); }
  return <ul className={`tv-roster${many ? " is-many" : ""}`} aria-label="Pemain">{view.players.map((player) => {
    const info = deaths[player.id]!;
    const voted = view.votedPlayerIds.includes(player.id);
    return <li key={player.id} className={`tv-card is-${info.state}${voted ? " has-voted" : ""}${view.tiedPlayerIds.includes(player.id) ? " is-tied" : ""}`}>
      <div className="tv-card-header"><strong className="tv-name">{player.name}</strong><span className={`tv-pill is-${info.state}`}>{info.label}</span></div>
      {voteSummary.get(player.id) && <small className="tv-vote-details"><strong>{voteSummary.get(player.id)!.count} suara</strong><span>Dipilih oleh: {voteSummary.get(player.id)!.voters.join(", ")}</span></small>}
      {view.revealedPrinceIds.includes(player.id) && info.state === "alive" && <span className="tv-pill is-prince">Pangeran</span>}
      {info.state === "alive" && (voted || player.hasAfkPenalty) && <small className="tv-note">{voted ? "✓ sudah memilih" : "AFK"}</small>}
    </li>;
  })}</ul>;
}

function GameOver({ view, deaths, nameOf, code }: { view: View; deaths: Record<string, DeathInfo>; nameOf: NameOf; code: string }) {
  const winner = view.winner!;
  const winners = new Set(winner.playerIds);
  const tone = winnerTone(winner.faction);
  const history = timeline(view);
  const many = view.players.length > 8;
  return <div className="tv-gameover">
    <section className={`tv-hero tone-${tone}`} aria-live="polite">
      <span className="section-kicker">PERMAINAN SELESAI</span>
      <h2 className="tv-hero-title">{FACTION_LABELS[winner.faction]} menang!</h2>
      <p className="tv-hero-reason">{view.winReason}</p>
      <div className="tv-winners"><span className="tv-winners-label"><TrophyIcon /> PEMENANG</span>
        {view.players.filter((player) => winners.has(player.id)).map((player) => <span key={player.id} className="tv-winner-chip">{player.name}</span>)}
      </div>
    </section>

    <ul className={`tv-reveal${many ? " is-many" : ""}`} aria-label="Role semua pemain">{view.players.map((player) => {
      const role = view.finalRoles?.[player.id] as ClassicRole | undefined;
      const faction = role ? factionOf(role) : "neutral";
      const info = deaths[player.id]!;
      return <li key={player.id} className={`tv-card is-${info.state === "alive" ? "alive" : "earlier"}${winners.has(player.id) ? " is-winner" : ""}`}>
        <div className="tv-card-row">
          <strong className="tv-name">{player.name}</strong>
          {winners.has(player.id) && <span className="tv-win-tag">MENANG</span>}
        </div>
        <div className="tv-card-row">
          {role && <span className={`tv-role tone-${faction}`} title={FACTION_LABEL[faction]}>{roleName(role)}</span>}
          <small className="tv-note">{info.state === "alive" ? "Bertahan hidup" : info.detail}</small>
        </div>
      </li>;
    })}</ul>

    <div className="tv-bottom">
      <div className="tv-bottom-main">
        {view.lastVoteReveal && view.lastVoteReveal.length > 0 ? <VoteRecap view={view} nameOf={nameOf} /> : <div className="tv-panel"><span className="section-kicker">HASIL VOTING TERAKHIR</span><p className="tv-muted">Belum ada voting yang terbuka.</p></div>}
      </div>
      <aside className="tv-panel tv-history" aria-label="Riwayat permainan">
        <span className="section-kicker">RIWAYAT PERMAINAN</span>
        <ol>{history.map((item, index) => <li key={`${item.title}-${index}`}>
          <span className={`tv-history-icon is-${item.icon}`}>{item.icon === "moon" ? <MoonIcon /> : <SunIcon />}</span>
          <div><strong>{item.title}</strong><span>{item.text}</span></div>
        </li>)}</ol>
      </aside>
    </div>
    <Link className="tv-cta" href={`/room/${code}`}>Kembali ke lobi untuk main ulang</Link>
  </div>;
}

/**
 * Shared screen (docs/03 §3): public stage only, and the single audio device while connected. It follows the time
 * of day: sunlit while the village talks and votes, moonlit at night and at the end.
 * `dev` feeds the screen from the dev sandbox (`/dev/werewolf`) instead of the TV API.
 */
export default function WerewolfTvStage({ code, dev }: { code: string; dev?: { data: TvData | null } }) {
  const [fetched, setData] = useState<TvData | null>(null);
  const data = dev ? dev.data : fetched;
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (dev) return;
    try {
      const response = await fetch(`/api/rooms/${code}/tv`, { cache: "no-store" });
      const payload = await response.json() as { data?: Omit<TvData, "receivedAt">; error?: { message?: string } };
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Data TV belum dapat dimuat."); return; }
      setData({ ...payload.data, receivedAt: Date.now() });
      setError("");
    } catch {
      setError("Koneksi terputus, mencoba lagi…");
    }
  }, [code, dev]);

  useEffect(() => {
    if (dev) return;
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), 2500);
    return () => { window.clearTimeout(first); window.clearInterval(poll); };
  }, [load, dev]);

  const view = data?.session?.view ?? null;
  const theme = tvTheme(view);
  const night = theme === "night";
  const deadlineAt = view?.phaseDeadlineAt ?? null;
  const secondsLeft = useCountdown(deadlineAt, data?.serverNow ?? 0, data?.receivedAt ?? 0);
  const narratorLeft = useCountdown(view?.actionStartsAt ?? null, data?.serverNow ?? 0, data?.receivedAt ?? 0);
  const narration = useNarration(view, data?.session?.sessionId ?? null, true, secondsLeft, true);
  const nameOf: NameOf = (id) => view?.players.find((player) => player.id === id)?.name ?? "—";
  const deaths = view ? deathInfo(view) : {};
  const lastDawn = view ? [...view.log].reverse().find((entry) => entry.type === "DAWN") : undefined;
  const dawnVictims = lastDawn?.type === "DAWN" ? lastDawn.deadPlayerIds.map(nameOf) : [];
  const showDawn = view && (view.phase === "DAY_DISCUSSION" || view.phase === "OPEN_VOTING") && lastDawn?.type === "DAWN" && lastDawn.night === view.dayNumber;
  const skipPeaceBanner = view && lastDawn?.type === "DAWN" && isDesignedPeacefulFirstNight(view, lastDawn);
  const lastEntry = view?.log.at(-1);
  const princeName = lastEntry?.type === "PRINCE" ? nameOf(lastEntry.playerId) : null;
  const urgent = !night && secondsLeft !== null && secondsLeft > 0 && secondsLeft < 10;
  const speaking = narratorLeft !== null && narratorLeft > 0;
  const phaseLabel = view ? `${PHASE_LABELS[view.phase]}${view.activeNightRole && view.phase === "NIGHT_TURN" ? ` · ${roleName(view.activeNightRole)}` : ""}` : "Lobi";

  return <main className={`page-shell werewolf-theme ww-tv is-${theme}${view && night ? " ww-is-night" : ""}`}>
    <SiteHeader icon="werewolf">{data && !view
      // Before a round the lobby itself shows the room; the top bar keeps the sound switch so the TV can become the narrator.
      ? <span className="ww-tvl-bar"><span className="topbar-note"><span className="live-dot" /> LOBI TV</span><SoundToggle enabled={narration.enabled} onEnable={() => void narration.enable()} onDisable={narration.disable} /></span>
      : <span className="topbar-note"><span className="live-dot" /> TV · ROOM {code}</span>}</SiteHeader>
    {/* Always exactly three grid rows (header / main / narration), whatever the phase, so `.tv-stage` can give the
        flexible middle row a definite height instead of growing with however many banners or panels a phase has. */}
    <section className="tv-stage">
      {!data && <span />}
      {!data && <div className="tv-main">{error
      ? <StatusScreen title="TV belum bisa membuka room" text={error}><a className="st-button" href={WEREWOLF_TV_PATH}>Hubungkan ulang</a></StatusScreen>
      : <LoadingScreen icon="werewolf" title="Membuka room…" />}</div>}
      {data && <>
        {view ? <header className="tv-top">
          <span className="tv-code">{data.room.code}</span>
          <div className="tv-phase">
            <span className={`tv-badge is-${theme}`}>{night ? <MoonIcon /> : <SunIcon />}{view ? (night ? `MALAM ${Math.max(1, view.nightNumber)}` : `HARI ${view.dayNumber}`) : "LOBI"}</span>
            <span className="tv-phase-name">{phaseLabel}</span>
          </div>
          {secondsLeft !== null && (speaking
            ? <span className="tv-timer is-wait">Narator berbicara…</span>
            : <time className={`tv-timer${urgent ? " is-urgent" : ""}`}>{formatSeconds(secondsLeft)}</time>)}
          <SoundToggle enabled={narration.enabled} onEnable={() => void narration.enable()} onDisable={narration.disable} />
        </header> : <span />}

        <div className="tv-main">
          {!view && <TvWaitingLobby code={data.room.code} inviteKey={data.room.inviteKey} members={data.members} minPlayers={data.room.minPlayers} maxPlayers={data.room.maxPlayers}
            caption="Pindai QR pakai kamera HP untuk bergabung ke desa"
            decor={{ frame: <span className="ww-tvl-moon" aria-hidden="true"><MoonIcon /></span> }} />}

          {view && view.phase === "GAME_OVER" && view.winner && <GameOver view={view} deaths={deaths} nameOf={nameOf} code={data.room.code} />}

          {view && view.phase !== "GAME_OVER" && <div className="tv-night-main">
            {/* Always rendered (even empty) so this wrapper is always this row's only sibling to size against;
                an absent banner slot would otherwise let the roster below spill into the "auto" banner row instead
                of the flexible one. */}
            <div className="tv-banners">
              {showDawn && !skipPeaceBanner && (dawnVictims.length > 0
                ? <div className="tv-banner is-loss" role="status"><strong>Korban semalam: {dawnVictims.join(", ")}</strong><span className="tv-banner-pill">TEWAS SEMALAM</span></div>
                : <div className="tv-banner is-peace" role="status"><strong>Malam berlalu damai. Tidak ada korban semalam.</strong></div>)}
              {view.secondVoteQueued && view.phase === "OPEN_VOTING" && <div className="tv-banner is-prince" role="status"><strong>Troublemaker memanggil voting kedua hari ini!</strong><span className="tv-banner-pill is-gold">VOTING KEDUA</span></div>}
              {princeName && <div className="tv-banner is-prince" role="status"><strong>{princeName} ternyata seorang Pangeran. Eksekusi dibatalkan!</strong><span className="tv-banner-pill is-gold">PANGERAN</span></div>}
            </div>
            <Roster view={view} deaths={deaths} />
          </div>}
        </div>

        {/* Live moderator subtitle bar (docs/03 §3). */}
        <p className="tv-narration" aria-live="polite">{night ? <MoonIcon /> : <MegaphoneIcon />}<span>{narration.subtitle || (narration.enabled ? "…" : "Suara dimatikan. Ketuk ikon speaker agar TV menjadi narator.")}</span></p>
      </>}
    </section>
    <SiteFooter left="WEREWOLF · TV" right="Layar baca-saja: role baru terbuka saat permainan selesai" />
  </main>;
}
