"use client";

import { useState } from "react";
import type { WerewolfView } from "@/games/werewolf/ui/labels";
import { CrosshairIcon } from "@/games/werewolf/ui/tv-icons";
import { abstainLast } from "@/games/werewolf/ui/vote-order";

type Player = WerewolfView["public"]["players"][number];
type Votes = NonNullable<WerewolfView["public"]["lastVoteReveal"]>;

export interface HunterShotProps {
  /** The Hunter's own id (they are never a target). */
  meId: string;
  /** Everyone alive except the Hunter. */
  targets: Player[];
  /** The last open vote, so the Hunter can see who voted against them (null when they fell at night). */
  votes: Votes | null;
  /** Shown instead of the vote list when the Hunter fell at night, e.g. "Korban semalam: Citra." */
  nightResult?: string | null;
  nameOf: (id: string | null | undefined) => string;
  busy: boolean;
  onShoot: (targetId: string) => Promise<void>;
  /** Seconds left on the shot, and the whole length of the shot window (for the shrinking bar). */
  secondsLeft: number | null;
  windowSeconds: number | null;
  /** The narrator is still calling the shot; the clock has not started. */
  speaking?: boolean;
}

/**
 * The Hunter's last shot, as a screen of its own that fits a phone: a short banner instead of the generic
 * "eliminated" card, the vote breakdown tucked in a closed accordion (with a "Memilihmu" dot on each target who voted
 * against the Hunter), a two-column target grid, and a sticky shoot button. Picking a name only selects it; the shot
 * is fired by the button, so a stray tap cannot kill someone. When the timer runs out nobody is hit.
 */
export function HunterShot({ meId, targets, votes, nightResult, nameOf, busy, onShoot, secondsLeft, windowSeconds, speaking = false }: HunterShotProps) {
  const [pick, setPick] = useState<string | null>(null);
  const picked = targets.find((player) => player.id === pick);
  const against = new Set((votes ?? []).filter((vote) => vote.targetId === meId).map((vote) => vote.voterId));
  const left = secondsLeft ?? 0;
  const ratio = speaking || !windowSeconds ? 1 : Math.max(0, Math.min(1, left / windowSeconds));
  return <section className="ww-hunter" aria-label="Tembakan terakhir Pemburu">
    <div className="ww-hunter-banner" role="status">
      <strong>NAPAS TERAKHIR PEMBURU</strong>
      <span>Pilih satu pemain untuk ikut gugur bersamamu sebelum waktu habis.</span>
    </div>
    <div className="ww-hunter-bar" role="progressbar" aria-label="Sisa waktu menembak" aria-valuemin={0} aria-valuemax={windowSeconds ?? 0} aria-valuenow={Math.round(ratio * (windowSeconds ?? 0))}><i style={{ width: `${(ratio * 100).toFixed(1)}%` }} /></div>

    {votes && votes.length > 0
      ? <details className="ww-hunter-votes"><summary>Lihat rincian voting ▾</summary>
          <ul className="ww-matrix">{abstainLast(votes).map((vote) => <li key={vote.voterId} className={vote.targetId ? undefined : "is-abstain"}><span>{nameOf(vote.voterId)}</span><span aria-hidden="true">→</span><strong>{vote.targetId ? nameOf(vote.targetId) : "tidak memilih"}</strong>{vote.weight > 1 && <small>×{vote.weight}</small>}</li>)}</ul>
        </details>
      : nightResult ? <p className="ww-hunter-night">{nightResult}</p> : null}

    {targets.length === 0
      ? <p className="ww-night-hint">Tidak ada target yang dapat dipilih.</p>
      : <div className="ww-hunter-grid">{targets.map((player) => {
          const selected = pick === player.id;
          return <button key={player.id} type="button" className={`ww-hunter-target${selected ? " is-selected" : ""}`} aria-pressed={selected} disabled={busy} onClick={() => setPick(player.id)}>
            <span className="ww-hunter-name">{player.name}</span>
            {against.has(player.id) && <span className="ww-hunter-against"><i aria-hidden="true" />Memilihmu</span>}
            {selected && <CrosshairIcon className="ww-hunter-cross" />}
          </button>;
        })}</div>}

    <div className="ww-hunter-cta">
      <button type="button" className={picked ? "is-ready" : undefined} disabled={busy || !picked} onClick={() => picked && void onShoot(picked.id)}>{picked ? `TEMBAK ${picked.name.toUpperCase()}` : "Pilih target dulu"}</button>
    </div>
  </section>;
}
