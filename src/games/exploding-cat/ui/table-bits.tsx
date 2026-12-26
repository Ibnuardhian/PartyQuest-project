/** Small pictures on the table: the turn order arrow, face-down cards, and the attack fire. No rules here. */

import { CardBack } from "./card";
import { fireLevel } from "./screen";

/** Which way turns run along the player list: 1 to the right, -1 to the left. */
export function TurnArrow({ direction }: { direction: 1 | -1 }) {
  return <svg className="ec-arrow" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={`Giliran berjalan ke ${direction === 1 ? "kanan" : "kiri"}`}>
    <path d={direction === 1 ? "M3 12h17M13 5l7 7-7 7" : "M21 12H4M11 5l-7 7 7 7"} />
  </svg>;
}

/** Another hand, face down. With `onPick` one tap takes a card; without, it is only a picture of how many there are. */
export function CardBacks({ count, charmAt = null, disabled, onPick }: { count: number; charmAt?: number | null; disabled?: boolean; onPick?: (index: number) => void }) {
  return <ul className={onPick ? "ec-backs" : "ec-backs is-watch"} aria-label={onPick ? "Kartu tertutup" : undefined} aria-hidden={onPick ? undefined : true}>
    {Array.from({ length: count }, (_, index) => <li key={index}>{onPick
      ? <button type="button" disabled={disabled} aria-label={`Kartu ${index + 1}${index === charmAt ? " (Godcat)" : ""}`} onClick={() => onPick(index)}><CardBack charm={index === charmAt} /></button>
      : <CardBack />}</li>)}
  </ul>;
}

/** The chance that the next draw knocks a player out, as a half dial: it takes less room than a bar across the table. */
export function RiskGauge({ percent, label }: { percent: number; label: string }) {
  const arc = "M8 50a42 42 0 0184 0";
  return <div className="ec-gauge" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}%`}>
    <svg viewBox="0 0 100 56" aria-hidden="true">
      <path className="ec-gauge-track" d={arc} />
      {percent > 0 && <path className="ec-gauge-fill" d={arc} pathLength={100} strokeDasharray={`${percent} 100`} />}
    </svg>
    <b aria-hidden="true">{percent}%</b>
    <span aria-hidden="true">Risiko</span>
  </div>;
}

const FLAME = "M50 4C58 26 84 40 84 66a34 30 0 01-68 0c0-14 7-24 15-32 1 10 5 15 11 17C38 33 42 16 50 4z";

/** Draws still owed after an attack, on a fire that grows with them. Nothing for an ordinary turn. */
export function AttackFire({ turns, name }: { turns: number; name: string }) {
  const level = fireLevel(turns);
  if (!level) return null;
  return <p className={`ec-fire is-l${level}`}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {/* Each flame is placed by its group: the flicker is a CSS transform, which would replace the path's own. */}
      {level > 1 && <><g transform="translate(-22 40) scale(.6)"><path d={FLAME} fill="var(--ec-out)" /></g><g transform="translate(62 40) scale(.6)"><path d={FLAME} fill="var(--ec-out)" /></g></>}
      <path d={FLAME} fill="var(--ec-out)" />
      <g transform="translate(22 40) scale(.56)"><path d={FLAME} fill="var(--ec-in)" /></g>
    </svg>
    <b className="ec-fire-number" aria-hidden="true">{turns}</b>
    <span>{name}: {turns} kali tarik</span>
  </p>;
}
