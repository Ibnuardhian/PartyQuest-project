import { GameList } from "@/components/catalog/game-list";
import { QuickJoinRoom } from "@/components/catalog/quick-join-room";
import { BrandMark, SiteHeader } from "@/components/site/site-chrome";
import { ThemeSwitch } from "@/components/site/theme-switch";

/** Platform home: lists games from the registry. Game logic and setup live in src/games/<game>. */
export default function GameCatalog() {
  return <main className="page-shell catalog-page">
    <SiteHeader>
      <div className="topbar-actions">
        <QuickJoinRoom />
        <ThemeSwitch />
      </div>
    </SiteHeader>
    <section className="catalog-wrap" id="beranda">
      <div className="catalog-heading"><div className="eyebrow">PARTYQUEST · GAME BARENG</div><h1>Pilih game<br /><em>untuk dimainkan.</em></h1><p className="hero-description">Kumpulan permainan sosial untuk dimainkan bersama teman. Game baru akan ditambahkan di sini.</p></div>
      <GameList />
    </section>
    <footer className="footer catalog-footer"><BrandMark /><span>PartyQuest · Main bareng, pilih game.</span></footer>
  </main>;
}
