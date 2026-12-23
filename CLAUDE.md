@AGENTS.md

# Claude Code only
- Use the `ponytail` skill for structured task and memory work whenever the task writes, fixes, refactors, or reviews code.
- Plan before implementing: list the files it touches and the check that proves it. Keep UI, auth, security, and hard bugs in the main session, per AGENTS.md's model routing table.
- Review every diff with the `reviewer` subagent (a different model from the one that wrote the code) before merge, per AGENTS.md.
- Update `STATUS.md` before the session ends, where that file is kept.
