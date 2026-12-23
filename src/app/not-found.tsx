import Link from "next/link";

// Next.js synthesizes its own version of this route when none exists; that implicit route has
// hit a Next 16.4.2 prerender bug (TypeError: Cannot read properties of null (reading
// 'useContext') inside Next's internal LayoutRouter). Shipping our own file avoids it.
export default function NotFound() {
  return (
    <div className="page-shell" style={{ justifyContent: "center", alignItems: "center", textAlign: "center", gap: 12 }}>
      <h1 style={{ color: "var(--pq-heading)" }}>Halaman tidak ditemukan</h1>
      <p style={{ color: "var(--pq-muted)" }}>Halaman yang kamu cari tidak ada atau sudah dipindahkan.</p>
      <Link href="/" style={{ color: "var(--pq-accent)" }}>Kembali ke beranda</Link>
    </div>
  );
}
