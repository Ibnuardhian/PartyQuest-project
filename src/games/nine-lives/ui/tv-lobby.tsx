import type { CSSProperties } from "react";
import { QrCode } from "@/components/site/qr-code";
import { playerColorHex } from "@/games/nine-lives/theme";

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

/** TV before a round: a large square join QR on the left, the room code, seats, and readiness on the right. */
export function TvLobby({ code, members, minPlayers, maxPlayers }: { code: string; members: readonly TvLobbyMember[]; minPlayers: number; maxPlayers: number }) {
  const seats = lobbySeatCount(members.length, maxPlayers);
  const status = lobbyStatus(members, minPlayers);
  return <section className="nl-tvl" aria-labelledby="nl-tvl-code">
    <figure className="nl-tvl-qrcard">
      <span className="nl-tvl-fan is-a" aria-hidden="true" />
      <span className="nl-tvl-fan is-b" aria-hidden="true" />
      <div className="nl-tvl-frame">
        <span className="nl-tvl-corner is-tl" aria-hidden="true">0</span>
        <span className="nl-tvl-corner is-br" aria-hidden="true">9</span>
        <QrCode path={`/room/${code}`} label="Pindai untuk bergabung" className="nl-tvl-qr" />
      </div>
      <figcaption className="nl-tvl-scan"><PhoneIcon />Scan QR pakai kamera HP untuk ambil 4 kartumu</figcaption>
    </figure>
    <div className="nl-tvl-info">
      <p className="nl-tvl-capacity"><PeopleIcon />LOBI TERBUKA · {minPlayers}–{maxPlayers} PEMAIN</p>
      <strong className="nl-tvl-code" id="nl-tvl-code" aria-label={`Kode room ${code.split("").join(" ")}`}>{code}</strong>
      <h2 className="nl-tvl-heading">Pemain bergabung <span>({members.length} / {maxPlayers})</span></h2>
      <ol className="nl-tvl-seats">
        {Array.from({ length: seats }, (_, index) => {
          const member = members[index];
          if (!member) return <li key={`empty-${index}`} className="nl-tvl-seat is-empty">+ Menunggu pemain · Kursi #{index + 1}</li>;
          return <li key={`${member.name}-${index}`} className={`nl-tvl-seat${member.online ? "" : " is-offline"}`} style={{ "--seat": playerColorHex(member.color) } as CSSProperties}>
            <span className="nl-tvl-name">{member.name}</span>
            {member.isHost && <span className="nl-tvl-badge is-host"><CrownIcon />HOST</span>}
            {member.ready && <span className="nl-tvl-badge is-ready"><CheckIcon />Siap</span>}
            {!member.online && <span className="nl-tvl-badge">Offline</span>}
          </li>;
        })}
      </ol>
      <p className={`nl-tvl-status is-${status.tone}`} role="status">{status.tone === "ready" ? <CheckIcon /> : <HourglassIcon />}{status.text}</p>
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

function HourglassIcon() {
  return <svg {...svg}><path d="M6 2.5h12M6 21.5h12" /><path d="M7.5 2.5c0 4.5 4.5 5.5 4.5 9.5s-4.5 5-4.5 9.5M16.5 2.5c0 4.5-4.5 5.5-4.5 9.5s4.5 5 4.5 9.5" /></svg>;
}
