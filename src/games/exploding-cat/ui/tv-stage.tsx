"use client";

import "./exploding-cat.css";
import "./tv.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { BotTag, StandIns } from "@/components/ui/bot-tag";
import { QrCode } from "@/components/site/qr-code";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { EXPLODING_CAT_TV_PATH } from "@/games/exploding-cat/paths";
import type { TvLobbyMember } from "@/components/tv/tv-waiting-lobby";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import { CARDS } from "../cards";
import type { ExplodingCatTvView } from "../contract";
import { describeEvent } from "../log";
import { PROFILES, UNTIMED_MS } from "../rules";
import { preloadAssets } from "@/lib/asset-preload";
import { explodingCatAssets } from "./assets";
import { CardBack, CardFace } from "./card";
import { DuelBox, DuelReveal, type Duel } from "./duel";
import { PlayerName, withNames } from "./player-name";
import { mutedAfterPress, announces, attackNotice, describePending, drawRisk, editionLine, eventSound, outLabel, shuffledSince, SHUFFLE_MS, tableStatus, timerState } from "./screen";
import { Countdown } from "./sheet";
import { audioReady, isMuted, playOnce, playSound, setMuted, unlockAudio } from "./sfx";
import { AttackBanner, CharmStrip, RiskGauge, ShufflingPile, TurnArrow } from "./table-bits";
import { TvLobby } from "./tv-lobby";

interface TvData {
  standIns?: string[];
  room: { code: string; status: string; minPlayers: number; maxPlayers: number; inviteKey?: string };
  members: TvLobbyMember[];
  session: { sessionId: string; stateVersion: number; view: ExplodingCatTvView } | null;
  serverNow: number;
}

const REVEAL_MS = 5000;

