# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-09 20:05 (UTC+7) by OpenCode (deepseek-v4.1-flash-1017)

## Current Focus
Agent workflow docs are committed and pushed. Next work item is syncing `nine-lives-game` with `origin/main` and then opening the PR.

## Recent Changes
- Uncommitted: `AGENTS.md` gains "Pipeline review and verification" (implement in OpenCode, review in Claude, E2E via `e2e-deepseek`, final Opus gate before commit; docs-only skips review and E2E); `CLAUDE.md` names Claude as owner of stages 2 and 4.
- Branch `nine-lives-game` at `9797f0e`, level with origin, tree clean before this docs edit.
- `AGENTS.md`: "Token-saving policy (Claude Code)" - short plan plus Hand off by default; direct coding only when asked, edits of 20 lines or fewer, or after two failed OpenCode attempts.
- `2d276d6`: AGENTS.md slimmed to the shared protocol; old body moved to `docs/ARCHITECTURE.md`; `.claude/agents/` and `src/games/undercover/rules.ts` point there.
- `ff8e504`: new `CLAUDE.md` (imports AGENTS.md) and `STATUS.md`; `e4ca607` records the push.

## Next Action for Handoff
1. Merge or rebase `origin/main` into `nine-lives-game`, then run tsc, eslint, and vitest in Docker.
2. Open the PR to main once the sync is clean.
3. Open questions for the user: add ONUW rules to the Werewolf rules sheet; whether typed room codes should stop working without the invite link.
