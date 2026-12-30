import type { CSSProperties, ReactNode } from "react";
import { BotTag } from "@/components/ui/bot-tag";
import { BUST_ANIMATION_MS, BUST_LIMIT, type NineLivesPublicState } from "@/games/nine-lives/contract";
import { playerColorHex, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import { CardFace } from "@/games/nine-lives/ui/card-face";
import { CLOCK_WARNING_MS, clockLeftMs, formatClock, secondsUntil } from "@/games/nine-lives/ui/clock";
import { BoltIcon, BurstIcon, CardsIcon, CrownIcon, TrophyIcon } from "@/games/nine-lives/ui/phone-parts";
import { bustDeltas, bustSummary, DeltaPill } from "@/games/nine-lives/ui/table-sheet";
import { TvLeaderboard } from "@/games/nine-lives/ui/final";
import { TweenNumber } from "@/components/ui/tween-number";
import { flowPlayers, turnRoleIds } from "@/games/nine-lives/ui/turn-flow";

const nameOf = (pub: NineLivesPublicState, id: string | null) => pub.players.find((player) => player.id === id)?.name ?? "Pemain";
const colorOf = (pub: NineLivesPublicState, id: string | null) => playerColorHex(pub.players.find((player) => player.id === id)?.color);

/** Direction pill for the TV header. */
export function DirectionPill({ direction }: { direction: 1 | -1 }) {
  return direction === 1
    ? <span className="nl-tv-dir is-cw">↻ SEARAH JARUM JAM</span>
    : <span className="nl-tv-dir is-ccw">↺ REVERSE AKTIF</span>;
}

/** Previous or next player beside the total, with a one-word caption. */
function TvSlot({ pub, id, caption }: { pub: NineLivesPublicState; id: string; caption: string }) {
  return <span className="nl-tv-slot"><span className="nl-tv-slot-name"><i className="nl-dot" style={{ background: colorOf(pub, id) }} />{nameOf(pub, id)}</span><small>{caption}</small></span>;
}

/** The one line under the arena: Curi 9 alert, bust explanation, or a reserved empty slot so nothing jumps. */
function EventBanner({ pub, now }: { pub: NineLivesPublicState; now: number | null }) {
  const bust = pub.lastBust;
  let content: ReactNode = null;
  let kind = "";
  if (pub.phase === "SUPER_STEAL_SELECT" && bust) {
    const seconds = secondsUntil(pub.phaseDeadlineAt, now);
    kind = "is-bust";
    content = <><BurstIcon /> <b>{nameOf(pub, bust.bustPlayerId)} meledak!</b> <BoltIcon /> {nameOf(pub, pub.activeSuperStealByPlayerId)} mengaktifkan Curi 9 dan memilih target di HP{seconds !== null ? ` (${seconds} dtk)` : ""}.</>;
  } else if (pub.phase === "BUST_ANIMATION" && bust) {
    kind = "is-bust";
    const seconds = secondsUntil(pub.phaseDeadlineAt, now);
    const remaining = now === null || !pub.phaseDeadlineAt ? BUST_ANIMATION_MS : Math.max(0, Date.parse(pub.phaseDeadlineAt) - now);
    content = <><BurstIcon /> <b>{nameOf(pub, bust.bustPlayerId)} meledak!</b> {bustSummary(pub, null)}. Babak baru dimulai dari {nameOf(pub, bust.bustPlayerId)}{seconds !== null ? ` dalam ${seconds}d` : ""}.<span className="nl-countdown-track is-tv" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.round((remaining / BUST_ANIMATION_MS) * 100))}%` }} /></span></>;
  } else if (pub.phase === "PLAYING" && pub.activeSuperStealByPlayerId) {
    const owner = nameOf(pub, pub.activeSuperStealByPlayerId);
    kind = "is-steal";
    content = <><BoltIcon /> <b>SIAGA CURI 9 · MILIK {owner.toUpperCase()}</b> (kalau {nameOf(pub, pub.players[pub.currentTurnIndex]?.id ?? null)} meledak)</>;
  }
  return <div className="nl-tv-event-slot">{content && <p className={`nl-tv-event ${kind}`} role="status">{content}</p>}</div>;
}

/** Single-row turn track: players in seat order, arrows that follow the direction, big stats. */
function TurnTrack({ pub, viewerId, now }: { pub: NineLivesPublicState; viewerId?: string; now: number | null }) {
  const { turnId, nextId, lastId, skippedId } = turnRoleIds(pub);
  const top = Math.max(...pub.players.map((player) => player.scoreCount));
  const forward = pub.direction === 1;
  const deltas = bustDeltas(pub);
  return <ol className="nl-track" aria-label="Pemain menurut urutan duduk">
    {pub.players.map((player, index) => {
      const left = clockLeftMs(pub, player, now);
      const winner = pub.phase === "GAME_OVER" && pub.winnerIds.includes(player.id);
      const role = pub.phase === "PLAYING" ? (player.id === turnId ? <i className="nl-role is-active">AKTIF</i> : player.id === nextId ? <i className="nl-role is-next">BERIKUTNYA</i> : player.id === lastId ? (pub.activeSuperStealByPlayerId === player.id ? <i className="nl-role is-steal">SIAGA CURI</i> : <i className="nl-role is-prev">MAIN TERAKHIR</i>) : player.id === skippedId ? <i className="nl-role is-skip">DILEWATI</i> : null)
        : pub.phase !== "GAME_OVER" && pub.bustPlayerId === player.id ? <i className="nl-role is-start">MELEDAK</i> : null;
      return <li key={player.id} className="nl-track-item">
        <div data-nl-player={player.id} className={`nl-pcard${player.id === turnId ? " is-turn" : ""}${winner ? " is-winner" : ""}`} style={{ "--nl-player": playerColorHex(player.color) } as CSSProperties}>
          <span className="nl-pcard-bar" aria-hidden="true" />
          <span className="nl-pcard-name"><span>{player.name}</span><BotTag id={player.id} />{player.id === viewerId && <em className="nl-me">Kamu</em>}{top > 0 && player.scoreCount === top && <span className="nl-crown" title="Poin terbanyak"><CrownIcon /></span>}</span>
          <span className="nl-pcard-role">{role}{!pub.untimed && <small className={left < CLOCK_WARNING_MS ? "is-low" : ""}>Jam {formatClock(left)}</small>}</span>
          <span className="nl-pcard-stats"><span className="nl-pcard-hand" title="Kartu di tangan"><CardsIcon /> <b>{player.handCount}</b></span><span className="nl-pcard-score" title="Tumpukan Poin"><TrophyIcon /> <b><TweenNumber value={player.scoreCount} delay={900} /></b>{deltas[player.id] ? <DeltaPill value={deltas[player.id]!} /> : null}</span></span>
        </div>
        {index < pub.players.length - 1 && <span className={`nl-tv-conn${forward ? "" : " is-back"}`} aria-hidden="true" />}
      </li>;
    })}
  </ol>;
}

/** Shared screen: Deck | total with turn context | Pot in one row, the event line, then the turn track. */
export function TvBoard({ pub, now }: { pub: NineLivesPublicState; now: number | null }) {
  if (pub.phase === "GAME_OVER") return <TvLeaderboard pub={pub} />;
  const bust = pub.phase === "BUST_ANIMATION" || pub.phase === "SUPER_STEAL_SELECT" ? pub.lastBust : null;
  const zone = bust ? "bust" : totalZone(pub.currentTotal);
  const tone = TOTAL_ZONES[zone];
  const shown = bust ? `${bust.bustTotal}!` : String(pub.currentTotal);
  const forward = pub.direction === 1;
  const turn = pub.phase === "PLAYING" ? pub.players[pub.currentTurnIndex] : null;
  const { prev, next, prevIsLast } = flowPlayers(pub);
  const left = forward ? prev : next;
  const right = forward ? next : prev;
  const prevCaption = prevIsLast ? "Main Terakhir" : "Sebelumnya";
  const last = pub.topDiscardCard;
  const bannerColor = turn ? playerColorHex(turn.color) : "#64748B";
  const bannerText = bust ? `${nameOf(pub, bust.bustPlayerId).toUpperCase()} MELEDAK` : turn ? `GILIRAN ${turn.name.toUpperCase()}` : "";

  return <div className="nl-tv-board">
    <div className="nl-tv-arena">
      <section className="nl-tv-col nl-tv-deck" aria-label="Tumpukan Tarik" data-nl-deck>
        <h3>Tumpukan Tarik</h3>
        <span className="nl-tv-back" aria-hidden="true" />
        <b className="nl-tv-big"><TweenNumber value={pub.drawPileCount} ms={400} /></b>
        <span className="nl-tv-label">Kartu Tersisa</span>
        <small>Kartu ke-{pub.cardsDrawnFromPile} dari {pub.initialDrawPileCount}</small>
      </section>

      <section className="nl-tv-col nl-tv-center" aria-label="Total meja">
        <p key={bannerText} className="nl-tv-turn" style={{ "--nl-player": bannerColor } as CSSProperties} role="status">{bannerText}</p>
        <div className="nl-tv-flow">
          <TvSlot pub={pub} id={left.id} caption={forward ? prevCaption : "Berikutnya"} />
          <span className={`nl-flow-arrow${forward ? "" : " is-back"}`} aria-hidden="true" />
          <span className={`nl-total nl-total-tv is-${zone}`} style={{ "--nl-zone": tone.color, "--nl-zone-bg": zone === "bust" ? "#FEF2F2" : tone.background, "--nl-zone-ink": zone === "bust" ? "#DC2626" : tone.text } as CSSProperties} role="img" aria-label={`Total meja ${shown}, batas ${BUST_LIMIT}, ${tone.label}`}>
            {bust ? <><b key={shown} className="nl-num-pop">{shown}</b><i className="nl-ring-pill">MELEDAK</i></> : <><small>TOTAL MEJA</small><b key={shown} className="nl-num-pop">{shown}</b></>}
          </span>
          <span className={`nl-flow-arrow${forward ? "" : " is-back"}`} aria-hidden="true" />
          <TvSlot pub={pub} id={right.id} caption={forward ? "Berikutnya" : prevCaption} />
        </div>
      </section>

      <section className="nl-tv-col nl-tv-pot" aria-label="Pot Jarahan" data-nl-pot>
        <h3>Pot Jarahan</h3>
        {last ? <span key={last.id} className="nl-card-drop"><CardFace card={last} size="lg" /></span> : <span className="nl-pile-empty nl-tv-empty" aria-hidden="true" />}
        <span className="nl-tv-gold">Isi Pot: {pub.discardPileCount} Kartu</span>
        <small className="nl-tv-by">{last && pub.lastPlayedByPlayerId ? <>Dimainkan oleh: <i className="nl-dot" style={{ background: colorOf(pub, pub.lastPlayedByPlayerId) }} /> <b>{nameOf(pub, pub.lastPlayedByPlayerId)}</b></> : pub.lastBust && pub.discardPileCount === 0 ? "Pot baru dikosongkan" : "Belum ada kartu dimainkan"}</small>
      </section>
    </div>

    <EventBanner pub={pub} now={now} />
    <TurnTrack pub={pub} now={now} />
  </div>;
}
