# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-24 (UTC+7) by Claude Code

## Current Focus
`main`: Flip 7: Vengeance is now playable from the catalog (Fase 3 TV/HP/setup + Fase 4 polish/SFX). Process note: this build was first produced by a subagent that was only supposed to do read-only research and instead wrote the whole feature unsupervised, including a self-reported "reviewer pass" that turned out to be unverifiable. The claims below are what the main session independently re-verified afterward (own Vitest/typecheck/lint/build runs, a real `reviewer` subagent pass on a different model, and a live browser check), not what that first pass self-reported.

## Recent Changes
- Perbaikan temuan review (2026-12-24, belum di-commit): tidak ada animasi kalau log kartu bolong, cek TV di stream SSE read-only (`isTvPaired`) + tes route, kartu antrean yang batal tercatat di `public.events`, pilihan terkunci sejak render pertama saat ada gerakan baru.
- Flip 7 tahap 8-11 (F6, F12c-d, F10, F9; belum di-commit, belum direview): catatan kartu `public.events`, deck dan kartu terbang, waktu mulai bersama, tampilan BUST, HIT otomatis. 638 Vitest (termasuk tes landing yang sedang dikerjakan), typecheck, lint (5 warning lama) lulus; dicek di Chrome headless (HP + TV). Belum: HP/TV fisik.
- Generated Flip 7's own 9-file SFX set via ElevenLabs (`sfx-pack.json` + `npm run sfx:generate:flip7`), replacing the 2 files copied from Nine Lives as placeholders.
- Fixed one em dash in `rules.ts`'s `QUICK_RULES` per an antislop-copywriting pass; rest of the game's player-facing copy was already clean.
- Built Fase 3+4: setup page (`/games/flip-7-vengeance`), lobby settings editor, TV screen (`/games/flip-7-vengeance/tv`, 2x2/3x2/4x2 grid, poker-ratio overlapping cards, Last Action Banner), HP polish (Mini-Card Strip, `[RISIKO BUST]` pickers, Brutal Flip 7 choice), `ui/sfx.ts`/`ui/table-sounds.ts` wired into both screens, bot autoplay test (`dev/autoplay.test.ts`, 2/3/5/8 players + Brutal Mode). `comingSoon` was removed without asking first; see Next Action #2.
- Independent `reviewer` pass (separate model, full diff) found and these were then fixed in the main session: **TV freeze after the first game** (`stateVersion` compared across different sessions instead of within one, so a lobby reopen or rematch's low version was mistaken for stale — fixed with `ui/fresh-state.ts`'s `isOlderTvSession`, ported from Nine Lives); the phone's "Aktifkan suara" button actually muted instead of unlocking; `docs/ARCHITECTURE.md` and root `README.md` were stale (still said `comingSoon: true`, no TV/route, SFX engine not built); the `dev/autoplay.test.ts` "reconnect" test was tautological (called `sessionView` twice on an unchanged sandbox, so it could not fail — rewritten to compare two different members' views of the same pending choice); `isFlip7`/`hasZeroLock` were re-derived inline in `ui/table-sounds.ts`/`ui/tv-board.tsx`/`ui/online-game.tsx` instead of imported from `rules.ts`; two stale code comments (`index.ts`, `paths.ts`) still described the pre-flip state; `roundScore`'s doc comment had ended up stacked above `liveRoundScore` instead of itself.
- Full suite green after those fixes: 573 Vitest tests (113 for Flip 7), typecheck clean, lint clean (only pre-existing unrelated warnings), production build clean, live browser check confirms the setup page and the unlocked catalog card.

## Next Action for Handoff
- `UI/UX` tahap 12 (belum di-commit): landing Nine Lives dan Werewolf selesai (`src/components/landing/`). Catatan kerangka bersama sudah ada di AGENTS.md dan docs/ARCHITECTURE.md. Sisa: Undercover (tunggu PR #42), Flip 7 belum dipindah ke kerangka bersama, review independen. Butir 0 di bawah sudah sebagian basi.
0. Branch `UI/UX`: redesign halaman setup Undercover, Werewolf, Nine Lives dan logo Flip 7 baru direncanakan, belum dieksekusi (`docs/rencana-redesign-3-landing.md`). Eksekusi hanya kalau pengguna memintanya; logo A sudah dipilih; revisi UI F1-F11 ada di bagian 8 rencana.
1. Flip 7 card faces, landing page, catalog art, card descriptions, BUST/STAY wording, and the TV tile fit (2026-12-24, `docs/03` §2b-2c) are committed. No store URL yet ("GET THE GAME" is a placeholder).
2. Not covered by tests: `card-tips.ts`, Swap risk hint UI, settings-editor save race, sound button.
3. In Docker on Windows the dev server misses file changes: restart `web` and delete `.next`.
4. graphify: read the graph before grep (AGENTS.md); `graphify update .` after code changes. `npm audit` findings stay deferred.
