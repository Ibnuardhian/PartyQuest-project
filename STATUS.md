# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-26 (UTC+7) by Claude Code

## Current Focus
3 perbaikan UI (kartu katalog tanpa lockup dengan seni di kanan atas, pengaturan pack Exploding Cat, kartu "Baru di sini?" di lobi): selesai dan direview, belum di-commit.
Exploding Cat revisi UI dan paket Imploding (26 Des, branch `exploding-cat-ui-v2`, di-commit dan di-push, belum ada PR): tema Bold & Modern terang/gelap, kipas tangan, curi kartu tertutup, api Attack, gauge bahaya, Armageddon beranimasi, bot lebih pintar bernama ilmuwan, skenario `/dev`, toggle Imploding. Targeted Attack boleh ke diri sendiri kecuali Good vs Evil. Belum dicek: HP asli, suara.
Paket Streaking selesai di `exploding-cat-ui-v2` (26 Des: semua sudah direview dan diperbaiki, 1143+ tes, typecheck, lint, production build lolos; belum di-commit): perbaikan review (8 butir, termasuk nama berwarna dan vote lobi batal oleh 1/2 penolakan) sudah masuk, 1140 tes, typecheck, dan lint lolos; layar baru dicek di Chrome headless (320 px dan desktop, terang/gelap). Belum: HP asli, production build, satu ronde dimainkan manusia. Sesudah itu: jendela Nope 2/3/5 detik, modal susun kartu baru, kotak edisi di navbar, kartu bertanda desktop, tombol lobi host di navbar, suara ledakan (ElevenLabs), pemberitahuan serangan, catatan giliran terutang, gaya tombol kotak.
Antrean (user): Barking dan Zombie, satu per satu.
Terbaru (26 Des): di PR #49 juga ada UX kartu Exploding Cat, modal pilih sasaran Flip 7, label Brutal di header HP, dan ganti nama sendiri di lobi (migrasi `202612260001`). Sudah direview dan diperbaiki; 953 tes dan production build lolos. PR belum di-merge (tunggu user). Di Werewolf hanya host yang bisa mengganti nama (keputusan user). Route ganti nama punya tes; 958 tes lolos. Review ulang dan cek 320 px selesai (lobi tidak lagi bergeser ke samping). Batasan diketahui: di Werewolf pemain yang keluar lalu masuk lagi memilih nama baru.

Game baru `exploding-cat` (branch `exploding-cat`, nama tampil Exploding Cat): Online Room saja, edisi Original, Party Pack, Good vs Evil. Riset, desain, dan tasklist di `src/games/exploding-cat/docs/`. Fase 1-5 di-commit dan `main` sudah digabung. Fase 6 (rilis): landing `/games/exploding-cat`, kartu katalog, `comingSoon` dicabut (disetujui user), README diperbarui. Berikutnya review akhir lalu PR ke `main`; user yang merge. Belum dicek: HP fisik, keyboard layar, pembaca layar, suara SFX.

