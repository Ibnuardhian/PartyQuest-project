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
      <body style={{ margin: 0, display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, fontFamily: "'Bricolage Grotesque', Arial, Helvetica, sans-serif", background: "#050914", color: "#f8fafc" }}>
        {/* globals.css is not loaded here, so the platform font is declared again. */}
        <style>{`@font-face { font-family: "Bricolage Grotesque"; font-weight: 200 800; font-display: swap; src: url("/fonts/bricolage-grotesque-latin-var.woff2") format("woff2"); }`}</style>
        <h1>Terjadi kesalahan</h1>
        <p style={{ color: "#94a3b8" }}>Maaf, ada yang tidak berjalan semestinya.</p>
        <Link href="/" style={{ color: "#38bdf8" }}>Kembali ke beranda</Link>
      </body>
    </html>
  );
}
