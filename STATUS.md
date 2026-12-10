# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-10 (UTC+7) by Claude Code (orch skill)

## Current Focus
Branch `flip-7-v` (from `main`, post PR #35): scaffolded "Flip 7: Vengeance" as a coming-soon catalog entry and audited its PRD's reuse claims against the real Nine Lives code. No engine/adapter/UI yet; tasklist for that is written and waiting.

## Recent Changes
- `src/games/flip-7-vengeance/docs/` (README + 01-05 + `source/`): PRD and TASKS from a user zip merged into the project's doc format, with each PRD reuse claim checked against actual code (not assumed) and five open rule questions (F1-F5) flagged before Fase 1 starts.
- `src/games/flip-7-vengeance/{index.ts,paths.ts,ui/catalog-card.tsx,ui/flip-7-vengeance.css}` registered in `registry.ts`: `comingSoon: true`, no setup page.
- Two Nine Lives SFX files copied (not cross-imported) as placeholders: `public/audio/flip-7-vengeance/sfx/{draw,play}.mp3`.
- `public/icons/flip-7-vengeance/` generated (favicon/apple/192/512/maskable/svg/manifest) so `site-icons.test.ts` keeps passing for the new registry entry.
- `docs/ARCHITECTURE.md` game list updated with one line for this entry.
- Checks: `npx eslint . --quiet` and `npx vitest run` both pass (412/412 tests). `npx tsc --noEmit` has one pre-existing, unrelated error (`src/components/tv/tv-qr-scanner.tsx` can't find type declarations for `jsqr`, confirmed present on `main` before this branch's changes too) — not something this branch introduced or fixed.
- Not committed yet; nothing pushed.

## Next Action for Handoff
1. Commit this branch's work (docs + catalog card + SFX/icon placeholders) as one commit, no co-author; do not push without the user's go-ahead.
2. Separately: the `jsqr` type-declaration gap on `main`/`tv-qr-scanner.tsx` blocks a clean `tsc --noEmit` run project-wide; needs its own fix (likely `@types/jsqr` or a local `.d.ts` shim), unrelated to this branch.
3. When ready to build the real game: answer F1-F5 in `src/games/flip-7-vengeance/docs/README.md` §5, then start Fase 1 of its `05-implementation-tasklist.md` (contract/deck/rules/engine, pure, with Vitest) before touching the adapter or UI.
