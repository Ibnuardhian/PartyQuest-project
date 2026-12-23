# Flip 7: Vengeance — Blueprint Game (PartyQuest)

Sumber: PRD dan daftar task "Flip 7: Vengeance" (zip dari pengguna, 10 Desember 2026; salinan asli di `source/`). Aturan, 108 kartu, tampilan, dan daftar reuse berasal dari PRD itu. Arsitektur dan stack mengikuti PartyQuest. Jika file spesifikasi bentrok dengan `AGENTS.md` di root, `AGENTS.md` yang menang.

**Status: Fase 1 (engine) dan Fase 2 (adapter online) selesai; Fase 3 (TV/HP) belum.** Mesin penuh (`rules.ts`, `engine/engine.ts`) dan adapter online (`server/online.ts`, semua intent tersambung, `randomSeatOrder` untuk ronde 1) sudah ada dengan cakupan Vitest penuh; game baru dimainkan lewat sandbox `/dev/flip-7-vengeance` (HP-only). Katalog masih "Segera hadir" (`comingSoon: true`) sampai Fase 3 membangun layar TV/HP sungguhan.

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
3. Set SFX penuh (9 berkas) digenerate lewat ElevenLabs Sound Effects, menggantikan dua berkas placeholder yang tadinya disalin dari Nine Lives — lihat entri 23 Desember 2026 di bawah. Belum ada kode yang memutarnya (mesin dan `ui/sfx.ts` sendiri menyusul di Fase 3).

**Keputusan v1 (disetujui pengguna, 10 Desember 2026):** UI dibangun dulu lewat vertical-slice minimal, bukan engine 108 kartu penuh. v1 = kartu angka 0-13 + 6 Negative Modifier (98 kartu, tanpa 10 kartu Action), skor Standard saja (tanpa Brutal Mode), tanpa adapter online (jalan di sandbox `/dev` saja dulu). Action card (Just One More, Flip Four, Swap, Steal, Discard) dan Brutal Mode ditunda ke v2 setelah loop inti (HIT/STAY/Bust/Flip 7 + Negative Modifier) terbukti bisa dimainkan. UI dibangun dengan skill `antislop` (mode DURING) aktif.

**v1 selesai dan terbukti bisa dimainkan (10 Desember 2026):** `contract.ts`, `deck.ts`, `rules.ts`, `engine/engine.ts` (28 tes), `server/online.ts` (adapter tanpa privasi, semua kartu terbuka), `dev/bots.ts`, `dev/flip-7-vengeance-bench.tsx` di `/dev/flip-7-vengeance`. Diverifikasi dengan klik sungguhan lewat Edge headless: beberapa ronde penuh berjalan (hit, Bust, Lucky 13, giliran bergilir, skor ronde terakumulasi ke total, ronde baru dibuka). **TV belum dibuat**: perlu alur pairing TV (`code`) yang terpisah dari alur HP dan belum diverifikasi strukturnya; jadi bench ini HP-only untuk sekarang. Delivery Gate `antislop` ada di laporan commit.

**Fase 1 penuh selesai (108 kartu, lihat `05-implementation-tasklist.md`):** `contract.ts`/`deck.ts` punya deck resmi 108 kartu (10 kartu Action, 2 masing-masing); `rules.ts` punya skor Standard/Brutal lengkap; `engine/engine.ts` punya state machine penuh untuk Negative Modifier bertarget, kelima kartu Action (Just One More, Flip Four + deferred queue, Swap, Steal, Discard), dan pilihan bonus Flip 7 Brutal Mode (+15 sendiri / -15 lawan), dengan 51 tes Vitest (termasuk skenario F2-F5 di `engine/engine-actions.test.ts`). `server/online.ts` baru punya `brutalMode` di `Flip7Settings`/skema; intent `pick-target-player`/`pick-target-card`/`choose-flip7-bonus` BELUM disambungkan ke adapter (`applyIntent` masih hanya `hit`/`stay`/`next-round`) — akibatnya sandbox `/dev` existing akan macet begitu kartu Modifier/Action dengan lebih dari satu target sah ditarik, sampai Fase 2 menyambungkannya. Itu sesuai rencana: Fase 2 TASKS yang menyambungkan adapter online dan Fase 3 yang membangun UI picker target.

Belum dikerjakan: adapter online sungguhan untuk intent baru (Fase 2), UI TV/HP (Fase 3-4), migrasi tambahan (tidak terlihat perlu — lihat §3).

