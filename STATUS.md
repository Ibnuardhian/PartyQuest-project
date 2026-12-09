# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-09 19:40 (UTC+7) by OpenCode (deepseek-v4.1-flash-1017)

## Current Focus
Agent workflow docs are committed and pushed. Next work item is syncing `nine-lives-game` with `origin/main` and then opening the PR.

## Recent Changes
- Branch `nine-lives-game` at `e4ca607` (1 commit ahead of origin).
- `AGENTS.md`: new "Token-saving policy (Claude Code)" section - default is a short plan plus Hand off to OpenCode; direct coding only when asked, when the edit is 20 lines or fewer, or after two failed OpenCode attempts.
- `2d276d6`: AGENTS.md slimmed to the shared protocol; old body moved to `docs/ARCHITECTURE.md`; `.claude/agents/` and `src/games/undercover/rules.ts` point there.
- `ff8e504`: new `CLAUDE.md` (imports AGENTS.md) and `STATUS.md`; `e4ca607` records the push.

## Next Action for Handoff
1. Merge or rebase `origin/main` into `nine-lives-game`, then run tsc, eslint, and vitest in Docker.
2. Open the PR to main once the sync is clean.
3. Open questions for the user: add ONUW rules to the Werewolf rules sheet; whether typed room codes should stop working without the invite link.
