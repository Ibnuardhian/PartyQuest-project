import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import "@/dev/dev-kit.css";
import { devToolsMode, safeDevPath } from "@/dev/access";
import { unlockDev } from "@/app/dev/actions";

export const metadata: Metadata = { title: "Dev sandbox", robots: { index: false, follow: false } };

export default async function DevUnlockPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const target = safeDevPath(next);
  const mode = devToolsMode();
  if (mode === "off") notFound();
  if (mode === "open") redirect(target);
  return <main className="dev-index">
    <h1>Dev sandbox</h1>
    <form action={unlockDev} className="dev-unlock">
      <input type="hidden" name="next" value={target} />
      <label>Password dev<input type="password" name="password" autoComplete="off" autoFocus required /></label>
      <button type="submit">Masuk</button>
      {error && <p role="alert">Password salah atau terlalu banyak percobaan. Coba lagi sebentar.</p>}
    </form>
  </main>;
}
