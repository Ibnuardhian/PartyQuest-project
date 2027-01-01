/** Games whose title, category, or keywords contain every word of the query; "lucky7" also finds "Lucky 7". */
export function searchGames<T extends { title: string; category: string; keywords: string }>(games: readonly T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return games.filter((game) => {
    const text = `${game.title} ${game.category} ${game.keywords}`.toLowerCase();
    const joined = game.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    return words.every((word) => text.includes(word) || joined.includes(word));
  });
}
