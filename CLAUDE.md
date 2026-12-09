@AGENTS.md

# Claude Code only
- Use the `ponytail` skill for structured task and memory work whenever the task writes, fixes, refactors, or reviews code.
- Plan before handing off: at most 10 numbered points, each naming the files it touches and the check that proves it.
- Hand implementation to OpenCode (`ariaseta/deepseek-v4.1-flash-1017`) through `STATUS.md` "Next Action for Handoff"; keep UI, auth, security, and hard bugs here.
- Review `rtk git diff` before every commit; update `STATUS.md` before the session ends.
- Own stages 2 and 4 of the pipeline in AGENTS.md: review with a Claude model that did not write the code, then the final gate over `STATUS.md` and `rtk git diff`.
