/** Small pictures on the table: the turn order arrow, face-down cards, and the attack notice. No rules here. */

import type { ReactNode } from "react";
import { CARDS, type CardType } from "../cards";
import { CardBack, CardFace } from "./card";
import { fireLevel, riskStage, type AttackNotice } from "./screen";

/** Which way turns run along the player list: 1 to the right, -1 to the left; on a desktop the list is vertical and the arrow is turned (down, up). */
export function TurnArrow({ direction }: { direction: 1 | -1 }) {
  return <svg className="ec-arrow" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={`Giliran berjalan ${direction === 1 ? "maju" : "mundur"} di daftar pemain`}>
    <path d={direction === 1 ? "M3 12h17M13 5l7 7-7 7" : "M21 12H4M11 5l-7 7 7 7"} />
  </svg>;
}

/** The draw pile being shuffled: two halves riffled into each other, twice. Its sound and log line say the same. */
export function ShufflingPile() {
  return <span className="ec-shuffle" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <i key={index} />)}</span>;
}

/**
 * A hand face down. With `onPick` a tap takes (or, with `selected`, picks) a card; without, it is only a picture of how
 * many there are. `marks`: marked positions, with the card where this viewer may see it.
 */
export function CardBacks({ count, charmAt = null, disabled, selected, marks = [], onPick }: { count: number; charmAt?: number | null; disabled?: boolean; selected?: number | null; marks?: ReadonlyArray<{ index: number; type?: CardType }>; onPick?: (index: number) => void }) {
  return <ul className={onPick ? "ec-backs" : "ec-backs is-watch"} aria-label={onPick ? "Kartu tertutup" : undefined} aria-hidden={onPick ? undefined : true}>
    {Array.from({ length: count }, (_, index) => {
      const mark = marks.find((item) => item.index === index);
      const label = `Kartu ${index + 1}${index === charmAt ? " (Godcat)" : ""}${mark ? ` (bertanda${mark.type ? `: ${CARDS[mark.type].name}` : ""})` : ""}`;
      return <li key={index}>{onPick
        ? <button type="button" disabled={disabled} aria-label={label} aria-pressed={selected === undefined ? undefined : selected === index} onClick={() => onPick(index)}>
          {mark?.type ? <CardFace type={mark.type} small quiet /> : <CardBack charm={index === charmAt} />}
          {mark && <span className="ec-card-mark">Tanda</span>}
        </button>
        : <CardBack />}</li>;
    })}
  </ul>;
}

/** The chance that the next draw knocks a player out, as a half dial: it takes less room than a bar across the table. */
export function RiskGauge({ percent, label }: { percent: number; label: string }) {
  const arc = "M8 50a42 42 0 0184 0";
  const stage = riskStage(percent);
  return <div className={`ec-gauge is-${stage.key}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}%, ${stage.name}`}>
    <svg viewBox="0 0 100 56" aria-hidden="true">
      <path className="ec-gauge-track" d={arc} />
      {percent > 0 && <path className="ec-gauge-fill" d={arc} pathLength={100} strokeDasharray={`${percent} 100`} />}
    </svg>
    <b aria-hidden="true">{percent}%</b>
    <span aria-hidden="true">{stage.name}</span>
  </div>;
}

const CHARMS = ["gold-charm", "burnt-charm"] as const;

/**
 * Good vs Evil: the charms lying on the playmat, whole cards on their sides with the heads facing each other. A missing
 * one leaves a grey, nameless slot; who holds it is not said.
 */
export function CharmStrip({ playmat }: { playmat: ReadonlyArray<{ type: CardType }> }) {
  return <ul className="ec-charms" aria-label="Godcat dan Devilcat">{CHARMS.map((type) => playmat.some((card) => card.type === type)
    ? <li key={type}><span className="ec-charm-slot"><CardFace type={type} quiet /></span><b>{CARDS[type].name}</b></li>
    : <li key={type}><span className="ec-charm-slot is-away" aria-hidden="true" /><span className="ec-sr">{CARDS[type].name} tidak ada di alas</span></li>)}</ul>;
}

const FLAME = "M50 4C58 26 84 40 84 66a34 30 0 01-68 0c0-14 7-24 15-32 1 10 5 15 11 17C38 33 42 16 50 4z";

/** Who was attacked and how many turns are still owed, on a flame with the count. Shown until the last one. */
export function AttackBanner({ notice, mine, who }: { notice: AttackNotice; mine: boolean; who: (id: string) => ReactNode }) {
  const level = fireLevel(notice.turns) || 1;
  return <section className={`ec-attack${mine ? " is-mine" : ""} is-l${level}`} aria-label="Serangan">
    <span className="ec-fire" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        {/* Each flame is placed by its group: the flicker is a CSS transform, which would replace the path's own. */}
        {level > 1 && <><g transform="translate(-22 40) scale(.6)"><path d={FLAME} fill="var(--ec-out)" /></g><g transform="translate(62 40) scale(.6)"><path d={FLAME} fill="var(--ec-out)" /></g></>}
        <path d={FLAME} fill="var(--ec-out)" />
        <g transform="translate(22 40) scale(.56)"><path d={FLAME} fill="var(--ec-in)" /></g>
      </svg>
      <b className="ec-fire-number">{notice.turns}</b>
    </span>
    <p>
      <b>{who(notice.victimId)} {notice.card ? `terkena ${CARDS[notice.card].name.replace(/ \(.*\)$/, "")}` : "diserang"}</b>
      <span>{notice.turns > 1 ? `Ambil ${notice.turns} giliran lagi` : "Tinggal 1 giliran lagi"}</span>
      {notice.attackerId && notice.attackerId !== notice.victimId && <span>Dari {who(notice.attackerId)}</span>}
    </p>
  </section>;
}
