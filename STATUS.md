# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-09 20:25 (UTC+7) by OpenCode (deepseek-v4.1-flash-1017)

## Current Focus
PR #35 (agent docs) is open against main with the branch already merged with `origin/main`; checks passed. Next is review and merge of the PR.

## Recent Changes
- `origin/main` merged into `nine-lives-game` (`3c333f6`), no conflicts; pushed.
- Docker checks after the merge: `npx tsc --noEmit` clean, `npx eslint src` clean, `npx vitest run` 412 tests passed in 56 files.
- PR #35 opened: "Agent docs: token-saving protocol, shared ARCHITECTURE, review pipeline" (7 files, +274/-185).
- `2d276d6`: AGENTS.md slimmed to the shared protocol; old body moved to `docs/ARCHITECTURE.md`; `.claude/agents/` and `src/games/undercover/rules.ts` point there.
- `ff8e504`: new `CLAUDE.md` (imports AGENTS.md) and `STATUS.md`; `e4ca607` records the push.

## Next Action for Handoff
1. Review PR #35 and merge it to main once CI is green.
2. Keep the two open questions for the user: add ONUW rules to the Werewolf rules sheet; whether typed room codes should stop working without the invite link.
