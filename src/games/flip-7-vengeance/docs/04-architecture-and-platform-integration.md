# 04 — Arsitektur dan Integrasi Platform PartyQuest

Jika bentrok dengan `AGENTS.md`, `AGENTS.md` yang menang. Pola folder dan kontrak di sini meniru Nine Lives sebagai referensi, karena Nine Lives adalah game kartu PartyQuest paling mirip (state publik penuh per pemain, tanpa narasi suara, `OnlineGameServer` murni).

## 1. Tempat game berjalan

Online Room saja (seperti Nine Lives dan Werewolf): kartu-kartu di meja harus sinkron real-time antar beberapa HP dan TV; tidak ada mode satu perangkat.

## 2. Tata letak folder (rencana, sebagian sudah ada)

```
src/games/flip-7-vengeance/
  contract.ts            # tipe: Card, phase, PublicState, settings (targetScore, brutalMode)
  deck.ts                # generator 108 kartu + auto-reshuffle Discard->Draw
  rules.ts               # perhitungan skor, validasi Bust, efek kartu spesial (Zero/Unlucky7/Lucky13)
  engine/engine.ts        # state machine: HIT, STAY, resolusi Action/Modifier, deferred queue Flip Four
  server/online.ts        # adapter OnlineGameServer (parseSettings, createRound, applyIntent, advance, view, publicView, roundPoints)
  theme.ts                # token warna, palet kartu
  dev/{bots.ts,flip-7-vengeance-bench.tsx}
  ui/{card-face,tv-stage,tv-board,tv-lobby,online-game,room-settings-editor,rules-sheet,sfx,...}.tsx
  sfx/sfx-pack.json
  docs/                   # folder ini
  index.ts                # GameModule
  paths.ts
```

Sudah ada: `docs/`, `index.ts`, `paths.ts`, `ui/catalog-card.tsx`, `ui/flip-7-vengeance.css` (kartu katalog saja), dan `public/audio/flip-7-vengeance/sfx/{draw,play}.mp3` (placeholder, belum dipakai kode).

Pendaftaran: `src/games/registry.ts` (sudah, langkah ini), `src/games/online-registry.ts` (menyusul, Fase 2 TASKS), `src/games/dev-games.ts` + `dev-benches.tsx` (menyusul). Platform tidak boleh mengimpor aturan game; hanya file registri.

## 3. Bentuk state (rencana, belum diimplementasikan)

- **Publik** (juga untuk TV): `phase` (`DRAWING`, `PENDING_TARGET_PLAYER`, `PENDING_TARGET_CARD`, `PENDING_BRUTAL_FLIP7_CHOICE`, `ROUND_OVER`, `GAME_OVER`), `players` (nama, warna, kursi, status `ACTIVE`/`STAY`/`BUST`, kartu angka terbuka, modifier aktif, skor ronde sementara, total skor), `currentTurnIndex`, `direction` (untuk efek `Reverse` bila ada — **catatan:** PRD Flip 7 ini tidak menyebut kartu Reverse/Skip seperti Nine Lives; deck §3.1 tidak punya efek arah/lewati giliran, jadi `direction`/`skip` tidak relevan di sini, berbeda dari Nine Lives), `drawPileCount`, `discardPileCount`, `topDiscardCard`, `targetScore`, `brutalMode`, `lastAction` (untuk Last Action Banner), `deferredQueue` (hanya saat Flip Four berjalan), `phaseDeadlineAt` (null — tidak ada batas waktu per PRD).
- **Catatan kartu publik (`events`, 24 Desember 2026):** empat operasi terakhir, tiap entri `{ seq, startAt, moves }`; tiap gerakan `{ card, from, to, bust?, together? }` dengan `from`/`to` berupa `deck`, `discard`, atau id pemain. Engine mengisi gerakannya, adapter mengisi `startAt` (now + 300 ms). Hanya kartu yang sudah keluar dari deck yang tercatat. Sesi lama tanpa field ini tetap jalan.
- **Rahasia server:** urutan Draw Pile, isi Discard Pile sebelum terbuka di atas.
- **View pemain:** sama dengan publik (tidak ada tangan tersembunyi); tambahan lokal: daftar target valid dan kartu `[RISIKO BUST]` untuk UI picker.
- **Public view TV:** sama dengan state publik, tanpa tambahan privat.

