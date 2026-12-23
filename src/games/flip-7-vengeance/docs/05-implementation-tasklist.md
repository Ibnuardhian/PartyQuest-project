# 05 — Daftar Kerja Implementasi (adaptasi PartyQuest)

**Status: Fase 0, v1, Fase 1 penuh, dan Fase 2 (2.1-2.4) selesai; keputusan desain F1–F5 diputuskan 23 Desember 2026.** Kerjakan berurutan. Tandai `[x]` setelah selesai dan terverifikasi (Vitest, typecheck, lint, build di Docker). Aturan dari file 01–03, arsitektur dari file 04. ID `TASK-x.y` menunjuk task asli di `source/TASKS.md`.

## Fase 0: Scaffolding dan audit (selesai di branch `flip-7-v`)
- [x] **0.1** PRD dan TASKS dilebur ke `docs/` dengan koreksi klaim reuse PRD §2 (lihat `README.md` §2).
- [x] **0.2** Kartu katalog "Segera hadir" terdaftar di `registry.ts`.
- [x] **0.3** Dua SFX dipinjam dari Nine Lives (`draw.mp3`, `play.mp3`) sebagai placeholder di `public/audio/flip-7-vengeance/sfx/`.
- [x] **0.4** F1–F5 diputuskan (lihat `README.md` §5): TV opsional, aturan Sudden Death, giliran pertama ronde, Flip Four + reshuffle, Just One More + Action berantai.

## Fase 1 v1 (vertical slice, disetujui 10 Desember 2026)
- [x] **1.2v1** `contract.ts` + `deck.ts` v1: kartu angka 0-13 (Zero/Unlucky 7/Lucky 13) + 6 Negative Modifier = 98 kartu, auto-reshuffle Discard->Draw. 7 tes Vitest lolos.
- [x] **1.3v1** `rules.ts` + `engine/engine.ts` v1: hit/stay, Bust/Flip 7, Negative Modifier instan (self-target, dicatat sebagai pintasan v1), skor Standard saja, giliran ronde, `startNextRound`. 28 tes Vitest lolos (deck 7, rules 10, engine 11).
- [x] **1.4v1** `server/online.ts` (adapter `OnlineGameServer` v1, tanpa privasi karena semua kartu terbuka), `dev/bots.ts` (bot aman/nekat), `dev/flip-7-vengeance-bench.tsx`, terdaftar di `dev-games.ts`/`dev-benches.tsx`. Diklik sungguhan lewat headless browser: hit/stay/giliran/Bust/akhir ronde/ronde berikutnya semua bekerja (bukti di laporan commit).
- [x] **1.5v1** UI HP sederhana (`ui/online-game.tsx`), skill antislop mode DURING. TV ditunda (butuh alur pairing TV terpisah yang belum diverifikasi; lihat README §4). Delivery Gate dijalankan, lolos (laporan commit).

## Fase 1 penuh (108 kartu, setelah v1 terbukti bisa dimainkan — TASK-1.1–1.5)
- [x] **1.1** Registrasi katalog (sudah) + konfigurasi lobi Host: `targetScore` (150|200|250, default 200), `brutalMode` (boolean, default false). *(`Flip7Settings`, `flip7SettingsSchema`/`defaultSettings` di `server/online.ts`; `RoomSettingsEditor` UI menyusul Fase 3/4 bersama layar HP/TV.)*
- [x] **1.2** `contract.ts` + `deck.ts`: tipe `Card`, `NumberCard`, `SpecialNumberCard` (`THE_ZERO`, `UNLUCKY_7`, `LUCKY_13`), `NegativeModifierCard`, `ActionCard`; generator 108 kartu + auto-reshuffle (TASK-1.2). *(10 kartu Action: 2 masing-masing dari `JUST_ONE_MORE`/`FLIP_FOUR`/`SWAP`/`STEAL`/`DISCARD`, diverifikasi ke `docs/source/PRD.md` §3.1.)*
- [x] **1.3** `rules.ts`: skor Standard/Brutal, efek Unlucky 7, proteksi Lucky 13, kunci Zero (TASK-1.3). *(`roundScore` kini menerima `status`/`brutalMode`; `canStay`, `validModifierTargets`, `validActionTargets` baru.)*
- [x] **1.4** `engine/engine.ts`: state machine `hit`/`stay`/Negative Modifier/Just One More/Steal/Swap/Discard, deferred FIFO queue Flip Four, Stay tetap jadi target sah (TASK-1.4). *(`pickTargetPlayer`/`pickTargetCard`/`chooseFlip7Bonus` baru; adapter online (`server/online.ts`) belum disambungkan ke intent baru ini — menyusul Fase 2.)*
- [x] **1.5** Vitest skenario kritis dari PRD §3.2 dan F1–F5 (TASK-1.5). *(`engine/engine-actions.test.ts`, 16 tes: Just One More + chaining [F5], Flip Four + reshuffle [F4] + pembatalan saat Bust, Steal/Swap Bust, Discard, Brutal Mode (modifier ke BUST, pilihan bonus Flip 7), Sudden Death [F2], giliran pertama ronde berikutnya [F3].)*

