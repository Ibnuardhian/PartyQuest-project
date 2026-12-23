# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-23 (UTC+7) by Claude Code

## Current Focus
Branch `flip-7-v`: Fase 1 (engine) and Fase 2 (online adapter) done and reviewer-audited; just merged the latest `origin/main` (PR #39, `UI/UX`) in to re-test against current platform code before deciding when to merge into `main`. Fase 3 (TV/HP UI, catalog setup page) not started; `comingSoon: true` stays on.

## Recent Changes
- Reviewer subagent found 13 issues (3 Critical, 3 High, 3 Medium, 4 Low) in the Phase 1+2 diff; all fixed and committed (`1ecf917`), pushed to `origin/flip-7-v`: missing `alive` field breaking real online-room actions, Steal/Swap target-pick deadlocks, Flip 7's +15 bonus wrongly replacing instead of stacking on the normal score, Lucky 13's bust exemption being unconditional, multi-qualifier winner pick using round score instead of total score (plus a new `suddenDeathContenderIds` field to scope Sudden Death correctly), Just One More only remembering the last nested target, a deferred Flip Four queue item resolving after the round should already have ended, and round 1 not seating randomly.
- Added 20 regression tests for all of the above in `engine-actions.test.ts`; full suite (61 files/490 tests), typecheck, lint, and production build all passed before and after.
- Cleaned up a stale `test-runner` subagent worktree and its orphaned Docker volumes.
- Merged `origin/main` into `flip-7-v`: only `STATUS.md` conflicted (resolved here); `docs/ARCHITECTURE.md` auto-merged. `main` had moved 48 commits ahead since the branch point, touching shared platform code (`src/lib/rate-limit.ts`, `src/lib/validation.ts`, room API routes, `package.json`) that Flip 7's adapter had never been tested against.

## Next Action for Handoff
1. Re-run the full test/typecheck/lint/build suite now that `origin/main` is merged in, since several shared platform files changed since this branch forked.
2. Run `npm run db:migrate` from an empty database to confirm the full migration chain (including the newer `tv_link_codes`/`room_invite_salt` migrations this branch never had) still applies cleanly before Flip 7's own migration.
3. Merging `flip-7-v` into `main` is on hold pending the user's decision on timing (Fase 3 UI isn't built yet); do not merge into `main` without that go-ahead.
