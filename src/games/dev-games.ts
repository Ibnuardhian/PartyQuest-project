/**
 * Games that have a dev sandbox (`/dev/<key>`). To add a game: put its bench in `src/games/<game>/dev/`, add the
 * loader in `dev-benches.tsx`, and list it here. Most games only need `AdapterBench` (see `src/dev/adapter-bench.tsx`).
 */
export const DEV_GAMES = [
  { key: "werewolf", title: "Werewolf Classic", note: "Mesin sungguhan dengan bot, layar pemain + TV, lompat ke fase mana pun, putar otomatis." },
  { key: "undercover", title: "Undercover · Online Room", note: "Adapter online dijalankan di browser dengan bot; maju waktu untuk fase berbatas waktu." },
] as const;

export type DevGameKey = (typeof DEV_GAMES)[number]["key"];

export function isDevGame(key: string): key is DevGameKey {
  return DEV_GAMES.some((game) => game.key === key);
}
