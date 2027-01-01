import type { Metadata } from "next";
import "./globals.css";
import { ReturnOffer } from "@/components/lobby/return-offer";
import { siteIcons } from "@/lib/site-icons";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

const TITLE = "PartyQuest - Game untuk Dimainkan Bersama";
const DESCRIPTION = "Game pesta untuk dimainkan bersama teman, tanpa daftar akun: Undercover, Werewolf, Nine Lives, Lucky 7, dan Exploding Cat.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Site name only: a page that sets just a title (a room, a TV link) keeps its own title in link previews.
  openGraph: { siteName: "PartyQuest" },
  ...siteIcons("partyquest"),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Browser extensions (e.g. ColorZilla) add attributes to <body> before React hydrates.
  // The theme script sets data-theme on <html> before hydration, hence suppressHydrationWarning there too.
  return <html lang="id" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} /></head><body suppressHydrationWarning>{children}<ReturnOffer /></body></html>;
}
