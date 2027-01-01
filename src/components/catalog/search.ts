/**
 * Games of the chosen category (any when null) whose title, category, or keywords contain every word of the query;
 * "lucky7" also finds "Lucky 7".
 */
export function searchGames<T extends { title: string; category: string; keywords: string }>(games: readonly T[], query: string, category: T["category"] | null = null): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return games.filter((game) => {
    if (category !== null && game.category !== category) return false;
    const text = `${game.title} ${game.category} ${game.keywords}`.toLowerCase();
    const joined = game.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    return words.every((word) => text.includes(word) || joined.includes(word));
  });
}
