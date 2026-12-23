# Flip 7: Vengeance — Blueprint Game (PartyQuest)

Sumber: PRD dan daftar task "Flip 7: Vengeance" (zip dari pengguna, 10 Desember 2026; salinan asli di `source/`). Aturan, 108 kartu, tampilan, dan daftar reuse berasal dari PRD itu. Arsitektur dan stack mengikuti PartyQuest. Jika file spesifikasi bentrok dengan `AGENTS.md` di root, `AGENTS.md` yang menang.

**Status: pra-implementasi. Belum ada kode mesin/UI.** Branch `flip-7-v` baru berisi `docs/`, satu entri katalog "Segera hadir", dan dua berkas SFX yang dipinjam dari Nine Lives (lihat §4). Game belum terdaftar sebagai dapat dimainkan.

Nama game: **Flip 7: Vengeance** (folder `src/games/flip-7-vengeance/`, `game_key` dan slug katalog `flip-7-vengeance`).

## 1. Ringkasan

Game kartu 2–8 pemain adaptasi resmi *Flip 7: With a Vengeance*. Tiap giliran pemain menarik kartu (**HIT**) atau berhenti (**STAY**); mengumpulkan 7 kartu angka berbeda (**Flip 7**) mengakhiri ronde seketika dengan bonus, sementara menarik kartu angka kembar membuat **BUST** (keluar ronde tanpa skor). Kartu Negative Modifier dan Action (Just One More, Flip Four, Swap, Steal, Discard) dieksekusi instan saat ditarik dan bisa menyasar pemain lain, termasuk yang sudah STAY. Target menang: 150/200/250 poin (host memilih), dengan **Brutal Mode** opsional yang menghapus batas bawah skor ronde dan menambah risiko pada Negative Modifier serta bonus Flip 7.

## 2. Koreksi atas PRD

PRD menulis "reuse penuh" dari Nine Lives untuk beberapa komponen, tetapi saat PRD dibuat Nine Lives memang sudah ada secara penuh di `main` (bukan baru dokumen seperti dugaan audit pertama). Verifikasi ulang terhadap kode yang benar-benar ada di `src/games/nine-lives/`:

| Klaim PRD §2 | Benar/salah | Kenyataan di kode |
| --- | --- | --- |
| "Room & Lobby Engine: reuse penuh" | Benar | Platform generik (`src/components/lobby`, `src/app/room/`), tidak spesifik Nine Lives. |
| "QR Join & Reconnect: reuse penuh" | Benar | Platform generik (`pq_guest` cookie, TV pairing `src/games/nine-lives/ui/tv-pair.tsx` polanya sama dengan Werewolf). |
| "Host & Tier-3 Controls: reuse pola Nine Lives" | Benar | Pola ada, tetapi letaknya platform (`room-lobby.tsx`), bukan di dalam folder Nine Lives. |
| "Card Component Primitives: reuse Nine Lives Card UI" | **Sebagian benar, perlu adaptasi nyata** | `src/games/nine-lives/ui/card-face.tsx` ada dan dipakai, tetapi dirancang untuk kartu angka `-2..9` + 4 efek. Flip 7 punya 12+ varian kartu (angka `0-13`, 6 modifier, 5 action) dan tiap kartu tetap terbuka di meja (bukan tangan tertutup) — perlu komponen kartu baru, bukan pakai ulang langsung. |
| "Shared TV & Mobile Shell: reuse arsitektur, sederhanakan state (tanpa private hand)" | Benar arahnya | `src/games/nine-lives/ui/{tv-stage,tv-board,tv-lobby,online-game,table-sheet}.tsx` adalah pola yang tepat ditiru; Flip 7 memang tidak butuh state tangan rahasia karena semua kartu terbuka. |
| "Audio & VO Dispatcher: reuse penuh (Fase Akhir)" | **Salah** | Tidak ada "Audio Engine" tunggal di platform. Nine Lives punya `ui/sfx.ts` (SFX engine generik + fallback sintesis) sendiri, terpisah dari sistem narator TTS Werewolf (`voice/`). Flip 7 butuh SFX, bukan TTS/VO narator; lihat §3. |

## 3. Reuse yang benar-benar bisa dipakai (diverifikasi di kode, bukan di PRD)

