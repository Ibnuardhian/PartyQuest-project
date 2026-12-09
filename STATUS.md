# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-09 19:08 (UTC+7) by Claude Code (Opus 5.5)

## Current Focus
Agent workflow setup: AGENTS.md slimmed to the shared protocol (full reference moved to `docs/ARCHITECTURE.md`), CLAUDE.md and STATUS.md added, OpenCode routed to the two DeepSeek models on the Aria router.

## Recent Changes
- `AGENTS.md`: rewritten as the short protocol (map, token rules, model routing, Ponytail, self-update rules); the `next dev` block kept.
- `docs/ARCHITECTURE.md`: the previous AGENTS.md body, unchanged apart from its heading.
- `CLAUDE.md`: imports AGENTS.md, adds Claude Code planning and handoff rules.
- `.claude/agents/implementer.md`, `reviewer.md`, `src/games/undercover/rules.ts`: point at docs/ARCHITECTURE.md.
- Branch `nine-lives-game` (pushed, e03ca5c): room invite tokens and code guard, tab titles, lobby loop fix, Undercover and Werewolf rules sheets and copy, clickable catalog cards. `origin/main` has 1 commit this branch lacks.

## Next Action for Handoff
1. Commit the workflow docs above as one context when the user asks (no co-author line).
2. Merge or rebase `origin/main` into `nine-lives-game` before opening the PR to main; run tsc, eslint, and vitest in Docker after.
3. Open questions for the user: add ONUW rules to the Werewolf rules sheet; whether typed room codes should stop working without the invite link.
