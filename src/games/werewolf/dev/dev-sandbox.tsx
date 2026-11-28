"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClassicAction, ClassicRole } from "@/games/werewolf/contract";
import { createSandbox, HOST_ID, JUMP_PHASES, jumpTo, perform, playerSnapshot, runBots, SANDBOX_ROLES, step, tick, tvData, type Sandbox } from "@/games/werewolf/dev/sandbox";
import { DevBar, DevButton, DevCheck, DevField, DevPage, DevStage, type DevLayout } from "@/dev/dev-kit";
import { roleName } from "@/games/werewolf/ui/labels";
import WerewolfOnlineGame from "@/games/werewolf/ui/online-game";
import WerewolfTvStage from "@/games/werewolf/ui/tv-stage";

type AutoPlay = "off" | "slow" | "fast";
const AUTO_MS: Record<Exclude<AutoPlay, "off">, number> = { slow: 4000, fast: 1200 };

/**
 * Hands-on test bench for the Werewolf Classic screens (route `/dev/werewolf`, development only). The real engine
 * runs in this browser tab with bots for the other players, so the player screen, the TV screen, and the whole
 * flow can be tried without creating a room or pairing a TV.
 */
export default function DevSandbox() {
  const [playerCount, setPlayerCount] = useState(8);
  const [advanced, setAdvanced] = useState(true);
  const [viewerRole, setViewerRole] = useState<ClassicRole | "RANDOM">("RANDOM");
  const [sandbox, setSandbox] = useState<Sandbox>(() => createSandbox({ playerCount: 8, advanced: true, viewerRole: "RANDOM", seed: Date.now() % 100000 }));
  const [viewerId, setViewerId] = useState(HOST_ID);
  const [layout, setLayout] = useState<DevLayout>("both");
  const [autoTime, setAutoTime] = useState(true);
  const [autoPlay, setAutoPlay] = useState<AutoPlay>("off");
  const [jump, setJump] = useState(0);
  const [note, setNote] = useState("");
  /** Always the latest state, so a click handler never works from a stale render. */
  const latest = useRef(sandbox);
  const commit = useCallback((next: Sandbox) => { latest.current = next; setSandbox(next); }, []);

  const restart = useCallback(() => {
    commit(createSandbox({ playerCount, advanced, viewerRole, seed: Date.now() % 100000 }));
    setViewerId(HOST_ID);
    setNote("Game baru dimulai.");
  }, [advanced, commit, playerCount, viewerRole]);

  // Phases end on their own deadline, like the server's housekeeping.
  useEffect(() => {
    if (!autoTime) return;
    const timer = window.setInterval(() => {
      const next = tick(latest.current);
      if (next) commit(next);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoTime, commit]);

  // Run-through: the bots play every seat (yours included) and the game moves on by itself.
  useEffect(() => {
    if (autoPlay === "off") return;
    const timer = window.setInterval(() => {
      if (latest.current.state.public.phase === "GAME_OVER") { setAutoPlay("off"); return; }
      commit(step(latest.current));
    }, AUTO_MS[autoPlay]);
    return () => window.clearInterval(timer);
  }, [autoPlay, commit]);

  const players = sandbox.state.public.players;
  const tvOn = layout !== "player";
  const snapshot = useMemo(() => playerSnapshot(sandbox, viewerId, { tvConnected: tvOn }), [sandbox, viewerId, tvOn]);
  const tv = useMemo(() => tvData(sandbox), [sandbox]);
  const bridge = useMemo(() => ({
    snapshot,
    perform: (action: Record<string, unknown>) => {
      const result = perform(latest.current, viewerId, action as ClassicAction);
      commit(result.sandbox);
      return result.error;
    },
  }), [commit, snapshot, viewerId]);
  const devTv = useMemo(() => ({ data: tv as never }), [tv]);

  function botsAct() {
    commit(runBots(latest.current, { exceptId: viewerId }));
    setNote("Bot beraksi untuk semua pemain selain kamu.");
  }

  function next() {
    commit(step(latest.current, { exceptId: viewerId }));
    setNote("Satu langkah: bot beraksi, lalu fase dilewati.");
  }

  function go() {
    const target = JUMP_PHASES[jump]!.target;
    const result = jumpTo(latest.current, target);
    commit(result.sandbox);
    setNote(result.reachedTarget ? `Sampai di “${JUMP_PHASES[jump]!.label}”.` : `Game berakhir atau fase “${JUMP_PHASES[jump]!.label}” tidak terjadi di game ini.`);
  }

  const phase = sandbox.state.public.phase;
  const viewerRoleName = snapshot ? roleName(snapshot.you.role) : "";

  return <DevPage>
    <DevBar title={`Dev sandbox · Werewolf Classic · fase ${phase}${snapshot ? ` · kamu: ${players.find((player) => player.id === viewerId)?.name} (${viewerRoleName})` : ""}`} note={note || "Mainkan sendiri layar di bawah; pemain lain dikendalikan bot saat kamu menekan tombol bot."}>
      <DevField label="Pemain"><input type="number" min={5} max={16} value={playerCount} onChange={(event) => setPlayerCount(Number(event.target.value) || 8)} /></DevField>
      <DevField label="Role saya"><select value={viewerRole} onChange={(event) => setViewerRole(event.target.value as ClassicRole | "RANDOM")}>
        <option value="RANDOM">Acak</option>
        {SANDBOX_ROLES.map((role) => <option key={role} value={role}>{roleName(role)}</option>)}
      </select></DevField>
      <DevCheck label="Mode lanjutan" checked={advanced} onChange={setAdvanced} />
      <DevButton onClick={restart}>Mulai ulang</DevButton>

      <DevField label="Lihat sebagai"><select value={viewerId} onChange={(event) => setViewerId(event.target.value)}>
        {players.map((player) => <option key={player.id} value={player.id}>{player.name} · {roleName(sandbox.state.secret.roles[player.id]!)}{player.alive ? "" : " (mati)"}</option>)}
      </select></DevField>
      <DevField label="Tampilan"><select value={layout} onChange={(event) => setLayout(event.target.value as DevLayout)}>
        <option value="both">Pemain + TV</option><option value="player">Pemain saja</option><option value="tv">TV saja</option>
      </select></DevField>
      <DevCheck label="Waktu berjalan" checked={autoTime} onChange={setAutoTime} />

      <DevButton onClick={botsAct}>Bot beraksi</DevButton>
      <DevButton onClick={next}>Lanjut satu langkah</DevButton>
      <DevField label="Lompat ke"><select value={jump} onChange={(event) => setJump(Number(event.target.value))}>
        {JUMP_PHASES.map((item, index) => <option key={item.label} value={index}>{item.label}</option>)}
      </select></DevField>
      <DevButton onClick={go}>Lompat</DevButton>
      <DevField label="Putar otomatis"><select value={autoPlay} onChange={(event) => setAutoPlay(event.target.value as AutoPlay)}>
        <option value="off">Mati</option><option value="slow">Pelan (4 dtk/langkah)</option><option value="fast">Cepat (1,2 dtk/langkah)</option>
      </select></DevField>
    </DevBar>

    <DevStage layout={layout}
      player={<WerewolfOnlineGame roomCode="DEV" sessionId="dev" dev={bridge} />}
      tv={<WerewolfTvStage code="DEV" dev={devTv} />} />
  </DevPage>;
}
