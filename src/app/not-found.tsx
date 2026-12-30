import Link from "next/link";
import { SiteHeader } from "@/components/site/site-chrome";
import { StatusScreen } from "@/components/ui/status-screen";

// Next.js synthesizes its own version of this route when none exists; that implicit route has
// hit a Next 16.4.2 prerender bug (TypeError: Cannot read properties of null (reading
// 'useContext') inside Next's internal LayoutRouter). Shipping our own file avoids it.
export default function NotFound() {
  return (
    <main className="page-shell catalog-page">
      <SiteHeader />
      <StatusScreen title="Halaman tidak ditemukan" text="Alamatnya mungkin salah ketik, atau halamannya sudah dipindahkan.">
        <Link className="st-button" href="/">Kembali ke katalog</Link>
      </StatusScreen>
    </main>
  );
}
