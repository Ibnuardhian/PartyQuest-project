"use client";

import { useEffect, useRef, useState } from "react";
import { advanceActivityStep, NIGHT_ACTIVITIES, numberActivitySteps, sampleNightActivities, shuffle, type NightActivity, type NumberedStep } from "@/games/werewolf/ui/night-activities";
import { useCooldown } from "@/games/werewolf/ui/use-cooldown";

/** A low-profile decoy menu for players who are not taking the current night action. */
export function FakeTap() {
  const [options, setOptions] = useState(() => sampleNightActivities());
  const [activity, setActivity] = useState<NightActivity | null>(null);
  const [steps, setSteps] = useState<NumberedStep[]>([]);
  const [expected, setExpected] = useState(1);
  const [wrong, setWrong] = useState<number | null>(null);
  const timer = useRef<number | null>(null);
  const errorTimer = useRef<number | null>(null);
  const { cooling, start: cool } = useCooldown();
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); if (errorTimer.current !== null) window.clearTimeout(errorTimer.current); }, []);
  function returnToMenu() { if (timer.current !== null) window.clearTimeout(timer.current); setActivity(null); setSteps([]); setExpected(1); setWrong(null); setOptions(sampleNightActivities()); }
  function choose(selected: NightActivity) { setActivity(selected); setSteps(shuffle(numberActivitySteps(selected.steps))); setExpected(1); }
  function tapStep(stepNumber: number) {
    if (cooling || !activity) return;
    cool();
    if (stepNumber !== expected) { setWrong(stepNumber); if (errorTimer.current !== null) window.clearTimeout(errorTimer.current); errorTimer.current = window.setTimeout(() => setWrong(null), 350); return; }
    setWrong(null); const result = advanceActivityStep(expected, stepNumber, steps.length); setExpected(result.nextStep);
    if (result.complete) timer.current = window.setTimeout(returnToMenu, 400);
  }
  return <div className="ww-panel ww-fake-tap">
    <p className="ww-night-hint">{activity ? `${activity.label}: ketuk langkah sesuai urutannya.` : "Ingin melakukan apa malam ini?"}</p>
    {activity ? <div className="ww-targets is-staggered is-compact" role="group" aria-label="Ketuk langkah sesuai urutan">
      {steps.map((step, index) => { const done = step.stepNumber < expected; return <button key={`${activity.id}-${step.stepNumber}`} style={{ "--i": index } as React.CSSProperties} type="button" className={`ww-target${done ? " is-selected" : ""}${wrong === step.stepNumber ? " is-error" : ""}`} aria-pressed={done} disabled={cooling || done} onClick={() => tapStep(step.stepNumber)}><span>{step.label}</span></button>; })}
    </div> : <div className="ww-targets is-staggered is-compact" role="group" aria-label="Aktivitas malam">
      {options.map((option, index) => <button key={option.id} style={{ "--i": index } as React.CSSProperties} type="button" className="ww-target" disabled={cooling} onClick={() => choose(option)}><span>{index + 1}. {option.label}</span></button>)}
    </div>}
    <button type="button" className="ww-button" disabled={cooling} onClick={() => { cool(); returnToMenu(); }}>Lewati giliran</button>
  </div>;
}
