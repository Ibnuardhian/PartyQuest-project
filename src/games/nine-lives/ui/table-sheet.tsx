import type { CSSProperties, ReactNode } from "react";
import { BUST_LIMIT, type NineLivesPublicState, type PublicPlayer } from "@/games/nine-lives/contract";
import { playerColorHex, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import { cardBackground } from "@/games/nine-lives/ui/card-face";
import { CLOCK_WARNING_MS, clockLeftMs, formatClock, secondsUntil } from "@/games/nine-lives/ui/clock";
import { BurstIcon, CardsIcon, chipText, CrownIcon, TrophyIcon } from "@/games/nine-lives/ui/phone-parts";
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
    if (player.id === lastId) return pub.activeSuperStealByPlayerId === player.id ? <i className="nl-role is-steal">SIAGA RAMPAS 9</i> : <i className="nl-role is-prev">MAIN TERAKHIR</i>;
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
            <span className="nl-row-name"><i className="nl-dot" style={{ background: playerColorHex(player.color) }} />{player.name}{player.id === viewerId && <em className="nl-me">Kamu</em>}</span>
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
    <div className="nl-pile-card"><small>Pot Jarahan</small><b>{pub.discardPileCount} <span>Kartu</span></b>{potNote ? <em>{potNote}</em> : last ? <em><b className="nl-chip" style={{ "--nl-card-bg": cardBackground(last) } as CSSProperties}>{chipText(last)}</b></em> : <em>Belum ada kartu</em>}</div>
  </div>;
}

/** "Papan Meja" sheet body: total ring + piles, the direction strip, and the player rows. */
export function TableSheetBody({ pub, viewerId, now }: { pub: NineLivesPublicState; viewerId: string; now: number | null }) {
  const forward = pub.direction === 1;
  return <div className="nl-tsheet">
    <div className="nl-tsheet-top"><TotalRing pub={pub} /><PileCards pub={pub} /></div>
    <p className={`nl-dir-strip ${forward ? "is-cw" : "is-ccw"}`}>{forward ? "↻ URUTAN GILIRAN: KE BAWAH (Searah Jarum Jam)" : "↺ PUTAR BALIK: URUTAN KE ATAS (Berlawanan Arah)"}</p>
    <PlayerRows pub={pub} viewerId={viewerId} now={now} />
  </div>;
}

/** Status pill for the sheet header. */
export function turnPill(pub: NineLivesPublicState, viewerId: string) {
  if (pub.phase !== "PLAYING") return null;
  const turn = pub.players[pub.currentTurnIndex];
  return turn?.id === viewerId ? { mine: true, text: "GILIRAN KAMU" } : { mine: false, text: `Menunggu ${turn?.name ?? "pemain"}` };
}

/** The bust event: hero card, loot transfer, deck and pot, and the scores with their change. */
export function BustPanel({ pub, viewerId, now }: { pub: NineLivesPublicState; viewerId: string; now: number | null }) {
  const bust = pub.lastBust;
  if (!bust) return null;
  const busted = nameOf(pub, bust.bustPlayerId);
  const choosing = pub.phase === "SUPER_STEAL_SELECT";
  const seconds = secondsUntil(pub.phaseDeadlineAt, now);
  const gain = bust.stolenScoreCards + bust.sweptDiscardCards;
  const delta: Record<string, number> = {};
  if (!choosing) {
    if (bust.victimPlayerId && bust.stolenScoreCards) delta[bust.victimPlayerId] = -bust.stolenScoreCards;
    if (gain) delta[bust.receiverPlayerId] = (delta[bust.receiverPlayerId] ?? 0) + gain;
  }
  const you = (id: string | null) => id === viewerId ? "Kamu" : nameOf(pub, id);
  const victim = bust.victimPlayerId;
  return <section className="nl-bust" aria-label="Pemain meledak">
    <div className="nl-bust-hero" role="status">
      <TotalRing pub={pub} bust />
      <div className="nl-bust-copy">
        <h2><BurstIcon /> {busted.toUpperCase()} MELEDAK!</h2>
        <p>{choosing ? `${nameOf(pub, pub.activeSuperStealByPlayerId)} sedang memilih siapa yang dirampas${seconds !== null ? ` (${seconds} dtk)` : ""}.` : `Total melewati batas 9. Babak baru dimulai dari ${busted}.`}</p>
      </div>
    </div>
    {!choosing && <div className="nl-loot" aria-label="Perpindahan rampasan">
      {bust.superSteal && <span className="nl-loot-badge">RAMPAS 9</span>}
      <div className="nl-loot-flow">
        <span className="nl-loot-box is-loss"><b>{victim ? you(victim) : "Tidak ada korban"}</b><small>{victim ? `-${bust.stolenScoreCards} Poin` : "Tanpa rampasan poin"}</small></span>
        <span className="nl-loot-plus" aria-hidden="true">+</span>
        <span className="nl-loot-box"><b>Pot</b><small>+{bust.sweptDiscardCards} Kartu</small></span>
        <span className="nl-flow-arrow" aria-hidden="true" />
        <span className="nl-loot-box is-gain"><b>{you(bust.receiverPlayerId)}</b><small>+{gain} Poin</small></span>
      </div>
    </div>}
    <PileCards pub={pub} potNote={choosing ? undefined : "Baru dikosongkan"} />
    <PlayerRows pub={pub} viewerId={viewerId} now={now} delta={delta} startsRoundId={choosing ? null : bust.bustPlayerId} />
  </section>;
}
