# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-11 (UTC+7) by Codex

## Current Focus
`werewolf-game` has been merged into the updated local `main`. Werewolf target confirmation and the Night 1 intro auto-transition are included. Existing local TV recap edits are preserved in the working tree.

## Recent Changes
- Updated local `main` to `origin/main`, then merged `werewolf-game` with a merge commit; resolved `AGENTS.md` and Werewolf TV layout conflicts while retaining the current `main` lobby invite-key behavior.
- Fixed Werewolf confirmation so each player's own local second tap is required; teammate picks remain separate votes for the existing pack tally.
- Night 1 teammate recognition now returns to Fake Tap after the existing 3-second result hold.

## Next Action for Handoff
1. Run the project's review checks before pushing or opening a PR.
2. Keep the open questions: add ONUW rules to the Werewolf rules sheet; whether typed room codes should stop working without the invite link.
