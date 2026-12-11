# AGENTS.md

Single source of truth for every agent (Claude Code and OpenCode). Full rules and architecture: `docs/ARCHITECTURE.md` (read only the section you need). Handoff state: `STATUS.md`.

## Stack and map
- Next.js App Router + TypeScript + Tailwind; PostgreSQL via `pg` (server-only, no Supabase); Vitest; Docker Compose. Replies to the user in Indonesian.
- `src/app/` pages and route handlers (`api/rooms`, `api/guest`, `api/tv`, `api/games`); `room/[code]` lobby and play; `games/<game>` setup and TV pages; `dev/` sandbox.
- `src/games/<game>/` one self-contained game each (undercover, werewolf, nine-lives): engine, `rules.ts`, `server/` adapter, `ui/`, `dev/` bench, `index.ts`. Registries: `registry.ts`, `online-registry.ts`, `dev-games.ts`.
- `src/components/` platform UI only (catalog, lobby, site, tv, ui kit). `src/lib/` server modules: `db`, `rooms` (repository, code guard, invites), `auth` (guest cookie), `realtime` (LISTEN/NOTIFY to SSE), `tts`.
- `db/migrations/*.sql` applied by `scripts/migrate.mjs`. Deploy: `compose.prod.yaml`, `deploy/HOSTINGER.md`, `.github/workflows/deploy.yml`.
- Commands (inside Docker only): `docker compose up` (web on :3100), `docker compose run --rm web sh -c "npx tsc --noEmit && npx eslint src && npx vitest run"`.

## Non-negotiables (details in docs/ARCHITECTURE.md)
- Platform code never holds game rules or labels; games plug in through `GameModule` and `OnlineGameServer`.
- Server derives the user from the signed `pq_guest` cookie only; validate membership, phase, and turn server-side; never send secret words or roles to a client that may not see them; NOTIFY/SSE carry only the room id.
- Room lookups go through `findRoomForCode` (brute-force guard); share links carry the invite token.
- Secrets live in runtime env only: never read or edit `.env`, never commit secrets or the dev password.
- UI copy: Indonesian, no emoji, no em dashes, tap targets at least 44 px.
- Never claim tests, builds, or deploys passed without running them. Commit or push only when the user asks, one commit per context, no co-author line.

## Token protocol
- Prefix every terminal command with `rtk` (OpenCode and plain bash): `rtk git status`, `rtk git diff`, `rtk npm run build`, `rtk tsc --noEmit`. In Claude Code the `rtk hook claude` PreToolUse hook rewrites commands already. Use `rtk bypass <cmd>` only when condensed output is unusable.
- Never read `node_modules` (except the Next guide in `node_modules/next/dist/docs/`), `.next`, `dist`, `build`, `.git`, `graphify-out`, or lockfiles.
- Read line ranges or grep for symbols instead of whole large files (`docs/ARCHITECTURE.md`, `README.md`, `CHANGELOG.md`, engine files).
- Keep replies short: changed files, checks run with results, open risks.

## Token-saving policy (Claude Code)
- Default: do not write or edit large code here. Post a short plan (max 10 points), update `STATUS.md`, then suggest the user press **Hand off** to OpenCode `deepseek-v4.1-flash-1017` for the coding.
- Direct coding here is still allowed when: 1) the user explicitly asks for it ("kerjakan langsung di sini", "jangan hand off"); 2) the edit is tiny (≤ 20 lines) so the hand-off costs more than doing it here; 3) fallback, after OpenCode/DeepSeek failed to fix the same error twice.
- Keep the task structure and memory short through the `ponytail` skill.

## Model routing in Synara
- Claude Code: Plan Mode, architecture and design, Ponytail orchestration, auth and security work, and reviewing `rtk git diff` before every commit.
- OpenCode `ariaseta/deepseek-v4.1-flash-1017` (default): main executor for feature implementation, multi-file edits, refactors, and unit tests.
- OpenCode `ariaseta/deepseek-v4.1-flash:fast`: fast debugging and real-time UI or logic iteration.
- Claude Code subagents in `.claude/agents/` (code-searcher, implementer, test-runner, reviewer) stay available; never review code with the model that wrote it.

## Ponytail (smallest complete change)
- Skill `ponytail` v5.3.2 (plugin cache `~/.claude/plugins/cache/ponytail/ponytail/5.3.2/skills/ponytail/SKILL.md`). Levels: `lite`, `full` (default), `ultra`; switch with `/ponytail <level>`, stop with "stop ponytail".
- Before writing, list every place the change must reach: callers, tests, fixtures, config, exports, and what it could break.
- Pick the first option that fully works: skip what nobody asked for; reuse what the codebase has; then the standard library or platform; then an installed dependency; never add a dependency for a few lines.
- No speculative abstractions, options, or "for later" code; keep the existing structure; deletion beats addition.
- Bug fix: grep every caller first, fix the root cause once in the shared code.
- New non-trivial logic (branching, parsing, money, security) ships with one small test. A known shortcut gets `// shortcut: <limit>, <when to upgrade>`.
- Never cut validation at trust boundaries, data-loss handling, security, or accessibility.
- End each reply with one or two lines: what was skipped or not checked, and any risk.

## Pipeline review and verification
- 1. Implementation in OpenCode `deepseek-v4.1-flash-1017`.
- 2. Code review by a Claude model other than the implementer: read `rtk git diff` for logic, security, and edge cases; read-only, no edits.
- 3. E2E verification through the `e2e-deepseek` subagent (`deepseek-v4.1-flash:fast`) for any change that touches code; record the result in `STATUS.md`.
- 4. Final audit (Claude Opus): check `STATUS.md` and `rtk git diff` as the last gate before `git commit`.
- Docs-only changes skip steps 2 and 3 but still get the final audit.

## Self-update rules (mandatory for every agent)
- After each finished subtask, before ending a session, and before Synara's Hand off: update `STATUS.md` without being asked (Last Updated, Current Focus, Recent Changes, Next Action for Handoff). Keep it under 50 lines; drop the oldest changes.
- When folders, dependencies, API routes, or the database schema change: update the matching lines in this file and the section in `docs/ARCHITECTURE.md` in the same change, so both match the code.
- Game rules changed: update the game's `rules.ts` and `README.md` with the engine.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Graphify

When `graphify-out/graph.json` exists, use the graph before searching or reading source files for codebase questions. Use focused `graphify` commands (`query`, `def`, `callers`, `callees`, `chain`, `importers`, `tests`, `outline`, `path`, or `explain`) and read only the pointed-to source. Run `graphify update .` after modifying code. Expected generated graph changes should be kept with the related code changes.
