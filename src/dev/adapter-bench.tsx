"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { OnlineGameServer } from "@/games/online-game";
import { act, advanceTime, createAdapterSandbox, DEV_HOST_ID, isDevError, isFinished, playScenario, runBots, sessionView, skipTime, stepBots, tvPayload, type AdapterSandbox, type DevBots, type DevScenario } from "@/dev/adapter-sandbox";
import { fail, installDevFetch, ok } from "@/dev/dev-fetch";
import { DevBar, DevButton, DevCheck, DevField, DevPage, DevStage, type DevLayout } from "@/dev/dev-kit";

type AutoPlay = "off" | "slow" | "fast";
const AUTO_MS: Record<Exclude<AutoPlay, "off">, number> = { slow: 4000, fast: 1200 };

export interface AdapterBenchProps {
  title: string;
  game: OnlineGameServer;
  /** The game's own online screen; it talks to the sandbox through the normal session API paths. */
  Screen: ComponentType<{ roomCode: string; sessionId: string }>;
  /** The shared-screen (TV) view, for games that have one. */
  Tv?: ComponentType<{ code: string }>;
  /** Valid room settings for a new round (the sandbox has no lobby to pick them in). */
  settings: unknown;
  /** Stand-in players; without them the bench still works, you just play every seat by hand ("Lihat sebagai"). */
  bots?: DevBots;
  /** Ready-made situations, one button each. */
  scenarios?: DevScenario[];
  /** Optional game log: plain lines for what changed between two public states (`now` is the sandbox clock). */
  describe?: (previous: unknown, next: unknown, now: number) => string[];
  /** Start playing by itself (bots take every seat) at this speed instead of waiting for the "Putar otomatis" menu. */
  autoStart?: Exclude<AutoPlay, "off">;
  /** With autoplay on, deal a new round a few seconds after a game ends, so the bench keeps running. */
  loop?: boolean;
  /**
   * The screens reload by themselves on a window "focus" event (and the TV polls), so autoplay can update them in place
   * instead of remounting them. Keeps per-screen memory (sounds, effect bursts, flights) working the way it does in a room.
   */
  liveScreens?: boolean;
}

/**
 * Generic hands-on bench for any online game: it runs the game's `OnlineGameServer` adapter in this tab and answers
 * the game screen's session requests itself, so the screen, the flow, and time-based phases can be tried without a
 * room, a database, or other phones. Per game you only supply the adapter, the screen, settings, and optional bots.
 */
