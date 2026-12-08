import type { Metadata } from "next";
import { TvLinkClaim } from "@/components/tv/tv-link-claim";

export const metadata: Metadata = { title: "Hubungkan layar TV - PartyQuest", robots: { index: false, follow: false } };

/** Opened by scanning the QR code on a waiting TV. The host confirms, and the TV opens their room. */
export default async function TvLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <TvLinkClaim code={code.replace(/\D/g, "").slice(0, 6)} />;
}
