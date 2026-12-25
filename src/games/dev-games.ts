/**
 * Games that have a dev sandbox (`/dev/<key>`). To add a game: put its bench in `src/games/<game>/dev/`, add the
 * loader in `dev-benches.tsx`, and list it here. Most games only need `AdapterBench` (see `src/dev/adapter-bench.tsx`).
 */
export const DEV_GAMES = [
  { key: "werewolf", title: "Werewolf Classic", note: "Mesin sungguhan dengan bot, layar pemain + TV, lompat ke fase mana pun, putar otomatis." },
  { key: "undercover", title: "Undercover · Online Room", note: "Adapter online dijalankan di browser dengan bot; maju waktu untuk fase berbatas waktu." },
  { key: "nine-lives", title: "Nine Lives · Online Room", note: "Adapter asli dengan bot aman, nekat, dan peledak; layar HP + TV; jeda dan mundur langkah mengendalikan jam catur." },
  { key: "flip-7-vengeance", title: "Flip 7: Vengeance · Online Room", note: "Adapter penuh (108 kartu, Action card, Flip Four, Brutal Mode) dengan bot aman, nekat, dan pemicu-Flip7; layar HP dan TV." },
  { key: "exploding-cat", title: "Exploding Cat · Online Room", note: "Adapter asli dengan bot di kursi lain, layar HP sederhana, dan log permainan publik." },
] as const;

export type DevGameKey = (typeof DEV_GAMES)[number]["key"];

export function isDevGame(key: string): key is DevGameKey {
  return DEV_GAMES.some((game) => game.key === key);
}