## Fase 2: Sinkronisasi real-time dan adapter online (TASK-2.1–2.2)
- [x] **2.1** `server/online.ts`: tambah `game_key` ke constraint DB, sinkronisasi state, kunci input pemain lain saat ada yang `PENDING_*`, payload `lastAction` (TASK-2.1). *(`pick-target-player`/`pick-target-card`/`choose-flip7-bonus` disambungkan ke `pickTargetPlayer`/`pickTargetCard`/`chooseFlip7Bonus`; penguncian giliran/target sudah ditegakkan di engine (`requireTurn`, pencocokan `pendingAction.actorId`), adapter hanya meneruskan dan menerjemahkan `Flip7RuleError`. `contract.ts`/`engine.ts` menambah `LastAction` terstruktur (`seq`, `kind`, `byPlayerId`, target(s), `card`), dibumbui di setiap titik resolusi akhir: HIT, STAY, MODIFIER, STEAL, DISCARD, SWAP, JUST_ONE_MORE, FLIP_FOUR, FLIP7_BONUS, NEW_ROUND. Migrasi `202612230001_flip_7_vengeance.sql` menambah `'flip-7-vengeance'` ke `game_rooms_game_key_check`.)*
- [x] **2.2** Reconnect (pola platform, bukan modul baru) memulihkan state pending; hubungkan modal Aturan Singkat dan kontrol Host (TASK-2.2). *(State publik selalu lengkap termasuk `pendingAction`/`pendingBrutalFlip7`, jadi reconnect lewat `view()` biasa sudah memulihkan pemilihan target yang tertunda tanpa mekanisme baru. `engine.restartGame` (host-only, dicek di adapter seperti `nine-lives`' `restart-game`) menutup game ke `GAME_OVER` tanpa pemenang/poin lalu kembali ke lobi lewat alur rematch platform yang sama. `rules.ts` menambah `QUICK_RULES`; `ui/online-game.tsx` menambah picker target pemain/kartu, pilihan bonus Flip 7 Brutal, sheet Aturan Singkat, dan menu Host → Ulang game (fungsional saja, belum dipoles).)*
- [x] **2.3** Daftar di `online-registry.ts`, `dev-games.ts`, `dev-benches.tsx`; bench `dev/flip-7-vengeance-bench.tsx` dengan bot aman/nekat/pemicu-Flip7. *(`online-registry.ts` ditambah; `dev-games.ts`/`dev-benches.tsx` sudah terdaftar sebelumnya, catatan teksnya diperbarui. `dev/bots.ts` menambah gaya "pemicu-flip7" dan menangani `PENDING_TARGET_PLAYER`/`PENDING_TARGET_CARD`/`PENDING_BRUTAL_FLIP7_CHOICE` sehingga bot bisa menuntaskan game penuh sendiri di bench.)*
- [x] **2.4** `roundPoints` untuk scoreboard lobi (terpisah dari total skor internal sampai target). *(Pemenang `GAME_OVER` mendapat +1 poin lobi, pola yang sama dengan `undercover`/`nine-lives`' `roundPoints`; `restart-game` berakhir tanpa pemenang sehingga tidak memberi poin. Dites di `server/online.test.ts`.)*

## Fase 3: Antarmuka fungsional — playable MVP (TASK-3.1–3.4)
- [ ] **3.1** Layar TV grid adaptif (2×2/3×2/4×2), kartu terbuka, modifier aktif, status, skor, Last Action Banner (TASK-3.1).
- [ ] **3.2** Layar HP: status giliran, Mini-Card Strip, HIT/STAY (disabled otomatis saat The Zero), picker target pemain (TASK-3.2).
- [ ] **3.3** Picker kartu Steal/Swap/Discard dengan label `[RISIKO BUST]`, pilihan `+15`/`-15` Brutal Flip7 (TASK-3.3).
- [ ] **3.4** Uji end-to-end 2–8 pemain: TV + beberapa sesi HP, transisi ronde, skor akhir, Sudden Death, reconnect (TASK-3.4).

## Fase 4: Polish UI, proporsi kartu, dan audio (TASK-4.1–4.4)
- [ ] **4.1** Proporsi kartu 5:7 + overlapping stack di TV (TASK-4.1).
- [ ] **4.2** Visual state meja: rotasi STAY, flip BUST (TASK-4.2).
- [ ] **4.3** Ergonomi HP 100dvh thumb-reach (TASK-4.3).
- [ ] **4.4** `ui/sfx.ts` + `sfx-pack.json` milik Flip 7 sendiri (meniru pola Nine Lives), pakai `draw.mp3`/`play.mp3` yang sudah ada, buat sisanya (bust, win, turn, select, steal, swap, discard, brutal-strike); audit visual akhir (TASK-4.4).
- [ ] **4.5** Ubah `GameModule.comingSoon` jadi `false` setelah lolos 3.4.

## Pemetaan ke task asli

| Fase asli | Task | Masuk ke |
| --- | --- | --- |
| Fase 1 Engine | 1.1–1.5 | 1.1–1.5 |
| Fase 2 Sinkronisasi | 2.1–2.2 | 2.1–2.4 |
| Fase 3 UI fungsional | 3.1–3.4 | 3.1–3.4 |
| Fase 4 Polish | 4.1–4.4 | 4.1–4.5 |