/** The shared screen: the waiting lobby before a round, the whole table during one. It never receives a hand. */
export default function ExplodingCatTvStage({ code }: { code: string }) {
  const [data, setData] = useState<TvData | null>(null);
  const [error, setError] = useState("");
  const [qr, setQr] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [skew, setSkew] = useState(0);
  const [muted, setMutedState] = useState(false);
  const [ready, setReady] = useState(audioReady);
  const [mixing, setMixing] = useState<number | null>(null);
  const [duel, setDuel] = useState<Duel | null>(null);
  const [shown, setShown] = useState<ExplodingCatTvView["public"]["lastReveal"]>(undefined);
  const newest = useRef<{ sessionId: string; stateVersion: number } | null>(null);
  const heard = useRef<{ sessionId: string; seq: number } | null>(null);
  const duelSeen = useRef<string | null | undefined>(undefined);
  const shownSeen = useRef<string | null | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/rooms/${code}/tv`, { cache: "no-store" });
      const payload = (await response.json()) as { data?: TvData; error?: { message?: string } };
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Data TV belum dapat dimuat."); return; }
      // Polls can resolve out of order; a new round starts its versions low again.
      const next = payload.data.session;
      if (next && newest.current?.sessionId === next.sessionId && next.stateVersion < newest.current.stateVersion) return;
      newest.current = next && { sessionId: next.sessionId, stateVersion: next.stateVersion };
      setSkew(payload.data.serverNow - Date.now());
      setData(payload.data);
      setError("");
    } catch {
      setError("Koneksi terputus, mencoba lagi…");
    }
  }, [code]);

  useRoomEvents(code, load);

  useEffect(() => {
    const first = window.setTimeout(() => { setMutedState(isMuted()); void load(); }, 0);
    const poll = window.setInterval(() => void load(), 1500);
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    const release = () => void unlockAudio().then(() => setReady(audioReady()));
    // The sound button unlocks by itself: unlocking on its press first would make the click that follows mute.
    const unlock = (event: Event) => {
      if ((event.target as Element).closest?.("[data-sound]")) return;
      release();
    };
    // Sound is on from the start. A browser may hold it until one press: a click or any remote key releases it.
    release();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("pointerup", unlock);
    window.addEventListener("keydown", unlock);
    void preloadAssets(explodingCatAssets());
    return () => {
      window.clearTimeout(first);
      window.clearInterval(poll);
      window.clearInterval(tick);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("pointerup", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [load]);

  const session = data?.session ?? null;
  // One sound and one announcement per new public event; nothing for what was already there on the first view.
  useEffect(() => {
    if (!session) return;
    const { public: table } = session.view;
    const seq = table.log.at(-1)?.seq ?? 0;
    const before = heard.current;
    heard.current = { sessionId: session.sessionId, seq };
    const duelKey = table.log.findLast((event) => event.kind === "duel")?.seq.toString() ?? null;
    const shownKey = table.lastReveal?.seq.toString() ?? null;
    if (before?.sessionId !== session.sessionId) {
      duelSeen.current = duelKey;
      shownSeen.current = shownKey;
      return;
    }
    if (announces(duelSeen.current, duelKey)) setDuel(table.lastDuel);
    duelSeen.current = duelKey ?? duelSeen.current;
    if (announces(shownSeen.current, shownKey)) setShown(table.lastReveal);
    shownSeen.current = shownKey ?? shownSeen.current;
    const fresh = table.log.filter((event) => event.seq > before.seq);
    const out = fresh.findLast((event) => event.kind === "out");
    if (out) playOnce(`pq-ec-boom:${session.sessionId}:${out.seq}`, "boom");
    const mixed = shuffledSince(table.log, before.seq);
    if (mixed !== null) setMixing(mixed);
    const sound = eventSound(fresh.map((event) => event.kind), mixed !== null);
    if (sound) playSound(sound);
  }, [session]);

  const winnerId = session?.view.public.phase === "game-over" ? session.view.public.winnerId : null;
  useEffect(() => {
    if (winnerId) playOnce(`pq-ec-won:${session!.sessionId}`, "win");
  }, [winnerId, session]);

  useEffect(() => {
    if (mixing === null) return;
    const timer = window.setTimeout(() => setMixing(null), SHUFFLE_MS);
    return () => window.clearTimeout(timer);
  }, [mixing]);
  useEffect(() => {
    if (!duel && !shown) return;
    const timer = window.setTimeout(() => { setDuel(null); setShown(undefined); }, REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [duel, shown]);

  const view = session?.view;
  const table = view?.public;
  const duelists = table && (table.phase === "duel-place" || table.phase === "duel-swap") && table.pending?.targetId ? [table.pending.actorId, table.pending.targetId] as const : null;
  const nameOf = (id: string) => view?.players.find((player) => player.id === id)?.name ?? "Pemain";
  const seatOf = (id: string) => (table?.players.findIndex((player) => player.id === id) ?? 0) % 10 + 1;
  const who = (id: string) => <PlayerName seat={seatOf(id) - 1} name={nameOf(id)} />;
  const line = (build: (name: (id: string) => string) => string) => withNames(build, who);

  // The tap that switches locked audio on never mutes it.
  const sound = () => {
    const next = mutedAfterPress(muted, ready);
    setMuted(next);
    setMutedState(next);
    void unlockAudio().then(() => setReady(audioReady()));
  };

  let board = null;
  if (table && view) {
    const remaining = table.deadline === null ? 0 : table.deadline - now - skew;
    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    const bar = table.deadline === null || (table.settings.turnMs === UNTIMED_MS && table.phase !== "pending") ? null : <Countdown key={table.deadline} milliseconds={remaining} />;
    const top = table.discardPile.at(-1);
    const attack = attackNotice(table);
    const knownBombs = table.revealed.findIndex((card) => card.type !== "bomb");
    const bombsOnTop = table.revealed.length === 0 ? 0 : knownBombs < 0 ? table.revealed.length : knownBombs;
    board = <div className="ec-tv-body">
      <section className={`ec-tv-status ${bar ? timerState(seconds, table.phase === "pending") : ""}`}>
        <p role="status"><b>{line((name) => tableStatus(table, view.waitingOnId, name))}</b>{bar && <span className="ec-seconds">{seconds} dtk</span>}</p>
        {bar ?? <span className="ec-countdown is-idle" aria-hidden="true" />}
        {table.phase === "pending" && <p>{line((name) => describePending(table, name))}</p>}
      </section>
      <section className="ec-tv-people" aria-label="Urutan pemain">
        <p className="ec-tv-label">Daftar pemain<TurnArrow direction={table.direction ?? 1} /></p>
        <ul>{table.players.map((player) => <li key={player.id} aria-current={player.id === view.waitingOnId || undefined}>
          <span className={`ec-player${player.id === view.waitingOnId ? " is-turn" : ""}${player.alive ? "" : " is-dead"}`}>
            <b data-seat={seatOf(player.id)}><i className="ec-swatch" aria-hidden="true" />{who(player.id)}<BotTag id={player.id} /></b>
            {/* Zombie Kittens: the eliminated still hold their cards, so their count stays. */}
            {!player.alive && <span className="ec-dead-cat">{table.zombie ? "Gugur" : outLabel(player)}</span>}
            {(player.alive || table.zombie) && <span>{player.handCount} kartu{player.cursed ? ", terkutuk" : ""}{table.stash?.ownerId === player.id ? `, mahkota (${table.stash.count})` : ""}{player.barking ? ", Barking Kitten" : ""}{player.takeThat ? ", I'll Take That" : ""}</span>}
          </span>
        </li>)}</ul>
      </section>

      <div className="ec-tv-center">
        <section className="ec-tv-table" aria-label="Meja">
          <div className="ec-tv-facts">
            {/* The slot stays when nobody owes a turn, so the gauge under it never moves. */}
            <div className="ec-tv-attack">{attack && <AttackBanner notice={attack} mine={false} who={who} />}</div>
            <div className="ec-tv-risk">
              <RiskGauge percent={drawRisk(table)} label={table.imploding ? "Risiko tarikan maut" : "Risiko menarik Exploding Cat"} />
              <p><b>{table.drawPileCount}</b> kartu</p>
            </div>
          </div>
          <div className="ec-tv-pile">
            <span className="ec-tv-card">
              {table.implodingOnTop ? <CardFace type="imploding" quiet /> : <CardBack />}
              {mixing !== null && <ShufflingPile key={mixing} />}
            </span>
            <span>{table.implodingOnTop ? `Di atas: ${CARDS.imploding.name}` : "Tumpukan tarik"}</span>
          </div>
          <div className="ec-tv-pile">
            <span className="ec-tv-card">{top ? <CardFace key={top.id} type={top.type} cardId={top.id} quiet /> : <span className="ec-empty">Belum ada</span>}</span>
            <span>{top ? CARDS[top.type].name : "Buang"}</span>
          </div>
        </section>

        {table.implodingFaceUp && <p className="ec-hint">{CARDS.imploding.name} terbuka ada di tumpukan. Yang menariknya gugur.</p>}
        {bombsOnTop > 0 && <p className="ec-hint">Semua tahu: {bombsOnTop} kartu teratas adalah {CARDS.bomb.name}.</p>}
        {table.profile === "good-vs-evil" && <CharmStrip playmat={table.playmat} />}
      </div>

      <section className="ec-tv-side" aria-label="Kejadian terakhir">
        {view.marked.length > 0 && <div className="ec-tv-marks">
          <p>Kartu bertanda</p>
          <ul>{view.marked.map(({ playerId, card }) => <li key={card.id}><CardFace type={card.type} cardId={card.id} small quiet /><span><b>{who(playerId)}</b>{CARDS[card.type].name}</span></li>)}</ul>
        </div>}
        <p className="ec-tv-label">Kejadian terakhir</p>
        <ol>{table.log.slice(-6).reverse().map((event) => <li key={event.seq}>{line((name) => describeEvent(event, name))}</li>)}</ol>
      </section>
    </div>;
  }

  return <StandIns ids={data?.standIns}><main className="ec-theme ec-tv">
    <header className="ec-tv-head">
      {table ? <button type="button" className="ec-ghost" onClick={() => setQr(true)} aria-label={`Tampilkan kode QR room ${code}`}>ROOM {code}</button> : <span>LOBI TV</span>}
      <h1>Exploding Cat{table && <small>{editionLine(table)}</small>}</h1>
      <button type="button" className={!muted && !ready ? "ec-ghost ec-tv-sound is-held" : "ec-ghost ec-tv-sound"} aria-pressed={!muted} aria-label={muted ? "Suara mati" : ready ? "Suara aktif" : "Suara aktif, tekan sekali untuk membunyikan"} title={!muted && !ready ? "Tekan sekali untuk membunyikan" : muted ? "Suara mati" : "Suara aktif"} data-sound onClick={sound}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" /><path d={muted ? "M17 9l5 6M22 9l-5 6" : "M17 8.5a5 5 0 010 7M19.5 6a9 9 0 010 12"} /></svg>
      </button>
    </header>
    {!data ? error
      ? <StatusScreen title="TV belum bisa membuka room" text={error}><a className="st-button" href={EXPLODING_CAT_TV_PATH}>Hubungkan ulang</a></StatusScreen>
      : <LoadingScreen icon="exploding-cat" title="Membuka room…" /> : board ?? <TvLobby code={code} inviteKey={data?.room.inviteKey} members={data?.members ?? []} minPlayers={data?.room.minPlayers ?? PROFILES["party-pack"].minPlayers} maxPlayers={data?.room.maxPlayers ?? PROFILES["party-pack"].maxPlayers} />}
    {data && error && <p className="ec-error" role="alert">{error}</p>}
    {table?.phase === "game-over" && <div className="ec-tv-winner" role="status">
      <p>{line((name) => tableStatus(table, null, name))}</p>
    </div>}
    {shown && <div className="ec-tv-shown" role="status">
      <p><b>Diperlihatkan ke semua.</b> Nomor 1 ditarik pertama.</p>
      <ol>{shown.cards.map((type, index) => <li key={index}><CardFace type={type} quiet /><span>{index + 1}. {CARDS[type].name}</span></li>)}</ol>
    </div>}
    {duel ? <DuelReveal duel={duel} who={who} /> : duelists && <DuelBox waiting motion={table!.phase === "duel-place" ? "wait" : "deal"} slots={[{ name: who(duelists[0]), face: null }, { name: who(duelists[1]), face: null }]}>
      {line((name) => (table!.phase === "duel-place" ? `${name(duelists[0])} mengatur Godcat dan Devilcat.` : `${name(duelists[1])} memilih tukar atau tidak.`))}
    </DuelBox>}
    {qr && <div className="ec-tv-qr" onClick={() => setQr(false)}>
      <section role="dialog" aria-modal="true" aria-label="Kode QR untuk bergabung" onClick={(event) => event.stopPropagation()}>
        <QrCode path={`/room/${code}`} label="Pindai untuk bergabung" />
        <strong>{code}</strong>
        <button type="button" className="ec-ghost" autoFocus onClick={() => setQr(false)}>Tutup</button>
      </section>
    </div>}
  </main></StandIns>;
}