## 4. Intent dan fase (rencana)

| Intent | Siapa | Syarat |
| --- | --- | --- |
| `hit` | Pemain giliran aktif | Fase `DRAWING`, belum Bust/Stay |
| `stay` | Pemain giliran aktif | Fase `DRAWING`, punya kartu angka, tidak memegang The Zero |
| `pick-target-player { playerId }` | Pemain pemilik Action/Modifier yang pending | Fase `PENDING_TARGET_PLAYER` |
| `pick-target-card { playerId, cardId }` | Sama | Fase `PENDING_TARGET_CARD` (Steal/Swap/Discard) |
| `pick-targets { picks: [{ targetPlayerId, cardId? }] }` | Sama | Fase `PENDING_TARGET_*`; seluruh pilihan sekaligus, urut (Swap dua), mulai dari langkah yang sedang berjalan, diterapkan semua atau tidak sama sekali. Dipakai UI HP; intent satu langkah tetap untuk bot dan `/dev` |
| `choose-flip7-bonus { mode: "self" | "opponent", targetPlayerId? }` | Pemain yang memicu Flip 7 di Brutal Mode | Fase `PENDING_BRUTAL_FLIP7_CHOICE` |
| `start` | Host | Lobi, minimal 2 pemain siap |
| `return-to-lobby` | Pemain | Aturan rematch platform |

`advance` sekarang menjalankan dua aturan waktu server: HIT otomatis untuk barisan tanpa kartu angka atau yang memegang The Zero (`autoHitAt` di `motion.ts`; hanya route `view` yang memanggil `advance`, jadi tiap HP meminta view tepat pada waktunya) dan penyelesaian otomatis pemain offline. Catatan rencana awal: `advance` kemungkinan tidak dipakai untuk timer (tidak ada batas waktu), tetapi tetap perlu untuk transisi otomatis (`ROUND_OVER` → ronde baru setelah jeda singkat tampilan, `GAME_OVER` setelah Sudden Death). `hit`/`stay`/picker tidak boleh `retryOnConflict` (urutan dan pilihan penting); intent generik seperti `return-to-lobby` boleh.

## 5. Perubahan platform yang dibutuhkan

**Tidak ada perubahan desain baru.** Berbeda dari audit Nine Lives sebelumnya (yang perlu migrasi minimal-pemain), Flip 7 2–12 pemain sudah tercakup oleh kolom `min_players`/`max_players` yang sudah ada sejak migrasi Nine Lives (`202612050001_nine_lives_platform.sql`). `game_key` tetap perlu ditambah ke constraint `game_rooms_game_key_check` saat adapter online dibuat (Fase 2 TASKS), tetapi itu perubahan baris, bukan desain baru — selesai di `202612230001_flip_7_vengeance.sql` saat Fase 2.

## 6. Kesamaan dengan game yang sudah ada (termasuk `/dev`)

1. Satu adapter `OnlineGameServer` yang sama dipakai produksi dan sandbox `/dev`, seperti Nine Lives.
2. Semua logika memakai `now` dari konteks intent bila nanti ada elemen waktu (Sudden Death delay, animasi `ROUND_OVER`), bukan `Date.now()` langsung, supaya tombol **Jeda waktu**/**Mundur langkah** di sandbox tetap berfungsi.
3. Pendaftaran: `registry.ts` (sudah), `online-registry.ts`, `dev-games.ts`, `dev-benches.tsx` (menyusul).
4. `dev/flip-7-vengeance-bench.tsx` membungkus `AdapterBench` dengan bot: aman (selalu STAY di angka aman), nekat (HIT terus), pemicu Brutal Flip7 (sengaja kumpulkan 7 kartu), seperti pola bot Nine Lives.
5. `/dev` hanya aktif di development; platform tidak mengimpor aturan game.

## 7. Testing dan verifikasi

Vitest untuk engine (108 kartu, resolusi aksi, deferred queue, skor Standard/Brutal, Bust via Steal/Swap), adapter (privasi tidak relevan karena tidak ada info rahasia, tetapi tetap uji intent palsu dan bukan giliran), dan UI penting. Verifikasi dengan Docker: `docker compose run --rm web sh -c "npx tsc --noEmit && npx eslint . --quiet && npx vitest run"`.
