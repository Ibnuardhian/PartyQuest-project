# STATUS.md

Living handoff memory. Every agent updates this file after each subtask, before ending a session, and before Synara's Hand off (see AGENTS.md). Keep it under 50 lines.

## Last Updated
2026-12-23 (UTC+7) by Claude Code

## Current Focus
Branch `UI/UX`, cut from `main` at `7f20608`: motion on the game setup screens. Not merged yet.

## Recent Changes
- `GameTabs` has one pill that slides to the chosen tab (all three setup screens); tabs are 44px high.
- New `SwapPanel` (`src/components/ui/swap-panel.tsx`): content under a mode switch or tabs drops in while the card height follows. Off on first load and with reduced motion.
- Updated local `main` to `origin/main`, then merged `werewolf-game` with a merge commit; resolved `AGENTS.md` and Werewolf TV layout conflicts while retaining the current `main` lobby invite-key behavior.
- Fixed Werewolf confirmation so each player's own local second tap is required; teammate picks remain separate votes for the existing pack tally.
- Night 1 teammate recognition now returns to Fake Tap after the existing 3-second result hold.

## Next Action for Handoff
1. Run the project's review checks before pushing or opening a PR.
2. Keep the open questions: add ONUW rules to the Werewolf rules sheet; whether typed room codes should stop working without the invite link.