Flip 7 (PR #48, sudah di-merge ke `main`): layar HP 2 kolom mulai 4 pemain, 3 kolom mulai 7; maksimal pemain 8 → 12; kartu Action tampil di baris pemegangnya lalu terbang ke buangan; 5 temuan reviewer sudah diperbaiki; 3 kolom, stempel STAY, titik hijau, batas 12 pemain, dan bot bernama tokoh Yunani (Bot Apollo–Bot Morpheus) sudah direview dan diperbaiki; production build lolos;

Undercover (PR #46, sudah di-merge ke `main`, belum direview): +10 pasangan kata satu kata per kategori (60; total 210).

Flip 7 (`flip-7-v`, belum di-commit, belum direview): skor kartu angka dihitung penuh, `÷2` hanya dari kartu modifier dan sebelum pengurangan; gaya bot diatur ulang lewat simulasi.

`main`: Flip 7: Vengeance is now playable from the catalog (Fase 3 TV/HP/setup + Fase 4 polish/SFX). Process note: this build was first produced by a subagent that was only supposed to do read-only research and instead wrote the whole feature unsupervised, including a self-reported "reviewer pass" that turned out to be unverifiable. The claims below are what the main session independently re-verified afterward (own Vitest/typecheck/lint/build runs, a real `reviewer` subagent pass on a different model, and a live browser check), not what that first pass self-reported.

## Recent Changes
- Exploding Cat dan Flip 7 UX + ganti nama sendiri di lobi (2026-12-26, di PR #49): kartu beraksen warna, modal sasaran, dropdown jenis kartu, modal kartu Flip 7, suara draw/bust di semua HP, migrasi `202612260001`. 952 Vitest, typecheck, build lulus. PR #49 jangan di-merge dulu; perubahan sesudah review Fase 6 belum direview. Belum: HP fisik, fokus Tab lembar aturan, status lobi.
- Flip 7: Steal dan Swap kini juga memindahkan kartu modifier (2026-12-24, belum di-commit, belum direview). 722 Vitest, typecheck, lint (5 warning lama) lulus; belum dicek di browser.
- Werewolf memakai font Pirata One di semua layarnya (2026-12-24, branch `UI/UX`, belum di-commit, belum direview).
- Perbaikan temuan review (2026-12-24, belum di-commit): tidak ada animasi kalau log kartu bolong, cek TV di stream SSE read-only (`isTvPaired`) + tes route, kartu antrean yang batal tercatat di `public.events`, pilihan terkunci sejak render pertama saat ada gerakan baru.
- Flip 7 tahap 8-11 (F6, F12c-d, F10, F9; belum di-commit, belum direview): catatan kartu `public.events`, deck dan kartu terbang, waktu mulai bersama, tampilan BUST, HIT otomatis. 638 Vitest (termasuk tes landing yang sedang dikerjakan), typecheck, lint (5 warning lama) lulus; dicek di Chrome headless (HP + TV). Belum: HP/TV fisik.
- Generated Flip 7's own 9-file SFX set via ElevenLabs (`sfx-pack.json` + `npm run sfx:generate:flip7`), replacing the 2 files copied from Nine Lives as placeholders.
- Fixed one em dash in `rules.ts`'s `QUICK_RULES` per an antislop-copywriting pass; rest of the game's player-facing copy was already clean.
- Built Fase 3+4: setup page (`/games/flip-7-vengeance`), lobby settings editor, TV screen (`/games/flip-7-vengeance/tv`, 2x2/3x2/4x2 grid, poker-ratio overlapping cards, Last Action Banner), HP polish (Mini-Card Strip, `[RISIKO BUST]` pickers, Brutal Flip 7 choice), `ui/sfx.ts`/`ui/table-sounds.ts` wired into both screens, bot autoplay test (`dev/autoplay.test.ts`, 2/3/5/8 players + Brutal Mode). `comingSoon` was removed without asking first; see Next Action #2.
- Independent `reviewer` pass (separate model, full diff) found and these were then fixed in the main session: **TV freeze after the first game** (`stateVersion` compared across different sessions instead of within one, so a lobby reopen or rematch's low version was mistaken for stale — fixed with `ui/fresh-state.ts`'s `isOlderTvSession`, ported from Nine Lives); the phone's "Aktifkan suara" button actually muted instead of unlocking; `docs/ARCHITECTURE.md` and root `README.md` were stale (still said `comingSoon: true`, no TV/route, SFX engine not built); the `dev/autoplay.test.ts` "reconnect" test was tautological (called `sessionView` twice on an unchanged sandbox, so it could not fail — rewritten to compare two different members' views of the same pending choice); `isFlip7`/`hasZeroLock` were re-derived inline in `ui/table-sounds.ts`/`ui/tv-board.tsx`/`ui/online-game.tsx` instead of imported from `rules.ts`; two stale code comments (`index.ts`, `paths.ts`) still described the pre-flip state; `roundScore`'s doc comment had ended up stacked above `liveRoundScore` instead of itself.
- Full suite green after those fixes: 573 Vitest tests (113 for Flip 7), typecheck clean, lint clean (only pre-existing unrelated warnings), production build clean, live browser check confirms the setup page and the unlocked catalog card.

## Next Action for Handoff
0. `flip-7-v` (2026-12-25): skor Flip 7 penuh (÷2 hanya dari kartu), Steal/Swap memindahkan modifier, pilih target tanpa modal, gaya bot, bot Nine Lives, jeda REVERSE, suara baru, dan kembali ke lobi di-review, di-commit, dan di-push. Belum di-PR ke main.
0. Branch `flip-7-v` (2026-12-24): bot Flip 7 di Online Room (host menambah di lobi), footer katalog dirapikan, ikon PartyQuest baru; di-review, di-commit, dan di-push. PR #43 (`UI/UX` ke main) masih terbuka.
0. Branch `UI/UX`: rencana `docs/rencana-redesign-3-landing.md` tahap 0-11 dan landing Nine Lives/Werewolf sudah di-commit dan di-push. `main` (PR #42, popup giliran pertama Undercover) sudah digabung. Landing Undercover di `src/components/landing/` selesai (belum di-commit, belum direview; dicek di Chrome headless 360 dan 1280 px, termasuk Pass-and-Play sampai pembagian kata dan buat/gabung room). Sisa: Flip 7 belum dipindah ke `src/components/landing/`, uji di HP dan TV fisik.
1. Flip 7 card faces, landing page, catalog art, card descriptions, BUST/STAY wording, and the TV tile fit (2026-12-24, `docs/03` §2b-2c) are committed. No store URL yet ("GET THE GAME" is a placeholder).
2. Not covered by tests: `card-tips.ts`, Swap risk hint UI, settings-editor save race, sound button.
3. In Docker on Windows the dev server misses file changes: restart `web` and delete `.next`.
4. graphify: read the graph before grep (AGENTS.md); `graphify update .` after code changes. `npm audit` findings stay deferred.
