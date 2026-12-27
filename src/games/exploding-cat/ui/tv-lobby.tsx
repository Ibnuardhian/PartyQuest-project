import { TvWaitingLobby, type TvLobbyMember } from "@/components/tv/tv-waiting-lobby";

/** Exploding Cat's TV before a round: the shared waiting lobby in the game's theme. */
export function TvLobby({ code, inviteKey, members, minPlayers, maxPlayers }: { code: string; inviteKey?: string | null; members: readonly TvLobbyMember[]; minPlayers: number; maxPlayers: number }) {
  return <TvWaitingLobby code={code} inviteKey={inviteKey} members={members} minPlayers={minPlayers} maxPlayers={maxPlayers}
    caption="Scan QR pakai kamera HP untuk ikut main" />;
}