**Fase 2 (adapter online) selesai, lalu diaudit dan diperbaiki (23 Desember 2026):** `server/online.ts` kini menyambungkan semua intent (`pick-target-player`/`pick-target-card`/`choose-flip7-bonus`/`restart-game`/`next-round`), `202612230001_flip_7_vengeance.sql` menambah `flip-7-vengeance` ke `game_key`. Review independen (subagent `reviewer`) atas diff Fase 1+2 lengkap, dilanjutkan klik sungguhan di `/dev/flip-7-vengeance`, menemukan dan memperbaiki: `toStored` tidak menyertakan `alive` per pemain (setiap aksi di Online Room sungguhan akan gagal 500 karena `room_members.is_alive` NOT NULL); Steal dan Swap bisa macet di `PENDING_TARGET_CARD` saat targetnya tidak punya kartu untuk diambil/ditukar (kelas bug yang sama dengan Discard, lihat di bawah); bonus Flip 7 salah dihitung sebagai `15` flat, bukan `(rumus normal) + 15` sesuai §3; Lucky 13 salah mengizinkan DUA kartu 13 biasa manapun tanpa Bust, bukan hanya saat kartu Lucky 13 sungguhan terlibat; pemenang saat beberapa pemain melewati target di ronde yang sama salah dipilih dari skor ronde, bukan skor total (`suddenDeathContenderIds` kini melacak siapa saja yang benar-benar seri, supaya ronde decider tidak bisa dimenangkan pemain lain yang kebetulan ikut lewat target); Just One More bertingkat/berantai kehilangan target lebih awal karena `justOneMoreTargetId` tunggal menimpa yang sebelumnya (kini `justOneMoreTargetIds: string[]`); kartu di deferred queue tetap diproses setelah Flip 7 mengakhiri ronde (kini `advanceDeferredOrFinish` berhenti dan membatalkan sisa antrean begitu ronde seharusnya berakhir); ronde 1 memakai urutan lobi, bukan acak (kini `randomSeatOrder`, pola yang sama dengan Nine Lives, dipakai `createRound`). Juga: DISCARD tidak boleh menyasar pemain yang kartunya kosong (ditemukan lewat klik sungguhan sebelum audit penuh), retry `next-round` yang mendarat setelah pemain lain sudah memulai ronde berikutnya kini sukses tanpa-operasi alih-alih menampilkan error ke pemain kedua. **Keterbatasan yang diketahui (belum diperbaiki, didokumentasikan saja):** game ini belum memakai `OnlineGameServer.usesPresence`, jadi satu pemain yang offline di tengah giliran atau tengah memilih target akan membuat room macet untuk semua orang sampai host memakai "Ulang game"; auto-skip berbasis presence ditunda ke Fase 3 bersama UI sungguhan.

**Set SFX penuh digenerate, menggantikan placeholder Nine Lives (23 Desember 2026):** `src/games/flip-7-vengeance/sfx/sfx-pack.json` (9 event: `draw`, `play`, `stay`, `bust`, `flip7`, `unlucky7`, `steal-swap`, `turn`, `brutal-strike`, lihat `03-ui-and-audio-specs.md` §3) digenerate dengan ElevenLabs Sound Effects lewat `scripts/generate-flip-7-vengeance-sfx.mjs` (`npm run sfx:generate:flip7`, self-contained seperti pola Nine Lives, bukan dipanggil lintas game). `draw.mp3` dan `play.mp3` yang tadinya disalin dari Nine Lives kini diganti dengan audio asli (`--force`); 7 berkas lain baru. Berkas audionya sudah ada di `public/audio/flip-7-vengeance/sfx/`; mesin pemutar (`ui/sfx.ts`/`ui/table-sounds.ts`, pola Nine Lives) masih pekerjaan Fase 3.

## 5. Keputusan desain sebelum Fase 1 TASKS dikerjakan (diputuskan 23 Desember 2026)

Lima pertanyaan berikut diputuskan oleh pengguna sesuai usulan di bawah, tanpa perubahan. Keputusan ini mengikat untuk Fase 1 penuh dan seterusnya.

| # | Pertanyaan | Keputusan |
| --- | --- | --- |
| F1 | TV wajib atau opsional (seperti Werewolf/Nine Lives)? PRD §5 mengasumsikan TV selalu ada. | TV opsional, mengikuti pola platform. Tanpa TV, HP Host memutar SFX dan satu HP bisa membuka panel meja ringkas (mirip `table-sheet.tsx`, disederhanakan). |
| F2 | *Sudden Death* saat seri di skor target: berapa kartu/ronde, dan apakah modifier/action tetap berlaku? | Satu ronde normal biasa (bukan ronde khusus). Skor direset ke 0 hanya untuk ronde itu. Pemenang adalah pemain dengan skor tertinggi di akhir ronde itu. Brutal Mode yang aktif tetap berlaku di ronde ini. |
| F3 | Giliran pertama tiap ronde (bukan ronde pertama game). | Pemenang poin terbanyak di ronde sebelumnya mulai duluan. Ronde pertama game memakai urutan acak. |
| F4 | `Flip Four` saat Draw Pile habis di tengah 4 tarikan. | Reshuffle otomatis Discard→Draw (aturan umum §3.1) tetap berlaku, termasuk di tengah proses Flip Four. |
| F5 | `Just One More` yang menarik kartu Action lain (mis. `Flip Four`) — apakah Action baru itu dieksekusi dulu, lalu target tetap STAY? | Action yang ditarik akibat `Just One More` dieksekusi penuh dulu, termasuk keempat tarikan Flip Four jika itu yang keluar. Setelah seluruh proses itu selesai, status target menjadi STAY, kecuali Bust, Flip 7, atau Zero terjadi selama proses tersebut. |

## 6. Indeks spesifikasi

1. `01-prd-overview-and-platform-mapping.md` — ringkasan produk, kapasitas, pemetaan reuse PRD §2 (apa adanya, lalu ditandai valid/tidak di §2 atas).
2. `02-game-rules-and-deck.md` — 108 kartu, aturan resolusi, skor Standard/Brutal, edge case.
3. `03-ui-and-audio-specs.md` — TV, HP, tahap fungsional vs polish, dan desain SFX.
4. `04-architecture-and-platform-integration.md` — bentuk state, intent, dan reuse matrix teknis mendalam.
5. `05-implementation-tasklist.md` — TASKS.md asli ditata ulang ke fase platform, dengan status reuse per task.
6. `source/` — PRD dan TASKS asli dari zip, tidak diubah (rujukan; jangan diedit).
