import "./tv-lobby.css";
import type { CSSProperties, ReactNode } from "react";
import { QrCode } from "@/components/site/qr-code";
import { invitePath } from "@/lib/room-code";

export interface TvLobbyMember { name: string; online: boolean; ready: boolean; color: string | null; isHost: boolean }

/** Seats drawn on the TV: at least 4, one empty seat after the last player, never more than the room holds. */
export function lobbySeatCount(joined: number, maxPlayers: number) {
  return Math.min(maxPlayers, Math.max(4, joined + 1));
}

/**
 * The one status line under the seats. The host phone can only start once enough players joined and every one of
 * them pressed "Tandai Siap", so the line names whichever of the two is still missing.
 */
export function lobbyStatus(members: readonly TvLobbyMember[], minPlayers: number): { tone: "wait" | "ready"; text: string } {
  const missing = minPlayers - members.length;
  if (missing > 0) return { tone: "wait", text: `Butuh ${missing} pemain lagi untuk mulai` };
  const ready = members.filter((member) => member.ready).length;
  if (ready < members.length) return { tone: "wait", text: `Menunggu semua pemain menekan Tandai Siap (${ready}/${members.length} siap)` };
  const host = members.find((member) => member.isHost)?.name ?? "Host";
  return { tone: "ready", text: `Siap dimulai. ${host} tinggal menekan Mulai Permainan di HP-nya.` };
}

export interface TvWaitingLobbyProps {
  code: string;
  /** The room's invite token, so the join QR opens the room without the typed-code limit. */
  inviteKey?: string | null;
  members: readonly TvLobbyMember[];
  minPlayers: number;
  maxPlayers: number;
  /** The line under the QR card, in the game's words. */
  caption: string;
  /** A game's own decoration: `behind` sits behind the QR card, `frame` on top of its frame (corner badges). */
  decor?: { behind?: ReactNode; frame?: ReactNode };
  /** The seat's accent colour for a member's room colour; without one the theme's `--tvl-accent` is used. */
  seatColor?: (color: string | null) => string | undefined;
}

/**
 * The shared TV screen before a round: a large square join QR on the left, the room code, seats, and readiness on the
 * right. Layout lives in tv-lobby.css; a game only sets the `--tvl-*` colour tokens and passes its decoration.
 */
export function TvWaitingLobby({ code, inviteKey, members, minPlayers, maxPlayers, caption, decor, seatColor }: TvWaitingLobbyProps) {
  const seats = lobbySeatCount(members.length, maxPlayers);
  const status = lobbyStatus(members, minPlayers);
  return <section className={`tvl${seats > 8 ? " is-many" : ""}`} aria-labelledby="tvl-code">
    <figure className="tvl-qrcard">
      {decor?.behind}
      <div className="tvl-frame">
        {decor?.frame}
        <QrCode path={invitePath(code, inviteKey)} label="Pindai untuk bergabung" className="tvl-qr" />
      </div>
      <figcaption className="tvl-scan"><PhoneIcon />{caption}</figcaption>
    </figure>
    <div className="tvl-info">
      <p className="tvl-capacity"><PeopleIcon />LOBI TERBUKA · {minPlayers}–{maxPlayers} PEMAIN</p>
      <strong className="tvl-code" id="tvl-code" aria-label={`Kode room ${code.split("").join(" ")}`}>{code}</strong>
      <h2 className="tvl-heading">Pemain bergabung <span>({members.length} / {maxPlayers})</span></h2>
      <ol className="tvl-seats">
        {Array.from({ length: seats }, (_, index) => {
          const member = members[index];
          if (!member) return <li key={`empty-${index}`} className="tvl-seat is-empty"><span aria-hidden="true">+&nbsp;</span><span className="tvl-long tvl-wait">Menunggu pemain ·&nbsp;</span><span className="tvl-seatno">Kursi #{index + 1}</span></li>;
          const accent = seatColor?.(member.color);
          return <li key={`${member.name}-${index}`} className={`tvl-seat${member.online ? "" : " is-offline"}`} style={accent ? { "--seat": accent } as CSSProperties : undefined}>
            <span className="tvl-name">{member.name}</span>
            {member.isHost && <span className="tvl-badge is-host"><CrownIcon /><span className="tvl-long">HOST</span></span>}
            {member.ready && <span className="tvl-badge is-ready"><CheckIcon /><span className="tvl-long">Siap</span></span>}
            {!member.online && <span className="tvl-badge is-offline"><OfflineIcon /><span className="tvl-long">Offline</span></span>}
          </li>;
        })}
      </ol>
      <p className={`tvl-status is-${status.tone}`} role="status">{status.tone === "ready" ? <CheckIcon /> : <HourglassIcon />}{status.text}</p>
    </div>
  </section>;
}

const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

function PhoneIcon() {
  return <svg {...svg}><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></svg>;
}

function PeopleIcon() {
  return <svg {...svg}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" /></svg>;
}

function CrownIcon() {
  return <svg {...svg}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" /></svg>;
}

function CheckIcon() {
  return <svg {...svg}><path d="M4.5 12.5l5 5 10-11" /></svg>;
}

function OfflineIcon() {
  return <svg {...svg}><path d="M2 8.8a15 15 0 0 1 20 0M5.5 12.4a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0" /><path d="M3 3l18 18" /></svg>;
}

function HourglassIcon() {
  return <svg {...svg}><path d="M6 2.5h12M6 21.5h12" /><path d="M7.5 2.5c0 4.5 4.5 5.5 4.5 9.5s-4.5 5-4.5 9.5M16.5 2.5c0 4.5-4.5 5.5-4.5 9.5s4.5 5 4.5 9.5" /></svg>;
}
