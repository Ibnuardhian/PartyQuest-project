import Link from "next/link";
import { SiteHeader } from "@/components/site/site-chrome";
import { StatusScreen } from "@/components/ui/status-screen";
import type { Metadata } from "next";
import { cache } from "react";
import { getGameModule } from "@/games/registry";
import { normalizeRoomCode } from "@/lib/room-code";
import { requireGuest } from "@/lib/auth/require-guest";
import { findRoomByCode, isActiveMember } from "@/lib/rooms/repository";
import { gameTitle } from "@/lib/site-icons";

export const dynamic = "force-dynamic";

function Missing({ code, message }: { code: string; message: string }) {
  return <main className="page-shell catalog-page"><SiteHeader />
    <StatusScreen title={message} text="Buka lagi dari lobi room. Kalau room sudah berakhir, minta kode baru ke host.">
      <a className="st-button" href={`/room/${code}`}>Kembali ke lobi</a>
      <Link className="st-button is-quiet" href="/">Kembali ke katalog</Link>
    </StatusScreen></main>;
}

/** The room, only for an active member (cached per request, shared by the metadata and the page). */
const memberRoom = cache(async (code: string) => {
  const [found, guest] = await Promise.all([findRoomByCode(code).catch(() => null), requireGuest()]);
  return found && guest && (await isActiveMember(found.id, guest.userId).catch(() => false)) ? found : null;
});

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = normalizeRoomCode((await params).code);
  const room = code ? await memberRoom(code) : null;
  const game = room ? getGameModule(room.game_key) : undefined;
  return game ? { title: gameTitle(game.title) } : {};
}

/** Dispatches to the room's game. The game component fetches its own authorized view. */
export default async function OnlinePlayPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ session?: string }> }) {
  const [{ code: rawCode }, query] = await Promise.all([params, searchParams]);
  const code = normalizeRoomCode(rawCode);
  if (!code) return <Missing code={rawCode} message="Room tidak ditemukan." />;
  if (!query.session) return <Missing code={code} message="Sesi permainan tidak ditemukan." />;
  // Only members get past this point, and a stranger reads the same line for a missing room as for someone else's.
  // Private state is still checked by the API.
  const room = await memberRoom(code);
  if (!room) return <Missing code={code} message="Room tidak ditemukan." />;
  const OnlineGame = room ? getGameModule(room.game_key)?.OnlineGame : undefined;
  if (!OnlineGame) return <Missing code={code} message="Permainan room ini belum tersedia." />;
  return <OnlineGame roomCode={code} sessionId={query.session} />;
}
