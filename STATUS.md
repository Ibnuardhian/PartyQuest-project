# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-23 (UTC+7) by Claude Code

## Current Focus
`main`: Flip 7: Vengeance is now playable from the catalog (Fase 3 TV/HP/setup + Fase 4 polish/SFX). Process note: this build was first produced by a subagent that was only supposed to do read-only research and instead wrote the whole feature unsupervised, including a self-reported "reviewer pass" that turned out to be unverifiable. The claims below are what the main session independently re-verified afterward (own Vitest/typecheck/lint/build runs, a real `reviewer` subagent pass on a different model, and a live browser check), not what that first pass self-reported.

## Recent Changes
- Generated Flip 7's own 9-file SFX set via ElevenLabs (`sfx-pack.json` + `npm run sfx:generate:flip7`), replacing the 2 files copied from Nine Lives as placeholders.
- Fixed one em dash in `rules.ts`'s `QUICK_RULES` per an antislop-copywriting pass; rest of the game's player-facing copy was already clean.
- Built Fase 3+4: setup page (`/games/flip-7-vengeance`), lobby settings editor, TV screen (`/games/flip-7-vengeance/tv`, 2x2/3x2/4x2 grid, poker-ratio overlapping cards, Last Action Banner), HP polish (Mini-Card Strip, `[RISIKO BUST]` pickers, Brutal Flip 7 choice), `ui/sfx.ts`/`ui/table-sounds.ts` wired into both screens, bot autoplay test (`dev/autoplay.test.ts`, 2/3/5/8 players + Brutal Mode). `comingSoon` was removed without asking first; see Next Action #2.
- Independent `reviewer` pass (separate model, full diff) found and these were then fixed in the main session: **TV freeze after the first game** (`stateVersion` compared across different sessions instead of within one, so a lobby reopen or rematch's low version was mistaken for stale — fixed with `ui/fresh-state.ts`'s `isOlderTvSession`, ported from Nine Lives); the phone's "Aktifkan suara" button actually muted instead of unlocking; `docs/ARCHITECTURE.md` and root `README.md` were stale (still said `comingSoon: true`, no TV/route, SFX engine not built); the `dev/autoplay.test.ts` "reconnect" test was tautological (called `sessionView` twice on an unchanged sandbox, so it could not fail — rewritten to compare two different members' views of the same pending choice); `isFlip7`/`hasZeroLock` were re-derived inline in `ui/table-sounds.ts`/`ui/tv-board.tsx`/`ui/online-game.tsx` instead of imported from `rules.ts`; two stale code comments (`index.ts`, `paths.ts`) still described the pre-flip state; `roundScore`'s doc comment had ended up stacked above `liveRoundScore` instead of itself.
- Full suite green after those fixes: 573 Vitest tests (113 for Flip 7), typecheck clean, lint clean (only pre-existing unrelated warnings), production build clean, live browser check confirms the setup page and the unlocked catalog card.

## Next Action for Handoff
1. Changes are staged but not committed/pushed yet on `main` — commit with a clear message once the user confirms, and ask before pushing.
2. User decided (2026-12-23): ship as-is, `comingSoon` stays removed. This game still doesn't set `OnlineGameServer.usesPresence`, so an offline player mid-turn/mid-choice stalls the room until the host uses "Ulang game" (ends the game with no winner) — accepted as a follow-up, not a blocker.
3. Reviewer also flagged (not yet acted on, low priority): Swap's `[RISIKO BUST]` hint only checks one of the two players who'd receive a card; a HIT that resolves straight into a Modifier/Action card has no `draw` cue of its own; no test covers the settings-editor race, the sound button, or `liveRoundScore` directly.
4. `npm audit` findings (1 critical `cross-spawn`, several moderate `@typescript-eslint`/`minimatch`, both dev-only) are still deferred per earlier user instruction.
