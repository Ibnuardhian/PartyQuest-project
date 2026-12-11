"use client";

import { useEffect, useRef, useState } from "react";
import { advanceActivityStep, sampleNightActivities, shuffleNightActivitySteps, type NightActivity } from "@/games/werewolf/ui/night-activities";
import { useCooldown } from "@/games/werewolf/ui/use-cooldown";

/** A low-profile decoy menu for players who are not taking the current night action. */
export function FakeTap({ playerCount, playerIndex, nightNumber }: { playerCount: number; playerIndex: number; nightNumber: number }) {
  const [round, setRound] = useState(0);
  const [options, setOptions] = useState(() => sampleNightActivities(playerCount, playerIndex, nightNumber, 0));
  const [activity, setActivity] = useState<NightActivity | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [nextStep, setNextStep] = useState(1);
  const timer = useRef<number | null>(null);
  const { cooling, start: cool } = useCooldown();

  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);

  function returnToMenu() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setActivity(null);
    setSteps([]);
    setNextStep(1);
    const nextRound = round + 1;
    setRound(nextRound);
    setOptions(sampleNightActivities(playerCount, playerIndex, nightNumber, nextRound));
  }

  function choose(selected: NightActivity) {
    setActivity(selected);
    setSteps(shuffleNightActivitySteps(selected.steps, Math.random));
    setNextStep(1);
  }

  function tapStep(number: number) {
    if (cooling || !activity) return;
    cool();
    const result = advanceActivityStep(nextStep, number, steps.length);
    if (number !== nextStep) return;
    setNextStep(result.nextStep);
    if (result.complete) timer.current = window.setTimeout(returnToMenu, 400);
  }

  const compact = options.length >= 5;
  return <div className="ww-panel ww-fake-tap">
    <p className="ww-night-hint">{activity ? `${activity.label}: ketuk langkah sesuai urutannya.` : "Ingin melakukan apa malam ini?"}</p>
    {activity ? <div className="ww-fake-options ww-fake-steps" role="group" aria-label="Ketuk langkah sesuai urutan">
      {steps.map((step, index) => {
        const number = index + 1;
        const selected = number < nextStep;
        return <button key={`${activity.id}-${step}`} type="button" className={`ww-target${selected ? " is-selected" : ""}`} aria-pressed={selected} disabled={cooling} onClick={() => tapStep(number)}>
          <span>{number}. {step}</span>
        </button>;
      })}
    </div> : <div className={`ww-fake-options${compact ? " is-two-column" : ""}`} role="group" aria-label="Aktivitas malam">
      {options.map((option) => <button key={option.id} type="button" className="ww-target" disabled={cooling} onClick={() => choose(option)}>
        <span>{option.label}</span>
      </button>)}
    </div>}
    <button type="button" className="ww-button" disabled={cooling} onClick={() => { cool(); returnToMenu(); }}>Lewati giliran</button>
  </div>;
}
