import { describe, expect, it } from "vitest";
import { searchGames } from "@/components/catalog/search";
import { gameModules } from "@/games/registry";

const keys = (query: string) => searchGames(gameModules, query).map((game) => game.key);

describe("catalog search", () => {
  it("lists every game for an empty query", () => {
    expect(keys("  ")).toEqual(gameModules.map((game) => game.key));
  });

  it("finds a game by part of its title, ignoring case and spaces", () => {
    expect(keys("WERE")).toEqual(["werewolf"]);
    expect(keys("lucky7")).toEqual(["lucky-7"]);
    expect(keys("ninelives")).toEqual(["nine-lives"]);
  });

  it("needs every word, from the title or the keywords", () => {
    expect(keys("kartu kucing")).toEqual(["exploding-cat"]);
    expect(keys("tebak kata")).toEqual(["undercover"]);
    expect(keys("catur")).toEqual([]);
  });

  it("finds every game of a category, and only those", () => {
    expect(keys("tebak kata")).toEqual(["undercover"]);
    expect(keys("deduksi sosial")).toEqual(["werewolf"]);
    expect(keys("kartu taktis")).toEqual(["nine-lives", "exploding-cat"]);
    expect(keys("uji keberuntungan")).toEqual(["lucky-7"]);
  });

  it("narrows the search to the chosen category", () => {
    const inCards = (query: string) => searchGames(gameModules, query, "Kartu taktis").map((game) => game.key);
    expect(inCards("")).toEqual(["nine-lives", "exploding-cat"]);
    expect(inCards("kucing")).toEqual(["exploding-cat"]);
    expect(inCards("werewolf")).toEqual([]);
  });
});
