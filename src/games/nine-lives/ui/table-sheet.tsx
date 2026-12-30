import type { CSSProperties, ReactNode } from "react";
import { BotTag } from "@/components/ui/bot-tag";
import { BUST_ANIMATION_MS, BUST_LIMIT, type NineLivesPublicState, type PublicPlayer } from "@/games/nine-lives/contract";
import { playerColorHex, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import { cardBackground } from "@/games/nine-lives/ui/card-face";
import { CLOCK_WARNING_MS, clockLeftMs, formatClock, secondsUntil } from "@/games/nine-lives/ui/clock";
import { BurstIcon, CardsIcon, chipText, CrownIcon, PlusIcon, TrophyIcon } from "@/games/nine-lives/ui/phone-parts";
import { TweenNumber } from "@/components/ui/tween-number";
import { turnRoleIds } from "@/games/nine-lives/ui/turn-flow";

const nameOf = (pub: NineLivesPublicState, id: string | null) => pub.players.find((player) => player.id === id)?.name ?? "Pemain";

/** Colored ring with the table total; `size` is 84 in the sheets. */
function TotalRing({ pub, bust }: { pub: NineLivesPublicState; bust?: boolean }) {
  const zone = bust ? "bust" : totalZone(pub.currentTotal);
  const tone = TOTAL_ZONES[zone];
  const shown = bust && pub.lastBust ? `${pub.lastBust.bustTotal}!` : String(pub.currentTotal);
  return <span className={`nl-total nl-total-sm is-${zone}`} style={{ "--nl-zone": tone.color, "--nl-zone-bg": zone === "bust" ? "#FEF2F2" : tone.background, "--nl-zone-ink": zone === "bust" ? "#DC2626" : tone.text } as CSSProperties} role="img" aria-label={bust ? `Meledak di ${shown}` : `Total meja ${shown} dari ${BUST_LIMIT}, ${tone.label}`}>
    <b>{shown}</b><small>{bust ? "MELEDAK (> 9)" : `/ ${BUST_LIMIT}`}</small>
  </span>;
}

interface RowOptions { viewerId: string; now: number | null; delta?: Record<string, number>; startsRoundId?: string | null }

/** Players in seat order with turn roles, fixed-width stats, a crown for the top score, and arrows that follow the direction. */
function PlayerRows({ pub, viewerId, now, delta, startsRoundId }: { pub: NineLivesPublicState } & RowOptions) {
  const count = pub.players.length;
  const { turnId, nextId, lastId, skippedId } = turnRoleIds(pub);
  const top = Math.max(...pub.players.map((player) => player.scoreCount));
  const arrow = pub.direction === 1 ? "↓" : "↑";

  const role = (player: PublicPlayer): ReactNode => {
    if (startsRoundId === player.id) return <i className="nl-role is-start">MULAI BABAK BARU</i>;
    if (player.id === turnId) return <i className="nl-role is-active">AKTIF</i>;
    if (player.id === nextId) return <i className="nl-role is-next">BERIKUTNYA</i>;
    if (player.id === lastId) return pub.activeSuperStealByPlayerId === player.id ? <i className="nl-role is-steal">SIAGA CURI 9</i> : <i className="nl-role is-prev">MAIN TERAKHIR</i>;
    if (player.id === skippedId) return <i className="nl-role is-skip">DILEWATI</i>;
    return null;
  };

  return <ol className="nl-rows" aria-label="Pemain menurut urutan duduk">
    {pub.players.map((player, index) => {
      const left = clockLeftMs(pub, player, now);
      const change = delta?.[player.id];
      return <li key={player.id} className="nl-row-wrap">
        <div className={`nl-row${player.id === turnId ? " is-turn" : ""}`} style={{ "--nl-player": playerColorHex(player.color) } as CSSProperties}>
          <span className="nl-row-who">
            <span className="nl-row-name"><i className="nl-dot" style={{ background: playerColorHex(player.color) }} />{player.name}<BotTag id={player.id} />{player.id === viewerId && <em className="nl-me">Kamu</em>}</span>
            <span className="nl-row-meta">{role(player)}{!pub.untimed && <small className={left < CLOCK_WARNING_MS ? "is-low" : ""}>{formatClock(left)}</small>}</span>
          </span>
          <span className="nl-row-stat" title="Kartu di tangan"><CardsIcon /><b>{player.handCount}</b></span>
          <span className="nl-row-stat nl-row-score" title="Tumpukan Poin"><TrophyIcon /><b>{player.scoreCount}</b>{top > 0 && player.scoreCount === top && <span className="nl-crown" title="Poin terbanyak"><CrownIcon /></span>}{change ? <small className={change > 0 ? "is-up" : "is-down"}>{change > 0 ? `+${change}` : change}</small> : null}</span>
        </div>
        {index < count - 1 && <span className="nl-row-arrow" aria-hidden="true">{arrow}</span>}
      </li>;
    })}
  </ol>;
}

/** Deck and Pot side by side. */
function PileCards({ pub, potNote }: { pub: NineLivesPublicState; potNote?: string }) {
  const last = pub.topDiscardCard;
  return <div className="nl-pile-pair">
    <div className="nl-pile-card"><small>Sisa Deck</small><b>{pub.drawPileCount} <span>Kartu</span></b><em>Ke-{pub.cardsDrawnFromPile} dari {pub.initialDrawPileCount}</em></div>
    <div className="nl-pile-card" data-nl-pot><small>Pot Jarahan</small><b>{pub.discardPileCount} <span>Kartu</span></b>{potNote ? <em>{potNote}</em> : last ? <em><b className="nl-chip" style={{ "--nl-card-bg": cardBackground(last) } as CSSProperties}>{chipText(last)}</b></em> : <em>Belum ada kartu</em>}</div>
  </div>;
}

/** "Papan Meja" sheet body: total ring + piles, the direction strip, and the player rows. */
export function TableSheetBody({ pub, viewerId, now }: { pub: NineLivesPublicState; viewerId: string; now: number | null }) {
  const forward = pub.direction === 1;
  return <div className="nl-tsheet">
    <div className="nl-tsheet-top"><TotalRing pub={pub} /><PileCards pub={pub} /></div>
    <p className={`nl-dir-strip ${forward ? "is-cw" : "is-ccw"}`}>{forward ? "↻ URUTAN GILIRAN: KE BAWAH (Searah Jarum Jam)" : "↺ REVERSE: URUTAN KE ATAS (Berlawanan Arah)"}</p>
    <PlayerRows pub={pub} viewerId={viewerId} now={now} />
  </div>;
}

/** Status pill for the sheet header. */
export function turnPill(pub: NineLivesPublicState, viewerId: string) {
  if (pub.phase !== "PLAYING") return null;
  const turn = pub.players[pub.currentTurnIndex];
  return turn?.id === viewerId ? { mine: true, text: "GILIRAN KAMU" } : { mine: false, text: `Menunggu ${turn?.name ?? "pemain"}` };
}

/** Score change per player after a bust: the victim loses what was stolen, the receiver gains stolen cards plus the Pot. */
export function bustDeltas(pub: NineLivesPublicState): Record<string, number> {
  const bust = pub.lastBust;
  const delta: Record<string, number> = {};
  if (!bust || pub.phase === "SUPER_STEAL_SELECT") return delta;
  if (bust.victimPlayerId && bust.stolenScoreCards) delta[bust.victimPlayerId] = -bust.stolenScoreCards;
  const gain = bust.stolenScoreCards + bust.sweptDiscardCards;
  if (gain) delta[bust.receiverPlayerId] = (delta[bust.receiverPlayerId] ?? 0) + gain;
  return delta;
}

/** One sentence for the transaction: who took how many points from whom, plus the Pot. */
export function bustSummary(pub: NineLivesPublicState, viewerId: string | null): string {
  const bust = pub.lastBust;
  if (!bust) return "";
  const who = (id: string | null) => id !== null && id === viewerId ? "Kamu" : nameOf(pub, id);
  const stolen = bust.stolenScoreCards;
  const swept = bust.sweptDiscardCards;
  const receiver = who(bust.receiverPlayerId);
  const pot = swept ? ` + ${swept} kartu Pot` : "";
  if (stolen > 0 && bust.victimPlayerId) return `${receiver} mencuri ${stolen} poin ${who(bust.victimPlayerId) === "Kamu" ? "kamu" : who(bust.victimPlayerId)}${pot} (Total +${stolen + swept} Poin)`;
  return swept ? `${receiver} mengambil ${swept} kartu Pot (Total +${swept} Poin)` : `${receiver} tidak mendapat poin`;
}

/** Red ring with only the bust total inside; the word MELEDAK sits on its lower lip so nothing overflows the circle. */
export function BustRing({ total }: { total: number }) {
  return <span className="nl-bust-ring" role="img" aria-label={`Meledak di ${total}`}><b>{total}!</b><i>MELEDAK</i></span>;
}

/** Progress bar and text counting down to the next round. */
export function BustCountdown({ pub, now, name }: { pub: NineLivesPublicState; now: number | null; name: string }) {
  const seconds = secondsUntil(pub.phaseDeadlineAt, now);
  const remaining = now === null || !pub.phaseDeadlineAt ? BUST_ANIMATION_MS : Math.max(0, Date.parse(pub.phaseDeadlineAt) - now);
  const pct = Math.min(100, Math.round((remaining / BUST_ANIMATION_MS) * 100));
  return <div className="nl-countdown">
    <p>Babak baru dimulai dari <b>{name}</b>{seconds !== null ? ` dalam ${seconds}d...` : " sebentar lagi"}</p>
    <span className="nl-countdown-track" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
  </div>;
}

export function DeltaPill({ value }: { value: number }) {
  return <small className={`nl-delta-pill ${value > 0 ? "is-up" : "is-down"}`}>{value > 0 ? <PlusIcon /> : <BurstIcon />}{value > 0 ? `+${value}` : value}</small>;
}

/** Players as a compact two-column grid: name and badge on top, hand count and points (with the change) below. */
function PlayerGrid({ pub, viewerId, delta, startsRoundId }: { pub: NineLivesPublicState; viewerId: string; delta: Record<string, number>; startsRoundId: string | null }) {
  const rank = (player: PublicPlayer) => 1 + pub.players.filter((other) => other.scoreCount > player.scoreCount).length;
  return <ol className="nl-grid" aria-label="Pemain">
    {pub.players.map((player) => {
      const change = delta[player.id];
      const badge = startsRoundId === player.id ? "Babak Baru" : player.id === viewerId ? "Kamu" : `#${rank(player)}`;
      return <li key={player.id} data-nl-player={player.id} className={`nl-gcard${startsRoundId === player.id ? " is-start" : ""}`}>
        <span className="nl-gcard-top"><span className="nl-gcard-name"><i className="nl-dot" style={{ background: playerColorHex(player.color) }} /><span>{player.name}</span><BotTag id={player.id} /></span><em className="nl-gcard-badge">{badge}</em></span>
        <span className="nl-gcard-bottom"><span className="nl-row-stat" title="Kartu di tangan"><CardsIcon /><b>{player.handCount}</b></span><span className="nl-row-stat" title="Tumpukan Poin"><TrophyIcon /><b><TweenNumber value={player.scoreCount} delay={900} /></b>{change ? <DeltaPill value={change} /> : null}</span></span>
      </li>;
    })}
  </ol>;
}

/** The bust event: ring, transaction summary, countdown, before/after scores, piles, and the player grid. */
export function BustPanel({ pub, viewerId, now }: { pub: NineLivesPublicState; viewerId: string; now: number | null }) {
  const bust = pub.lastBust;
  if (!bust) return null;
  const busted = nameOf(pub, bust.bustPlayerId);
  const choosing = pub.phase === "SUPER_STEAL_SELECT";
  const seconds = secondsUntil(pub.phaseDeadlineAt, now);
  const delta = bustDeltas(pub);
  const you = (id: string | null) => id === viewerId ? "Kamu" : nameOf(pub, id);
  const changes = [bust.victimPlayerId && delta[bust.victimPlayerId] ? bust.victimPlayerId : null, delta[bust.receiverPlayerId] ? bust.receiverPlayerId : null].filter((id): id is string => id !== null);
  return <section className="nl-bust" aria-label="Pemain meledak">
    <div className="nl-bust-card" role="status">
      <div className="nl-bust-top">
        <BustRing total={bust.bustTotal} />
        <div className="nl-bust-copy">
          <h2><BurstIcon /> {busted.toUpperCase()} MELEDAK!</h2>
          <p>{choosing ? `${nameOf(pub, pub.activeSuperStealByPlayerId)} sedang memilih siapa yang dicuri${seconds !== null ? ` (${seconds} dtk)` : ""}.` : bustSummary(pub, viewerId)}</p>
        </div>
      </div>
      {!choosing && <BustCountdown pub={pub} now={now} name={busted} />}
    </div>
    {!choosing && changes.length > 0 && <div className="nl-delta" aria-label="Perubahan poin">
      {bust.superSteal && <span className="nl-loot-badge">CURI 9</span>}
      {changes.map((id) => {
        const player = pub.players.find((item) => item.id === id);
        const after = player?.scoreCount ?? 0;
        return <div key={id} className={`nl-delta-card ${delta[id]! > 0 ? "is-gain" : "is-loss"}`}><b>{you(id)}</b><span>{`${after - delta[id]!} → ${after} Poin`}</span><DeltaPill value={delta[id]!} /></div>;
      })}
    </div>}
    <PileCards pub={pub} potNote={choosing ? undefined : "Baru dikosongkan"} />
    <PlayerGrid pub={pub} viewerId={viewerId} delta={delta} startsRoundId={choosing ? null : bust.bustPlayerId} />
  </section>;
}