export default function AdapterBench({ title, game, Screen, Tv, settings, bots, scenarios, describe, autoStart, loop, liveScreens }: AdapterBenchProps) {
  const [settingsText, setSettingsText] = useState(() => JSON.stringify(settings, null, 1));
  const [playerCount, setPlayerCount] = useState(Math.min(game.maxPlayers, Math.max(game.minPlayers, 5)));
  const [sandbox, setSandbox] = useState<AdapterSandbox | null>(null);
  const [viewerId, setViewerId] = useState(DEV_HOST_ID);
  const [layout, setLayout] = useState<DevLayout>("player");
  const [autoPlay, setAutoPlay] = useState<AutoPlay>(bots && autoStart ? autoStart : "off");
  const [epoch, setEpoch] = useState(0);
  const [note, setNote] = useState("");
  const latest = useRef<AdapterSandbox | null>(null);
  const viewer = useRef(viewerId);
  const tvOn = useRef(false);
  /** Earlier states (newest last) for "Mundur"; `at` lets the restored state keep the time it had left. */
  const history = useRef<Array<{ sandbox: AdapterSandbox; at: number; logLen: number }>>([]);
  const [steps, setSteps] = useState(0);
  const [log, setLog] = useState<Array<{ id: number; text: string }>>([]);
  const logRef = useRef<Array<{ id: number; text: string }>>([]);
  const logId = useRef(0);
  const setLogged = useCallback((entries: Array<{ id: number; text: string }>) => { logRef.current = entries; setLog(entries); }, []);
  const [paused, setPaused] = useState(false);
  /** Autoplay skips the seat shown in "Lihat sebagai", so you play that seat by hand while the bots take the rest. */
  const [manualSeat, setManualSeat] = useState(false);
  const manualRef = useRef(false);
  const commit = useCallback((next: AdapterSandbox | null, options: { silent?: boolean; log?: boolean } = {}) => {
    const previous = latest.current;
    if (describe && next && options.log !== false && (!previous || previous.version !== next.version)) {
      let lines: string[] = [];
      try { lines = describe(previous?.publicState ?? null, next.publicState, Date.now() + next.clockOffset); } catch { lines = ["(log gagal membaca perubahan ini)"]; }
      if (lines.length > 0) setLogged([...logRef.current, ...lines.map((text) => ({ id: (logId.current += 1), text }))].slice(-300));
    }
    if (!options.silent && previous && next && next !== previous) {
      history.current.push({ sandbox: previous, at: Date.now(), logLen: logRef.current.length });
      if (history.current.length > 300) history.current.shift();
      setSteps(history.current.length);
    }
    latest.current = next;
    setSandbox(next);
  }, [describe, setLogged]);
  /** A control changed the game from outside the screen: remount it so it loads the new state. */
  const refresh = useCallback((next: AdapterSandbox | null) => { commit(next); setEpoch((value) => value + 1); }, [commit]);
  /** Autoplay steps: update the screens in place when they can reload themselves, otherwise remount them. */
  const advance = useCallback((next: AdapterSandbox | null) => {
    if (!liveScreens) { refresh(next); return; }
    commit(next);
    window.dispatchEvent(new Event("focus"));
  }, [commit, liveScreens, refresh]);
  const hasTv = Boolean(Tv && game.publicView);
  const tvConnected = layout !== "player" && hasTv;

  useEffect(() => { viewer.current = viewerId; tvOn.current = tvConnected; manualRef.current = manualSeat; }, [viewerId, tvConnected, manualSeat]);

  const start = useCallback(() => {
    let parsed: unknown;
    try { parsed = JSON.parse(settingsText); } catch { setNote("Pengaturan bukan JSON yang valid."); return; }
    const created = createAdapterSandbox(game, playerCount, parsed);
    if (isDevError(created)) { setNote(`Tidak bisa memulai: ${created.message}`); return; }
    setViewerId(DEV_HOST_ID);
    history.current = [];
    setSteps(0);
    setLogged([]);
    latest.current = null;
    refresh(created);
    setNote("Ronde baru dibagikan.");
  }, [game, playerCount, refresh, setLogged, settingsText]);

  /** Jumps to a ready-made situation; "Mundur" returns to the game as it was. */
  function jump(scenario: DevScenario) {
    let parsed: unknown;
    try { parsed = JSON.parse(settingsText); } catch { setNote("Pengaturan bukan JSON yang valid."); return; }
    const built = playScenario(game, playerCount, parsed, scenario);
    if (isDevError(built)) { setNote(`Skenario gagal: ${built.message}`); return; }
    setAutoPlay("off");
    setPlayerCount(built.sandbox.members.length);
    viewer.current = built.viewerId;
    setViewerId(built.viewerId);
    commit(built.sandbox, { log: false });
    setLogged([...logRef.current, { id: (logId.current += 1), text: `Skenario: ${scenario.name}` }]);
    setEpoch((value) => value + 1);
    setNote(`Skenario: ${scenario.name}.`);
  }

  // Create the first round on mount (after the fetch bridge below is in place).
  useEffect(() => {
    const first = window.setTimeout(start, 0);
    return () => window.clearTimeout(first);
    // Only once: later restarts go through the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Answer the screen's session requests from the sandbox, the way the server would.
  useEffect(() => installDevFetch(({ method, path, body }) => {
    const current = latest.current;
    if (!current) return null;
    if (path === "/api/sessions/dev/view" && method === "GET") {
      const advanced = advanceTime(current);
      if (advanced !== current) commit(advanced);
      const view = sessionView(advanced, viewer.current, { tvConnected: tvOn.current });
      return "data" in view ? ok(view.data) : fail(view.error.status, view.error.code, view.error.message);
    }
    if (path === "/api/sessions/dev/actions" && method === "POST") {
      const request = body as { expectedVersion?: number; action?: Record<string, unknown> } | null;
      const result = act(current, viewer.current, request?.action ?? {}, request?.expectedVersion);
      if (result.error) return fail(result.error.status, result.error.code, result.error.message);
      commit(result.sandbox);
      return ok(result.data);
    }
    if (path === "/api/rooms/DEV/tv" && method === "GET") return ok(tvPayload(advanceTime(current)));
    // No live event stream here: the screens fall back to polling.
    if (path === "/api/rooms/DEV/events") return fail(404, "dev_no_events", "Tidak ada event di sandbox.");
    return null;
  }), [commit]);

  useEffect(() => {
    if (autoPlay === "off" || !bots) return;
    const timer = window.setInterval(() => {
      const current = latest.current;
      if (!current) return;
      if (isFinished(current)) { if (!loop) setAutoPlay("off"); return; }
      if (manualRef.current) {
        // Your seat waits for you; time is not skipped (it would burn your clock), real time ends timed phases.
        const played = runBots(current, bots, viewer.current);
        if (played.version !== current.version) advance(played);
        return;
      }
      advance(stepBots(current, bots, null));
    }, AUTO_MS[autoPlay]);
    return () => window.clearInterval(timer);
  }, [autoPlay, bots, loop, advance]);

  // Loop mode: a finished game restarts after a short pause while autoplay is on.
  const finished = sandbox ? isFinished(sandbox) : false;
  useEffect(() => {
    if (!loop || autoPlay === "off" || !finished) return;
    const timer = window.setTimeout(start, 6000);
    return () => window.clearTimeout(timer);
  }, [loop, autoPlay, finished, start]);

  /** Takes the game back `count` steps, with the same time left as at that moment. */
  function back(count: number) {
    let target: { sandbox: AdapterSandbox; at: number; logLen: number } | undefined;
    for (let index = 0; index < count && history.current.length > 0; index += 1) target = history.current.pop();
    if (!target) { setNote("Belum ada langkah untuk dimundurkan."); return; }
    setSteps(history.current.length);
    setLogged(logRef.current.slice(0, target.logLen));
    latest.current = { ...target.sandbox, clockOffset: target.sandbox.clockOffset - (Date.now() - target.at) };
    // A scenario can change the player count, so the seat being watched may not exist in the restored game.
    if (!target.sandbox.members.some((member) => member.userId === viewer.current)) setViewerId(DEV_HOST_ID);
    refresh(latest.current);
    setNote(`Mundur ${count} langkah.`);
  }

  // Paused: the sandbox clock stands still (deadlines do not fire). A countdown already on screen may keep drawing.
  useEffect(() => {
    if (!paused) return;
    let last = Date.now();
    const timer = window.setInterval(() => {
      const current = latest.current;
      const now = Date.now();
      if (current) commit({ ...current, clockOffset: current.clockOffset - (now - last) }, { silent: true });
      last = now;
    }, 200);
    return () => window.clearInterval(timer);
  }, [paused, commit]);

  const members = sandbox?.members ?? [];
  const phase = sandbox ? String((sandbox.publicState as { phase?: unknown }).phase ?? "") : "";

  return <DevPage>
    <DevBar title={`Dev sandbox · ${title} · fase ${phase || "…"}${sandbox && isFinished(sandbox) ? " (selesai)" : ""}`} note={note || "Mainkan layar di bawah. Tombol di sini mengubah game dari luar layar."}>
      <DevField label="Pemain"><input type="number" min={game.minPlayers} max={game.maxPlayers} value={playerCount} onChange={(event) => setPlayerCount(Number(event.target.value) || game.minPlayers)} /></DevField>
      <DevButton onClick={start}>Mulai ulang</DevButton>
      <DevField label="Lihat sebagai"><select value={viewerId} onChange={(event) => { setViewerId(event.target.value); setEpoch((value) => value + 1); }}>
        {members.map((member) => <option key={member.userId} value={member.userId}>{member.displayName}{member.userId === DEV_HOST_ID ? " (host)" : ""}</option>)}
      </select></DevField>
      {hasTv && <DevField label="Tampilan"><select value={layout} onChange={(event) => { setLayout(event.target.value as DevLayout); setEpoch((value) => value + 1); }}>
        <option value="player">Pemain saja</option><option value="both">Pemain + TV</option><option value="tv">TV saja</option>
      </select></DevField>}
      {bots && <DevButton onClick={() => sandbox && refresh(runBots(sandbox, bots, viewerId))}>Bot beraksi</DevButton>}
      {bots && <DevButton onClick={() => sandbox && refresh(stepBots(sandbox, bots, viewerId))}>Lanjut satu langkah</DevButton>}
      <DevCheck label="Jeda waktu (fase tidak lanjut)" checked={paused} onChange={setPaused} />
      <DevButton onClick={() => back(1)} disabled={steps === 0}>Mundur 1 langkah ({steps})</DevButton>
      <DevButton onClick={() => back(5)} disabled={steps === 0}>Mundur 5</DevButton>
      {[30, 120, 600].map((seconds) => <DevButton key={seconds} onClick={() => sandbox && refresh(skipTime(sandbox, seconds))}>Maju {seconds >= 120 ? `${seconds / 60} mnt` : `${seconds} dtk`}</DevButton>)}
      {bots && <DevCheck label="Kursi yang dilihat main manual" checked={manualSeat} onChange={setManualSeat} />}
      {bots && <DevField label="Putar otomatis"><select value={autoPlay} onChange={(event) => setAutoPlay(event.target.value as AutoPlay)}>
        <option value="off">Mati</option><option value="slow">Pelan (4 dtk/langkah)</option><option value="fast">Cepat (1,2 dtk/langkah)</option>
      </select></DevField>}
      {scenarios && <details className="dev-scenarios" open>
        <summary>Skenario ({scenarios.length})</summary>
        {[...Map.groupBy(scenarios, (scenario) => scenario.group ?? "Lainnya")].map(([group, items]) => <details key={group} className="dev-group">
          <summary>{group} ({items.length})</summary>
          <div>{items.map((scenario) => <DevButton key={scenario.name} onClick={() => jump(scenario)}>{scenario.name}</DevButton>)}</div>
        </details>)}
      </details>}
      <DevField label="Pengaturan ronde (JSON)"><textarea rows={3} cols={34} value={settingsText} onChange={(event) => setSettingsText(event.target.value)} /></DevField>
    </DevBar>
    {describe && <details className="dev-log" open>
      <summary>Log permainan ({log.length})</summary>
      {log.length === 0 ? <p>Belum ada kejadian.</p> : <ol reversed>{[...log].reverse().map((entry) => <li key={entry.id} className={entry.text.startsWith("BUST") || entry.text.startsWith("Skor") ? "is-key" : ""}>{entry.text}</li>)}</ol>}
    </details>}
    {sandbox && <DevStage layout={layout === "tv" && !hasTv ? "player" : layout}
      player={<Screen key={`p-${viewerId}-${epoch}`} roomCode="DEV" sessionId="dev" />}
      tv={Tv ? <Tv key={`t-${epoch}`} code="DEV" /> : undefined} />}
  </DevPage>;
}
