"use client";

import Link from "next/link";

// Next.js synthesizes its own version of this route when none exists; that implicit route has
// hit a Next 16.4.2 prerender bug (TypeError: Cannot read properties of null (reading
// 'useContext') inside Next's internal LayoutRouter). Shipping our own file avoids it.
// This replaces the root layout entirely (per Next's docs for global-error.tsx), so it renders
// its own <html>/<body> and must stay free of any game or platform dependency that could itself
// fail to render during a top-level crash.
export default function GlobalError() {
  return (
    <html lang="id">
      <body style={{ margin: 0, boxSizing: "border-box", display: "flex", minHeight: "100dvh", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, padding: "32px 20px", textAlign: "center", fontFamily: "'Bricolage Grotesque', Arial, Helvetica, sans-serif", background: "#050914", color: "#f8fafc" }}>
        {/* globals.css is not loaded here, so the platform font is declared again. */}
        <style>{`@font-face { font-family: "Bricolage Grotesque"; font-weight: 200 800; font-display: swap; src: url("/fonts/bricolage-grotesque-latin-var.woff2") format("woff2"); }`}</style>
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG, with no component that could fail here */}
        <img src="/icons/partyquest/icon.svg" width={64} height={64} alt="" />
        <h1 style={{ margin: "8px 0 0", fontSize: "clamp(24px, 5vw, 34px)", lineHeight: 1.15 }}>Terjadi kesalahan</h1>
        <p style={{ margin: 0, maxWidth: "42ch", color: "#94a3b8", lineHeight: 1.55 }}>Halaman ini berhenti di tengah jalan. Muat ulang untuk mencoba lagi.</p>
        <button type="button" onClick={() => window.location.reload()} style={{ width: "100%", maxWidth: 320, minHeight: 48, marginTop: 12, border: 0, borderRadius: 12, background: "#38bdf8", color: "#020617", fontFamily: "inherit", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Muat ulang</button>
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "#38bdf8" }}>Kembali ke katalog</Link>
      </body>
    </html>
  );
}
