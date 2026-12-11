"use client";

import { useEffect, useRef, useState } from "react";
import { makeTapGrid } from "@/games/werewolf/ui/fake-tap-layout";
import { pickNightActivityForSeat } from "@/games/werewolf/ui/night-activities";
import { useCooldown } from "@/games/werewolf/ui/use-cooldown";

/** Deals a grid and an activity together so the goal always matches that activity's own step count (never
    reshuffling mid-chore): clamped to however many tiles are actually on screen for a small lobby. The activity
    is assigned by seat position, not `random`, so simultaneous Fake Tap screens are guaranteed different
    instead of occasionally landing on the same one by chance; the tile grid itself can stay random, since its
    shuffled numbers carry no information either way. */
function dealRound(size: number, random: () => number, seatIndex: number, turn: number) {
  const activity = pickNightActivityForSeat(seatIndex, turn);
  const grid = makeTapGrid(size, random);
  return { activity, grid: { ...grid, goal: Math.min(grid.tiles.length, activity.steps.length) } };
}

/**
 * Fake Tap mini-game for alive players outside their turn (docs/03 §2.2). It uses the same tile grid as the
 * real target picker, with numbers instead of names, so tapping reveals nothing about who is acting.
 * `size` is the number of tiles the real picker would show; the parent re-keys this component when it changes.
 * `seatIndex` (this player's own position among all players, stable for the round) decides which activity
 * this player gets, offset by `nightNumber` so it also varies night to night: different players are
 * guaranteed different activities at any given moment, not merely likely to be.
 * The panel is only rendered on the client (after the first game snapshot), so shuffling in the initializer is safe.
 */
export function FakeTap({ size, seatIndex, nightNumber }: { size: number; seatIndex: number; nightNumber: number }) {
  /** Bumped on every reshuffle so the tiles are new elements and appear one by one again, and so this player's
      own activity moves on to the next one in sequence instead of repeating forever. */
  const [round, setRound] = useState(0);
  const [deal, setDeal] = useState(() => dealRound(size, Math.random, seatIndex, nightNumber));
  const { activity, grid } = deal;
  const [next, setNext] = useState(1);
  const timer = useRef<number | null>(null);
  // Every tap (right or wrong) locks the grid briefly, like a real action, so it cannot be mashed.
  const { cooling, start: cool } = useCooldown();

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  function reshuffle() {
    const nextRound = round + 1;
    setDeal(dealRound(size, Math.random, seatIndex, nightNumber + nextRound));
    setNext(1);
    setRound(nextRound);
  }

  function tap(number: number) {
    if (cooling) return;
    cool();
    if (number !== next) return;
    setNext(number + 1);
    if (number < grid.goal) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(reshuffle, 400);
  }

  const stepLabel = (number: number) => number <= activity.steps.length ? `${number}. ${activity.steps[number - 1]}` : String(number);
  return <div className="ww-panel ww-fake-tap">
    <p className="ww-night-hint">{activity.label}: ketuk langkah sesuai urutan nomornya.</p>
    <div className="ww-targets is-staggered" role="group" aria-label="Ketuk langkah sesuai urutan">
      {grid.tiles.map((number, index) => <button
        key={`${round}-${number}`}
        style={{ "--i": index } as React.CSSProperties}
        type="button"
        className={`ww-target${number < next && number <= grid.goal ? " is-selected" : ""}`}
        aria-pressed={number < next && number <= grid.goal}
        disabled={cooling}
        onClick={() => tap(number)}
      ><span>{stepLabel(number)}</span></button>)}
    </div>
    <button type="button" className="ww-button" disabled={cooling} onClick={() => { cool(); reshuffle(); }}>Lewati giliran</button>
  </div>;
}