| Dipakai ulang | Dari | Cara pakai di Flip 7 |
| --- | --- | --- |
| `GameModule`, `OnlineGameServer` | `src/games/types.ts`, `src/games/online-game.ts` | Kontrak sama persis; `minPlayers`/`maxPlayers` sudah per-game di level platform (migrasi `202612050001_nine_lives_platform.sql` menambah `min_players` di `game_rooms`, bukan hardcode 3). Flip 7 tinggal set `minPlayers: 2, maxPlayers: 8`, tidak perlu migrasi baru. |
| Sandbox `/dev` | `src/dev/adapter-bench.tsx`, `adapter-sandbox.ts`; pola bots di `src/games/nine-lives/dev/bots.ts` | Satu `AdapterBench` + bot (aman, nekat, pemicu Brutal Flip7) + `nine-lives-bench.tsx` sebagai contoh file bench. |
| Kartu katalog | `src/components/catalog/game-catalog-card.tsx`, `GameModule.comingSoon` (sudah ada di `types.ts` dan filter footer di `game-catalog.tsx`) | Dipakai langsung di §4, tanpa perubahan platform. |
| UI kit | `src/components/ui/game-ui.tsx` | Tombol HIT/STAY, picker target, dsb. |
| **SFX kartu ditarik/dimainkan** | `public/audio/nine-lives/sfx/card-draw.mp3`, `card-play.mp3` (dibuat ElevenLabs text-to-SFX, lihat `src/games/nine-lives/sfx/sfx-pack.json`) | **Sudah disalin** (bukan diimpor lintas game saat runtime) ke `public/audio/flip-7-vengeance/sfx/draw.mp3` dan `play.mp3` sebagai placeholder untuk event `HIT`/kartu masuk meja. Desain mesinnya (`SfxEngine` di `src/games/nine-lives/ui/sfx.ts`: pack JSON + fallback sintesis Web Audio saat berkas belum ada) adalah pola yang akan ditiru persis saat Flip 7 membangun `ui/sfx.ts` sendiri (Fase 4), bukan mengimpor modul Nine Lives langsung (setiap game tetap *self-contained* per `AGENTS.md`). SFX lain (bust, win, turn, select, steal, dsb.) Flip 7 generate baru lewat `sfx-pack.json` miliknya sendiri. |
| Jam/timer server-authoritative | `src/games/nine-lives/ui/clock.ts` (pola jam catur) | **Tidak relevan** — PRD Flip 7 tidak punya batas waktu per pemain atau ronde; giliran hanya dikunci saat menunggu target dipilih (`PENDING_TARGET_*`). Dicatat supaya tidak dipakai keliru. |
| Panel "Lihat Meja" setengah layar | `src/games/nine-lives/ui/table-sheet.tsx` | Tidak dibutuhkan: PRD Flip 7 §5.1 sudah membuat TV menampilkan *grid semua pemain sekaligus* dan HP hanya kartu milik sendiri + picker target, bukan meja tersembunyi. TV diasumsikan tersedia; keputusan F1 di §5 menanyakan apakah tetap perlu fallback tanpa TV seperti Werewolf/Nine Lives. |

## 4. Yang sudah dikerjakan di branch `flip-7-v`

1. `docs/` ini (README, 01–05, `source/` PRD+TASKS asli).
2. Kartu katalog "Segera hadir" (`src/games/flip-7-vengeance/{index.ts,paths.ts,ui/catalog-card.tsx,ui/flip-7-vengeance.css}`), terdaftar di `registry.ts`.
3. Dua berkas SFX disalin dari Nine Lives sebagai placeholder: `public/audio/flip-7-vengeance/sfx/draw.mp3` (dari `card-draw.mp3`) dan `play.mp3` (dari `card-play.mp3`). Belum ada kode yang memutarnya (mesin dan `ui/sfx.ts` sendiri menyusul di Fase 4 TASKS).

**Keputusan v1 (disetujui pengguna, 10 Desember 2026):** UI dibangun dulu lewat vertical-slice minimal, bukan engine 108 kartu penuh. v1 = kartu angka 0-13 + 6 Negative Modifier (98 kartu, tanpa 10 kartu Action), skor Standard saja (tanpa Brutal Mode), tanpa adapter online (jalan di sandbox `/dev` saja dulu). Action card (Just One More, Flip Four, Swap, Steal, Discard) dan Brutal Mode ditunda ke v2 setelah loop inti (HIT/STAY/Bust/Flip 7 + Negative Modifier) terbukti bisa dimainkan. UI dibangun dengan skill `antislop` (mode DURING) aktif.

**v1 selesai dan terbukti bisa dimainkan (10 Desember 2026):** `contract.ts`, `deck.ts`, `rules.ts`, `engine/engine.ts` (28 tes), `server/online.ts` (adapter tanpa privasi, semua kartu terbuka), `dev/bots.ts`, `dev/flip-7-vengeance-bench.tsx` di `/dev/flip-7-vengeance`. Diverifikasi dengan klik sungguhan lewat Edge headless: beberapa ronde penuh berjalan (hit, Bust, Lucky 13, giliran bergilir, skor ronde terakumulasi ke total, ronde baru dibuka). **TV belum dibuat**: perlu alur pairing TV (`code`) yang terpisah dari alur HP dan belum diverifikasi strukturnya; jadi bench ini HP-only untuk sekarang. Delivery Gate `antislop` ada di laporan commit.

