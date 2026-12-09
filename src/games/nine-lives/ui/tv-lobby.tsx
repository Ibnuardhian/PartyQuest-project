import { TvWaitingLobby, type TvLobbyMember } from "@/components/tv/tv-waiting-lobby";
import { playerColorHex } from "@/games/nine-lives/theme";

/** Nine Lives' TV before a round: the shared waiting lobby with two fan cards behind the QR and the 0 and 9 corners. */
export function TvLobby({ code, inviteKey, members, minPlayers, maxPlayers }: { code: string; inviteKey?: string | null; members: readonly TvLobbyMember[]; minPlayers: number; maxPlayers: number }) {
  return <TvWaitingLobby code={code} inviteKey={inviteKey} members={members} minPlayers={minPlayers} maxPlayers={maxPlayers}
    caption="Scan QR pakai kamera HP untuk ambil 4 kartumu"
    seatColor={playerColorHex}
    decor={{
      behind: <><span className="nl-tvl-fan is-a" aria-hidden="true" /><span className="nl-tvl-fan is-b" aria-hidden="true" /></>,
      frame: <><span className="nl-tvl-corner is-tl" aria-hidden="true">0</span><span className="nl-tvl-corner is-br" aria-hidden="true">9</span></>,
    }} />;
}
