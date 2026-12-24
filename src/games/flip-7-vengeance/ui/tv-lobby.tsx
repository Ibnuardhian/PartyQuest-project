import { TvWaitingLobby, type TvLobbyMember } from "@/components/tv/tv-waiting-lobby";

/** Flip 7: Vengeance's TV before a round: the shared waiting lobby in the game's red theme with a card-suit corner frame. */
export function TvLobby({ code, inviteKey, members, minPlayers, maxPlayers }: { code: string; inviteKey?: string | null; members: readonly TvLobbyMember[]; minPlayers: number; maxPlayers: number }) {
  return <TvWaitingLobby code={code} inviteKey={inviteKey} members={members} minPlayers={minPlayers} maxPlayers={maxPlayers}
    caption="Scan QR pakai kamera HP untuk ambil kartu pertamamu"
    decor={{
      behind: <><span className="f7v-tvl-card is-a" aria-hidden="true" /><span className="f7v-tvl-card is-b" aria-hidden="true" /></>,
      frame: <><span className="f7v-tvl-corner is-tl" aria-hidden="true">7</span><span className="f7v-tvl-corner is-br" aria-hidden="true">13</span></>,
    }} />;
}