**Fase 1 penuh selesai (108 kartu, lihat `05-implementation-tasklist.md`):** `contract.ts`/`deck.ts` punya deck resmi 108 kartu (10 kartu Action, 2 masing-masing); `rules.ts` punya skor Standard/Brutal lengkap; `engine/engine.ts` punya state machine penuh untuk Negative Modifier bertarget, kelima kartu Action (Just One More, Flip Four + deferred queue, Swap, Steal, Discard), dan pilihan bonus Flip 7 Brutal Mode (+15 sendiri / -15 lawan), dengan 51 tes Vitest (termasuk skenario F2-F5 di `engine/engine-actions.test.ts`). `server/online.ts` baru punya `brutalMode` di `Flip7Settings`/skema; intent `pick-target-player`/`pick-target-card`/`choose-flip7-bonus` BELUM disambungkan ke adapter (`applyIntent` masih hanya `hit`/`stay`/`next-round`) — akibatnya sandbox `/dev` existing akan macet begitu kartu Modifier/Action dengan lebih dari satu target sah ditarik, sampai Fase 2 menyambungkannya. Itu sesuai rencana: Fase 2 TASKS yang menyambungkan adapter online dan Fase 3 yang membangun UI picker target.

Belum dikerjakan: adapter online sungguhan untuk intent baru (Fase 2), UI TV/HP (Fase 3-4), migrasi tambahan (tidak terlihat perlu — lihat §3).

## 5. Pertanyaan terbuka sebelum Fase 1 TASKS dikerjakan

| # | Pertanyaan | Mengapa penting | Usulan |
| --- | --- | --- | --- |
| F1 | TV wajib atau opsional (seperti Werewolf/Nine Lives)? PRD §5 mengasumsikan TV selalu ada. | Menentukan apakah HP butuh fallback "Lihat Meja". | Ikuti pola platform: TV opsional; tanpa TV, HP Host memutar SFX dan satu HP bisa membuka panel meja ringkas (mirip `table-sheet.tsx`, disederhanakan). |
| F2 | *Sudden Death* saat seri di skor target: berapa kartu/ronde, dan apakah modifier/action tetap berlaku? | PRD §4 hanya bilang "1 ronde" tanpa detail. | Ronde normal biasa (bukan ronde khusus), skor direset ke 0 hanya untuk ronde itu, dimenangkan pemain tertinggi di akhir ronde itu; sejenis tetap tunduk ke Brutal Mode yang aktif. |
| F3 | Giliran pertama tiap ronde (bukan ronde pertama game). | Tidak disebutkan PRD. | Pemenang poin terbanyak ronde sebelumnya mulai duluan; ronde pertama acak. |
| F4 | `Flip Four` saat Draw Pile habis di tengah 4 tarikan. | PRD §3.1 menyebut auto-reshuffle Discard→Draw saat habis, tetapi tidak menegaskan ini berlaku di tengah Flip Four. | Reshuffle otomatis tetap berlaku (termasuk di tengah Flip Four), sesuai aturan umum §3.1. |
| F5 | `Just One More` yang menarik kartu Action lain (mis. `Flip Four`) — apakah Action baru itu dieksekusi dulu, lalu target tetap STAY? | PRD §3.2 butir 1 bilang Action/Modifier "wajib langsung dieksekusi"; §3.1 `Just One More` bilang "otomatis STAY kecuali Bust/Flip7/Zero". | Action yang ditarik akibat `Just One More` dieksekusi penuh dulu (termasuk Flip Four 4 tarikan jika itu yang keluar), baru setelah seluruhnya selesai status target menjadi STAY (kecuali Bust/Flip7/Zero terjadi di prosesnya). |

## 6. Indeks spesifikasi

1. `01-prd-overview-and-platform-mapping.md` — ringkasan produk, kapasitas, pemetaan reuse PRD §2 (apa adanya, lalu ditandai valid/tidak di §2 atas).
2. `02-game-rules-and-deck.md` — 108 kartu, aturan resolusi, skor Standard/Brutal, edge case.
3. `03-ui-and-audio-specs.md` — TV, HP, tahap fungsional vs polish, dan desain SFX.
4. `04-architecture-and-platform-integration.md` — bentuk state, intent, dan reuse matrix teknis mendalam.
5. `05-implementation-tasklist.md` — TASKS.md asli ditata ulang ke fase platform, dengan status reuse per task.
6. `source/` — PRD dan TASKS asli dari zip, tidak diubah (rujukan; jangan diedit).
