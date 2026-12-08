import type { CSSProperties } from "react";
import type { NineLivesPublicState, PlayerStats } from "@/games/nine-lives/contract";
import { playerColorHex } from "@/games/nine-lives/theme";
import { CrownIcon, TrophyIcon } from "@/games/nine-lives/ui/phone-parts";

export const END_REASONS: Record<string, string> = {
  "bust-after-empty-pile": "Ada pemain yang meledak setelah Deck habis.",
  "hand-empty": "Seorang pemain menghabiskan kartu terakhirnya dengan aman.",
  "too-few-players": "Pemain yang tersisa kurang dari dua.",
  "host-restart": "Host mengulang permainan. Semua kembali ke lobi; host bisa mengganti mode lalu mulai lagi.",
};

/** Players by score, highest first; equal scores share a rank (1, 1, 3). Works from public state only, so the TV can use it. */
export function rankPlayers(pub: Pick<NineLivesPublicState, "players">) {
  const sorted = [...pub.players].sort((a, b) => b.scoreCount - a.scoreCount || a.seatIndex - b.seatIndex);
  return sorted.map((player) => ({ player, rank: 1 + sorted.filter((other) => other.scoreCount > player.scoreCount).length }));
}

export function finalTitle(pub: Pick<NineLivesPublicState, "players" | "winnerIds" | "endReason">) {
  if (pub.endReason === "host-restart") return "Permainan diulang";
  if (pub.winnerIds.length > 1) return "Juara bersama";
  return `${pub.players.find((player) => player.id === pub.winnerIds[0])?.name ?? "Pemain"} menang!`;
}

/** TV leaderboard at GAME_OVER: the winner on top, then every player with rank and points. */
export function TvLeaderboard({ pub }: { pub: NineLivesPublicState }) {
  const rows = rankPlayers(pub);
  return <section className="nl-tv-final" aria-label="Papan peringkat">
    <p className="nl-tv-final-kicker">PERMAINAN SELESAI</p>
    <h2>{pub.winnerIds.length > 0 && <CrownIcon />}{finalTitle(pub)}</h2>
    <p className="nl-tv-final-reason">{END_REASONS[pub.endReason ?? ""] ?? ""}</p>
    <ol className={`nl-tv-board-list${rows.length > 5 ? " is-wide" : ""}`}>
      {rows.map(({ player, rank }, index) => <li key={player.id} className={pub.winnerIds.includes(player.id) ? "is-winner" : ""} style={{ "--nl-player": playerColorHex(player.color), "--nl-i": index } as CSSProperties}>
        <span className="nl-tv-rank">#{rank}</span>
        <span className="nl-tv-final-name"><i className="nl-dot" />{player.name}</span>
        <span className="nl-tv-final-score"><TrophyIcon /><b>{player.scoreCount}</b> Poin</span>
        <TrackBadges pub={pub} playerId={player.id} />
      </li>)}
    </ol>
  </section>;
}

export type TrackKind = "bust" | "top" | "plain";
export interface TrackLine { title: string; text: string; kind: TrackKind }

/**
 * Track record for one player from `public.stats`: each line has a nickname and what earned it. The player with the
 * highest value in a category (ties share it) gets the stronger nickname.
 */
export function trackRecord(pub: Pick<NineLivesPublicState, "players" | "stats">, playerId: string): TrackLine[] {
  const stats = pub.stats?.[playerId];
  if (!stats) return [];
  const all = Object.values(pub.stats ?? {});
  const most = (pick: (item: PlayerStats) => number) => Math.max(0, ...all.map(pick));
  const lines: TrackLine[] = [];
  if (stats.busts === 0) lines.push({ title: "Kucing Sakti", text: "Tidak pernah meledak", kind: "top" });
  else if (stats.busts >= 2 && stats.busts === most((item) => item.busts)) lines.push({ title: "Raja Petasan", text: `Meledak ${stats.busts}x, paling sering`, kind: "bust" });
  else lines.push({ title: "Sumbu Pendek", text: `Meledak ${stats.busts}x`, kind: "bust" });
  if (stats.bestBustStreak >= 2) lines.push({ title: "Langganan Meledak", text: `Meledak ${stats.bestBustStreak}x berturut-turut`, kind: "bust" });
  if (stats.biggestGain > 0) {
    const top = stats.biggestGain === most((item) => item.biggestGain);
    lines.push({ title: top ? "Perampok" : "Pemburu Pot", text: `Rampasan terbesar ${stats.biggestGain} poin dalam 1 giliran${top ? " (Tertinggi)" : ""}`, kind: top ? "top" : "plain" });
  }
  if (stats.pointsStolen > 0) {
    const top = stats.pointsStolen === most((item) => item.pointsStolen);
    lines.push({ title: top ? "Raja Copet" : "Tangan Panjang", text: `Mencuri ${stats.pointsStolen} poin lawan`, kind: top ? "top" : "plain" });
  }
  return lines;
}

/** Most telling first: category leaders, then the bust streak and a clean game, then the ordinary lines. */
const BADGE_ORDER = ["Perampok", "Raja Copet", "Raja Petasan", "Langganan Meledak", "Kucing Sakti", "Pemburu Pot", "Tangan Panjang", "Sumbu Pendek"];

/** The one badge a player gets: their most telling track-record line. */
export function trackBadge(pub: Pick<NineLivesPublicState, "players" | "stats">, playerId: string): TrackLine | null {
  const rank = (line: TrackLine) => BADGE_ORDER.indexOf(line.title);
  return [...trackRecord(pub, playerId)].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

export function TrackBadges({ pub, playerId }: { pub: Pick<NineLivesPublicState, "players" | "stats">; playerId: string }) {
  const line = trackBadge(pub, playerId);
  if (!line) return null;
  return <span className="nl-track-badges"><span className={`nl-track-badge is-${line.kind}`}><b>{line.title}</b><span>{line.text}</span></span></span>;
}
