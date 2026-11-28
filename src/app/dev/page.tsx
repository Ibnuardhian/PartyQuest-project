import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import "@/dev/dev-kit.css";
import { devToolsEnabled } from "@/dev/enabled";
import { DEV_GAMES } from "@/games/dev-games";

export const metadata: Metadata = { title: "Dev sandbox", robots: { index: false, follow: false } };

/** Index of the hands-on test benches. Development only (404 in production unless ENABLE_DEV_TOOLS=1). */
export default function DevIndexPage() {
  if (!devToolsEnabled()) notFound();
  return <main className="dev-index">
    <h1>Dev sandbox</h1>
    <p>Coba tampilan dan alur game tanpa memulai room sungguhan.</p>
    {DEV_GAMES.map((game) => <Link key={game.key} href={`/dev/${game.key}`}>{game.title}<small>{game.note}</small></Link>)}
  </main>;
}
