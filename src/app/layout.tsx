import type { Metadata } from "next";
import "./globals.css";
import { ReturnOffer } from "@/components/lobby/return-offer";
import { siteIcons } from "@/lib/site-icons";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: "PartyQuest - Game untuk Dimainkan Bersama",
  description: "Pilih permainan sosial untuk dimainkan bersama teman. Undercover adalah game pertama PartyQuest.",
  ...siteIcons("partyquest"),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Browser extensions (e.g. ColorZilla) add attributes to <body> before React hydrates.
  // The theme script sets data-theme on <html> before hydration, hence suppressHydrationWarning there too.
  return <html lang="id" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} /></head><body suppressHydrationWarning>{children}<ReturnOffer /></body></html>;
}
