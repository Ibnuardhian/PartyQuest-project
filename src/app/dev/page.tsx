import Link from "next/link";
import type { Metadata } from "next";
import "@/dev/dev-kit.css";
import { requireDevAccess } from "@/dev/guard";
import { DEV_GAMES } from "@/games/dev-games";

export const metadata: Metadata = { title: "Dev sandbox", robots: { index: false, follow: false } };

/** Index of the hands-on test benches. Open in development; in production a 404 unless ENABLE_DEV_TOOLS=1 or DEV_TOOLS_PASSWORD is set (then behind the password page). */
export default async function DevIndexPage() {
  await requireDevAccess("/dev");
  return <main className="dev-index">
    <h1>Dev sandbox</h1>
    <p>Coba tampilan dan alur game tanpa memulai room sungguhan.</p>
    {DEV_GAMES.map((game) => <Link key={game.key} href={`/dev/${game.key}`}>{game.title}<small>{game.note}</small></Link>)}
  </main>;
}
