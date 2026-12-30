"use client";

import "./game-list.css";
import { useState } from "react";
import { GameCatalogCard, GameCatalogGrid } from "@/components/catalog/game-catalog-card";
import { searchGames } from "@/components/catalog/search";
import { gameModules } from "@/games/registry";

const COMING_SOON = ["Game berikutnya", "Game baru lainnya"];
/** Always one "coming soon" card after the games (more while the catalog has fewer than three). */
const comingSoonCount = Math.min(COMING_SOON.length, Math.max(1, 3 - gameModules.length));

/** The catalog's search box and card grid. "Coming soon" cards only fill the unfiltered list. */
export function GameList() {
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const games = searchGames(gameModules, query);

  return <>
    <search className="gl-search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari game" aria-label="Cari game" autoComplete="off" enterKeyHint="search" />
    </search>
    <p className="gl-status" role="status">{searching && games.length > 0 ? `${games.length} game ditemukan` : ""}</p>
    {games.length === 0
      ? <div className="gl-empty">
          <p>Tidak ada game yang cocok dengan &quot;{query.trim()}&quot;.</p>
          <button type="button" onClick={() => setQuery("")}>Tampilkan semua game</button>
        </div>
      : <GameCatalogGrid>
          {games.map(({ key, CatalogCard }) => <CatalogCard key={key} />)}
          {!searching && COMING_SOON.slice(0, comingSoonCount).map((title, index) => <GameCatalogCard key={title} id={`coming-${index}`} comingSoon indexLabel="Segera hadir" title={title} tagline="Dalam pengembangan" genre="Game sosial" description="Lebih banyak permainan seru akan hadir di PartyQuest." accentColor="#64748b" artwork={<span className="catalog-coming-symbol">{index === 0 ? "◇" : "✳"}</span>} />)}
        </GameCatalogGrid>}
  </>;
}
