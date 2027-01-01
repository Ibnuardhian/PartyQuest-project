"use client";

import "./game-list.css";
import { useState } from "react";
import { GameCatalogCard, GameCatalogGrid } from "@/components/catalog/game-catalog-card";
import { searchGames } from "@/components/catalog/search";
import type { GameCategory } from "@/games/categories";
import { gameModules } from "@/games/registry";

const COMING_SOON = ["Game berikutnya", "Game baru lainnya"];
/** Always one "coming soon" card after the games (more while the catalog has fewer than three). */
const comingSoonCount = Math.min(COMING_SOON.length, Math.max(1, 3 - gameModules.length));

/** Only categories that have a game, in catalog order. */
const CATEGORIES = [...new Set(gameModules.map((game) => game.category))];

/** The catalog's search box, category filter, and card grid. "Coming soon" cards only fill the unfiltered list. */
export function GameList() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<GameCategory | null>(null);
  const filtering = query.trim() !== "" || category !== null;
  const games = searchGames(gameModules, query).filter((game) => category === null || game.category === category);
  const showAll = () => { setQuery(""); setCategory(null); };

  return <>
    <search className="gl-search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari game" aria-label="Cari game" autoComplete="off" enterKeyHint="search" />
    </search>
    <div className="gl-categories" role="group" aria-label="Kategori">
      {[null, ...CATEGORIES].map((value) => <button key={value ?? "semua"} type="button" aria-pressed={category === value} onClick={() => setCategory(value)}>{value ?? "Semua"}</button>)}
    </div>
    <p className="gl-status" role="status">{filtering && games.length > 0 ? `${games.length} game ditemukan` : ""}</p>
    {games.length === 0
      ? <div className="gl-empty">
          <p>Tidak ada game yang cocok dengan &quot;{query.trim()}&quot;{category && ` di kategori ${category}`}.</p>
          <button type="button" onClick={showAll}>Tampilkan semua game</button>
        </div>
      : <GameCatalogGrid>
          {games.map(({ key, category: gameCategory, CatalogCard }) => <CatalogCard key={key} category={gameCategory} />)}
          {!filtering && COMING_SOON.slice(0, comingSoonCount).map((title, index) => <GameCatalogCard key={title} id={`coming-${index}`} comingSoon indexLabel="Segera hadir" title={title} tagline="Dalam pengembangan" genre="Akan datang" description="Lebih banyak permainan seru akan hadir di PartyQuest." accentColor="#64748b" artwork={<span className="catalog-coming-symbol">{index === 0 ? "◇" : "✳"}</span>} />)}
        </GameCatalogGrid>}
  </>;
}
