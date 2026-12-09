# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-09 19:40 (UTC+7) by OpenCode (deepseek-v4.1-flash-1017)

## Current Focus
Agent workflow docs are committed and pushed. Next work item is syncing `nine-lives-game` with `origin/main` and then opening the PR.

## Recent Changes
- Branch `nine-lives-game` pushed to `ff8e504`; working tree clean.
- `2d276d6`: AGENTS.md slimmed to the shared protocol; old body moved to `docs/ARCHITECTURE.md`; `.claude/agents/` and `src/games/undercover/rules.ts` point there.
- `ff8e504`: new `CLAUDE.md` (imports AGENTS.md) and `STATUS.md`.
- Earlier game work (already pushed, up to `e03ca5c`): invite tokens and code guard, tab titles, lobby loop fix, Undercover and Werewolf rules sheets and copy, clickable catalog cards.
- `origin/main` still has 1 commit this branch lacks.

## Next Action for Handoff
1. Merge or rebase `origin/main` into `nine-lives-game`, then run tsc, eslint, and vitest in Docker.
2. Open the PR to main once the sync is clean.
3. Open questions for the user: add ONUW rules to the Werewolf rules sheet; whether typed room codes should stop working without the invite link.
