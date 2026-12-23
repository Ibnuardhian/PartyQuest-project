// Generates the Flip 7: Vengeance sound effects with the ElevenLabs Sound Effects API from
// src/games/flip-7-vengeance/sfx/sfx-pack.json.
//
//   docker compose run --rm --no-deps web npm run sfx:generate:flip7             # only missing files
//   docker compose run --rm --no-deps web npm run sfx:generate:flip7 -- --force  # regenerate all
//   docker compose run --rm --no-deps web npm run sfx:generate:flip7 -- --only bust,flip7
//
// Output: public/audio/flip-7-vengeance/sfx/<key>.mp3 (committed, like the Werewolf voice pack and the
// Nine Lives SFX pack). Needs ELEVENLABS_API_KEY in the runtime env (.env); the key is never written
// anywhere. Requests are spaced out and retried with backoff. Self-contained per docs/03: not called
// cross-game, mirrors scripts/generate-nine-lives-sfx.mjs.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const pack = JSON.parse(await readFile(path.join(root, "src/games/flip-7-vengeance/sfx/sfx-pack.json"), "utf8"));
const args = process.argv.slice(2);
const option = (name) => { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; };
const force = args.includes("--force");
const only = option("--only")?.split(",").map((key) => key.trim()).filter(Boolean);
const SPACING_MS = 1500;
const RETRIES = 4;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
if (!apiKey) {
  console.error("ELEVENLABS_API_KEY belum diisi. Isi di file .env lalu jalankan ulang.");
  process.exit(1);
}
const baseUrl = (process.env.ELEVENLABS_BASE_URL?.trim() || "https://api.elevenlabs.io").replace(/\/$/, "");
const outDir = path.join(root, "public/audio/flip-7-vengeance/sfx");
await mkdir(outDir, { recursive: true });

const exists = async (file) => { try { return (await stat(file)).size > 0; } catch { return false; } };

async function render(item, file) {
  const response = await fetch(`${baseUrl}/v1/sound-generation?output_format=${pack.outputFormat}`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: item.text, duration_seconds: item.duration, prompt_influence: item.promptInfluence ?? pack.promptInfluence }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    const reason = (await response.text().catch(() => "")).slice(0, 300);
    const error = new Error(`HTTP ${response.status} ${reason}`);
    error.fatal = [400, 401, 402, 403, 422].includes(response.status);
    throw error;
  }
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
}

const items = pack.items.filter((item) => !only || only.includes(item.key));
let made = 0;
for (const item of items) {
  const file = path.join(outDir, `${item.key}.mp3`);
  if (!force && await exists(file)) { console.log(`lewati ${item.key} (sudah ada)`); continue; }
  for (let attempt = 1; ; attempt += 1) {
    try {
      await render(item, file);
      made += 1;
      console.log(`ok ${item.key}`);
      break;
    } catch (error) {
      if (error.fatal || attempt >= RETRIES) { console.error(`gagal ${item.key}: ${error.message}`); process.exit(1); }
      await sleep(SPACING_MS * 2 ** attempt);
    }
  }
  await sleep(SPACING_MS);
}
console.log(`Selesai: ${made} file baru di public/audio/flip-7-vengeance/sfx/.`);
