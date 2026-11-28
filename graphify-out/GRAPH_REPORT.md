# Graph Report - PartyQuest-project  (2026-11-28)

## Corpus Check
- 297 files · ~107,784 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 13 file(s) not represented in the graph (top: .css 7, (none) 4, .example 2)

## Summary
- 1517 nodes · 3454 edges · 166 communities (87 shown, 79 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.87)
- Token usage unavailable: agent usage metadata was not returned; 0 recorded is not zero consumption.

## Community Hubs (Navigation)
- One Night Gameplay
- PostgreSQL Room Schema
- Game Landing Pages
- Werewolf Voice Pilot
- JavaScript Toolchain
- Room Event API
- Local Docker Setup
- Werewolf Game Contract
- Voice Generation Scripts
- Classic Werewolf Engine
- Room API Handlers
- Werewolf Roles and Narration
- TV Room API
- Undercover Local Mode
- Werewolf TV Display
- Advanced Werewolf Rules
- Voice Runtime Providers
- Classic Engine Tests
- Room Persistence Layer
- Voice API
- Room Creation UI
- Room Settings UI
- TypeScript Compiler Settings
- Online Room Lobby
- TV Pairing API
- Undercover Online Types
- Undercover Word Pairs
- Undercover Rules Engine
- Night Actions UI
- Undercover Server Contract
- Narration Tests
- Night Phase Timing
- Werewolf Online State
- Werewolf Role Setup
- Classic Engine Tests
- Guest Session Authentication
- Fake Tap Mini Game
- Room Lobby Experience
- Deployment Workflow
- Clue Window Rules
- Classic Online Rules
- Production Compose Settings
- TTS API Route
- Production Database Stack
- Online Intent Types
- Online Game Server
- TV Pairing Screen
- Narration Templates
- Production Container Build
- PostgreSQL Environment
- Deployment Pipeline
- Deployment Secrets
- PostgreSQL Container Settings
- Minion Narration
- Voice Pilot API
- Game Module Contract
- Room Event Stream
- Hostinger Deployment Guide
- Production Compose Services
- Database Health Checks
- Web Container Runtime
- Deployment Endpoint Settings
- CI Workflow Conditions
- Voting Interface
- Edge Neural Voice
- Voice System Design
- Database Runtime Environment
- Robber Narration
- Seer Narration
- Werewolf Play Route
- Hunter Elimination UI
- Werewolf Specifications
- Server Deadline Coordination
- Workflow Triggers
- Drunk Role Narration
- Insomniac Narration
- Mason Narration
- Application Global Styles
- Classic Werewolf Rules
- One Night Rules
- Online Game Architecture
- Game Module Architecture
- Voice Provider Fallback
- Hunter Revenge Narration
- Night Phase Narration
- One Night Morning Narration
- One Night Voting Countdown
- Silence Spell Rules
- Voting Tie Narration
- Lone Wolf Victory
- Lovers Victory
- Undercover Victory Rules
- Pass and Play Modes
- Role Card Interface
- Guest Cookie Security
- Shared TV Narration
- Advanced Role Changelog
- Undercover Round Rules
- Hostinger Deployment Workflow
- Multi Kill Announcement
- No Kill Announcement
- Single Kill Announcement
- Discussion Start Announcement
- Discussion Timer Warning
- Tie Vote Outcome
- Execution Result Voice
- One Night Device Instructions
- Prince Protection Announcement
- Troublemaker Turn End
- Troublemaker Extra Vote
- Troublemaker Card Swap
- Apprentice Seer Turn
- Cupid Role Turn
- Dire Wolf Turn
- Guardian Angel Turn
- Night Turn Timer
- Mason Role Turn
- Seer Role Turn
- Sorcerer Role Turn
- Spellcaster Role Turn
- Vampire Role Turn
- Werewolf Role Turn
- Witch Role Turn
- Vampire Bite Outcome
- Voting Start Announcement
- Werewolf Turn Closure
- Lone Werewolf Search
- Werewolf Pack Selection
- PostCSS Configuration
- Game Catalog Interface
- Jester Narrator Script
- Anti Tell Interface
- Shared TV Pairing
- Classic Werewolf Rules
- Code Search Agent
- Feature Implementation Agent
- Code Review Agent
- Test Runner Agent
- Graph Repository Navigation
- PartyQuest Platform Overview
- Production Cleanup Service
- SSE Reverse Proxy
- Drunk Role Turn
- One Night Intro
- Tanner Victory
- Vampire Victory
- Villager Victory
- Werewolf Victory
- Game Definition Contract
- Authentication Migration Notes
- Undercover MVP Specification
- Room Rematch Policy
- Jester Character Profile
- Jester Continuation Line
- Werewolf Product Vision
- AFK Penalty Rules
- Narration Implementation Tasks
- Engine Implementation Tasks
- Shared Game UI Kit
- Undercover Noir Theme
- Werewolf Dark Theme

## God Nodes (most connected - your core abstractions)
1. `OnuwLocalGame()` - 46 edges
2. `apiError()` - 40 edges
3. `react` - 33 edges
4. `vitest` - 33 edges
5. `apiSuccess()` - 33 edges
6. `requireGuest()` - 33 edges
7. `public.game_rooms` - 32 edges
8. `next` - 31 edges
9. `normalizeRoomCode()` - 30 edges
10. `applyClassicAction()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `joinRoom()` --calls--> `ensureBrowserGuest()`  [EXTRACTED]
  src/components/lobby/room-lobby.tsx → src/lib/auth/browser-guest.ts
- `expire()` --calls--> `advanceClassic()`  [EXTRACTED]
  src/games/werewolf/ui/narration.test.ts → src/games/werewolf/engine/classic/engine.ts
- `onuwNight()` --calls--> `buildOnuwNightSequence()`  [EXTRACTED]
  src/games/werewolf/ui/voice-pilot.tsx → src/games/werewolf/engine/onuw/night-sequence.ts
- `toggleAdvanced()` --calls--> `isTwistRole()`  [EXTRACTED]
  src/games/werewolf/ui/room-settings-editor.tsx → src/games/werewolf/roles.ts
- `Werewolf specification collection` --references--> `Werewolf game blueprint`  [EXTRACTED]
  AGENTS.md → src/games/werewolf/docs/README.md

## Graph Health
- Warning: 14 dangling-endpoint edges, 5 self-loop edges, and same-endpoint collapses (157 directed, 159 undirected).
- The dangling endpoints are AST imports to excluded CSS and voice-pack JSON files; 41 external-reference edges are separate.
- Missing-endpoint edges: 0.

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **PartyQuest Online Room authority and privacy flow** — agents_guest_cookie_security, agents_private_player_view, readme_postgresql_room_authority, readme_sse_invalidation, src_games_werewolf_docs_04_architecture_and_platform_integration_werewolf_online_adapter [EXTRACTED 1.00]
- **Werewolf play modes and shared display** — src_games_werewolf_docs_readme_classic_mode_blueprint, src_games_werewolf_docs_readme_onuw_mode_blueprint, src_games_werewolf_docs_readme_werewolf_blueprint [EXTRACTED 1.00]
- **Werewolf narration and audio fallback pipeline** — src_games_werewolf_docs_03_ai_voice_and_ux_specs_static_voice_pack, src_games_werewolf_docs_03_ai_voice_and_ux_specs_named_announcements, src_games_werewolf_docs_03_ai_voice_and_ux_specs_single_device_narration [EXTRACTED 1.00]

## Communities (166 total, 79 thin omitted)

### Community 0 - "One Night Gameplay"
Cohesion: 0.07
Nodes (67): vitest, metadata, OnuwPage(), ONUW_MAX_PLAYERS, ONUW_MIN_PLAYERS, ONUW_ROLES, OnuwRole, deckSize() (+59 more)

### Community 1 - "PostgreSQL Room Schema"
Cohesion: 0.06
Nodes (48): game_rooms_host_created_idx, game_rooms_status_expiry_idx, game_rooms_touch_updated_at, game_sessions_room_round_idx, guest_profiles_touch_updated_at, public.apply_game_action(), public.assert_session_players(), public.cleanup_expired_rooms() (+40 more)

### Community 2 - "Game Landing Pages"
Cohesion: 0.06
Nodes (51): dynamic, WerewolfPage(), HomePage(), ActionControl(), CatalogAction, GameCatalogCard(), GameCatalogCardProps, GameCatalogGrid() (+43 more)

### Community 3 - "Werewolf Voice Pilot"
Cohesion: 0.06
Nodes (38): dynamic, metadata, WerewolfVoicePilotPage(), ONUW_ROLE_INFO, enable(), BILINGUAL_SAMPLES, ENGINE_LABELS, MICROSOFT_VOICES (+30 more)

### Community 4 - "JavaScript Toolchain"
Cohesion: 0.05
Nodes (45): eslintConfig, dependencies, next@latest, node-edge-tts@^1.2.12, pg@^8.23.1, qrcode-generator@2.0.4, react@latest, react-dom@latest (+37 more)

### Community 5 - "Room Event API"
Cohesion: 0.14
Nodes (36): dynamic, GET(), runtime, POST(), runtime, bodySchema, PATCH(), runtime (+28 more)

### Community 6 - "Local Docker Setup"
Cohesion: 0.05
Nodes (42): context, target, postgres, DATABASE_URL, ELEVENLABS_API_KEY, ELEVENLABS_MODEL_ID, ELEVENLABS_VOICE_ID, GUEST_SESSION_SECRET (+34 more)

### Community 7 - "Werewolf Game Contract"
Cohesion: 0.09
Nodes (39): Actor, BASE_ROLES, ClassicContext, ClassicGameState, ClassicPlayer, DeadRevealMode, DeathReason, FIRST_NIGHT_ONLY (+31 more)

### Community 8 - "Voice Generation Scripts"
Cohesion: 0.07
Nodes (30): args, exists(), force, joinSegments(), pack, renderWithRetry(), root, run (+22 more)

### Community 9 - "Classic Werewolf Engine"
Cohesion: 0.20
Nodes (30): afterDeaths(), applyClassicAction(), dawnVictimNames(), eligibleVoters(), endGame(), enterPhase(), fail(), finishDayVoting() (+22 more)

### Community 10 - "Room API Handlers"
Cohesion: 0.13
Nodes (26): GET(), runtime, POST(), runtime, query(), queryOne(), findLatestSession(), isActiveMember() (+18 more)

### Community 11 - "Werewolf Roles and Narration"
Cohesion: 0.11
Nodes (22): NIGHT_ORDER, WinnerFaction, players, classicVoice, joinNames(), NAME_VARIABLES, nameLine(), NameLineKey (+14 more)

### Community 12 - "TV Room API"
Cohesion: 0.17
Nodes (20): GET(), runtime, bodySchema, POST(), runtime, sleep(), FINISHED_PHASES, GET() (+12 more)

### Community 13 - "Undercover Local Mode"
Cohesion: 0.13
Nodes (22): LocalUndercoverPage(), UndercoverPage(), isClueMinutesOption(), finishOfflineClueRound(), clearLocalGameState(), createLocalGameSession(), hashLocalGameId(), LOCAL_GAME_STORAGE_KEY (+14 more)

### Community 14 - "Werewolf TV Display"
Cohesion: 0.18
Nodes (15): metadata, WerewolfTvStagePage(), ALIGNMENT_LABELS, FACTION_LABELS, isNightPhase(), PHASE_LABELS, WerewolfSnapshot, WerewolfView (+7 more)

### Community 15 - "Advanced Werewolf Rules"
Cohesion: 0.19
Nodes (20): counts, CLASSIC_MAX_PLAYERS, CLASSIC_MIN_PLAYERS, CLASSIC_ROLES, TWIST_ROLES, classicSettingsSchema, countRoles(), defaultClassicSettings() (+12 more)

### Community 16 - "Voice Runtime Providers"
Cohesion: 0.17
Nodes (11): client, migrationsDir, cachedAudio(), cacheDir(), inFlight, ELEVENLABS_DEFAULTS, ElevenLabsConfig, ElevenLabsError (+3 more)

### Community 17 - "Classic Engine Tests"
Cohesion: 0.15
Nodes (18): ClassicAction, ClassicRuleError, createClassicGame(), shuffle(), game(), act(), deadlineOf(), expire() (+10 more)

### Community 18 - "Room Persistence Layer"
Cohesion: 0.15
Nodes (14): pg, createRoomSchema, POST(), runtime, getDatabaseUrl(), getPool(), globalForDb, isDatabaseError() (+6 more)

### Community 19 - "Voice API"
Cohesion: 0.19
Nodes (16): dynamic, GET(), runtime, configuredNamedLines(), configuredProvider(), elevenLabsPackReady(), STATIC_PACK_BASE, voiceConfig() (+8 more)

### Community 20 - "Room Creation UI"
Cohesion: 0.20
Nodes (10): DEFAULT_CLUE_MINUTES, Role, LOCAL_GAME_PATH, LocalGameSession, UNDERCOVER_ONLINE_SETUP_PATH, UNDERCOVER_SETUP_PATH, UNDERCOVER_ACCENT, CATEGORY_LABELS (+2 more)

### Community 21 - "Room Settings UI"
Cohesion: 0.16
Nodes (15): RoomSettingsEditorProps, Category, CLUE_MINUTES_OPTIONS, CATEGORIES, CategorySelect(), choose(), onKeyDown(), openMenu() (+7 more)

### Community 22 - "TypeScript Compiler Settings"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 23 - "Online Room Lobby"
Cohesion: 0.20
Nodes (12): nextConfig, next, react, Member, RoomData, RoomPreview, CatalogLink(), ApiPayload (+4 more)

### Community 24 - "TV Pairing API"
Cohesion: 0.19
Nodes (14): zod, bodySchema, runtime, createPairing(), hashTvToken(), isTvTokenShape(), newPairingCode(), newTvToken() (+6 more)

### Community 25 - "Undercover Online Types"
Cohesion: 0.14
Nodes (12): GameAction, PublicState, SecretState, ctx(), members, now, revealAll(), settings (+4 more)

### Community 26 - "Undercover Word Pairs"
Cohesion: 0.18
Nodes (13): GameSettings, undercoverGame, BENDA_PAIRS, HEWAN_PAIRS, MAKANAN_PAIRS, PEKERJAAN_PAIRS, TEMPAT_PAIRS, UMUM_PAIRS (+5 more)

### Community 27 - "Undercover Rules Engine"
Cohesion: 0.20
Nodes (16): applyAction(), confirmOfflineElimination(), countAlive(), createInitialState(), deadlineAfter(), endIfWon(), getPlayerView(), getResult() (+8 more)

### Community 28 - "Night Actions UI"
Cohesion: 0.20
Nodes (16): roleName(), nameOf(), NightActionPanel(), Perform, Player, TargetList(), DayAnnouncement(), DeadView() (+8 more)

### Community 29 - "Undercover Server Contract"
Cohesion: 0.15
Nodes (15): CLUE_PASSES_FIRST_ROUND, CLUE_PASSES_LATER_ROUNDS, CLUE_TURN_DURATION_MS, formatClueMinutes(), GAME_PHASES, GamePhase, Player, PlayerView (+7 more)

### Community 30 - "Narration Tests"
Cohesion: 0.20
Nodes (14): ClassicPhase, NightRole, NarrationKey, narrationKey(), narrationLines(), PublicView, sameKey(), act() (+6 more)

### Community 31 - "Night Phase Timing"
Cohesion: 0.22
Nodes (15): CLIP_SECONDS, daySpeech(), hunterSpeech(), lineSeconds(), MIN_ACTION_SECONDS, nightIntroSpeech(), OVERTIME_SECONDS, speechSeconds() (+7 more)

### Community 32 - "Werewolf Online State"
Cohesion: 0.19
Nodes (14): ClassicPublicState, DEFAULT_ROOM_SETTINGS, restoreClassic(), act(), expire(), finishNight(), NOW, readyAll() (+6 more)

### Community 33 - "Werewolf Role Setup"
Cohesion: 0.17
Nodes (12): Alignment, ClassicRole, ClassicRoleInfo, ABILITY, CardData, CARDS, SIDES, Tone (+4 more)

### Community 34 - "Classic Engine Tests"
Cohesion: 0.23
Nodes (13): activeNightRole(), advanceClassic(), act(), BASIC, deadlineOf(), expire(), finishNight(), NOW (+5 more)

### Community 35 - "Guest Session Authentication"
Cohesion: 0.34
Nodes (10): POST(), runtime, createGuestToken(), getGuestSessionSecret(), GUEST_COOKIE_NAME, GUEST_SESSION_MAX_AGE_SECONDS, sign(), now (+2 more)

### Community 36 - "Fake Tap Mini Game"
Cohesion: 0.24
Nodes (9): FakeTap(), reshuffle(), tap(), FAKE_TAP_MAX_TILES, FAKE_TAP_MIN_TILES, makeTapGrid(), TapGrid, TAP_COOLDOWN_MS (+1 more)

### Community 37 - "Room Lobby Experience"
Cohesion: 0.19
Nodes (7): RoomLobby(), confirmLeave(), joinRoom(), roomAction(), QrCode(), qrModules(), ConnectionNote()

### Community 38 - "Deployment Workflow"
Cohesion: 0.18
Nodes (12): steps, VPS_KNOWN_HOSTS, VPS_SSH_KEY, env, if, name, run, uses (+4 more)

### Community 39 - "Clue Window Rules"
Cohesion: 0.26
Nodes (11): cluePassesForRound(), GameState, endClueWindow(), cluesAndVoting(), revealAll(), run(), sequence(), settings (+3 more)

### Community 40 - "Classic Online Rules"
Cohesion: 0.21
Nodes (10): ClassicSecretState, ClassicSettings, twistRolesIn(), twistRolesMessage(), COMMUTATIVE, playerId, StoredSecret, werewolfIntentSchema (+2 more)

### Community 41 - "Production Compose Settings"
Cohesion: 0.18
Nodes (11): DATABASE_POOL_MAX, DATABASE_URL, ELEVENLABS_API_KEY, ELEVENLABS_MODEL_ID, ELEVENLABS_VOICE_ID, GUEST_SESSION_SECRET, TTS_PROVIDER, TTS_VOICE (+3 more)

### Community 42 - "TTS API Route"
Cohesion: 0.25
Nodes (5): bodySchema, POST(), runtime, ttsLimiter, RateLimiter

### Community 43 - "Production Database Stack"
Cohesion: 0.20
Nodes (10): context, target, postgres, build, command, depends_on, image, restart (+2 more)

### Community 44 - "Online Intent Types"
Cohesion: 0.22
Nodes (8): ActionContext, NewRound, OnlineGameError, RoundMember, StoredSession, Viewer, requireSeat(), invalidSettings()

### Community 46 - "TV Pairing Screen"
Cohesion: 0.39
Nodes (5): metadata, WerewolfTvPairPage(), SiteFooter(), SiteHeader(), WerewolfTvPair()

### Community 47 - "Narration Templates"
Cohesion: 0.31
Nodes (8): compile(), escapeRegex(), isAllowedNarration(), Pattern, PATTERNS, PlayerNameCheck, valueAllowed(), NAME_LINES

### Community 48 - "Production Container Build"
Cohesion: 0.25
Nodes (8): command, depends_on, image, restart, migrate, condition, cleanup, depends_on

### Community 49 - "PostgreSQL Environment"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, environment, image, restart, volumes, postgres

### Community 50 - "Deployment Pipeline"
Cohesion: 0.25
Nodes (7): concurrency, cancel-in-progress, group, jobs, name, permissions, contents

### Community 51 - "Deployment Secrets"
Cohesion: 0.25
Nodes (8): DATABASE_URL, GUEST_SESSION_SECRET, NEXT_TELEMETRY_DISABLED, verify, env, runs-on, services, timeout-minutes

### Community 52 - "PostgreSQL Container Settings"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 53 - "Minion Narration"
Cohesion: 0.25
Nodes (8): Minion role, Minion closes eyes, Werewolf role, Werewolves signal with thumbs up, Minion role, Minion opens eyes, Werewolf role, Werewolves identify themselves to the Minion

### Community 54 - "Voice Pilot API"
Cohesion: 0.36
Nodes (7): bodySchema, pilotLimiter, POST(), runtime, isPackText(), isVoicePreset(), elevenLabsConfig()

### Community 57 - "Hostinger Deployment Guide"
Cohesion: 0.33
Nodes (6): Guest and expired-room cleanup, Hostinger production Compose stack, Hostinger Docker deployment, PostgreSQL Online Room authority, Signed pq_guest session, LISTEN/NOTIFY to SSE invalidation

### Community 58 - "Production Compose Services"
Cohesion: 0.33
Nodes (5): name, services, volumes, postgres_data, tts_cache

### Community 59 - "Database Health Checks"
Cohesion: 0.53
Nodes (6): interval, retries, test, timeout, healthcheck, healthcheck

### Community 60 - "Web Container Runtime"
Cohesion: 0.33
Nodes (6): web, image, init, ports, restart, volumes

### Community 61 - "Deployment Endpoint Settings"
Cohesion: 0.33
Nodes (6): env, APP_DIR, DEPLOY_URL, VPS_HOST, VPS_PORT, VPS_USER

### Community 62 - "CI Workflow Conditions"
Cohesion: 0.33
Nodes (6): environment, if, needs, runs-on, timeout-minutes, deploy

### Community 63 - "Voting Interface"
Cohesion: 0.47
Nodes (4): Seat, seatPositions(), Vote, VoteArrows()

### Community 64 - "Edge Neural Voice"
Cohesion: 0.40
Nodes (5): defaultVoice(), EDGE_VOICES, edgeSpeech(), EdgeVoice, SpeechOptions

### Community 65 - "Voice System Design"
Cohesion: 0.40
Nodes (4): ElevenLabs Werewolf voice pack, ElevenLabs Werewolf moderator, Werewolf AI voice moderator, Voice coverage test gate

### Community 66 - "Database Runtime Environment"
Cohesion: 0.40
Nodes (5): environment, PGDATABASE, PGHOST, PGPASSWORD, PGUSER

### Community 67 - "Robber Narration"
Cohesion: 0.40
Nodes (5): Close eyes, Robber role, Inspect the new card, Exchange cards with another player, Robber role

### Community 68 - "Seer Narration"
Cohesion: 0.40
Nodes (5): Close eyes, Seer role, Inspect two face-down center cards, Inspect another player?s card, Seer role

### Community 69 - "Werewolf Play Route"
Cohesion: 0.60
Nodes (4): dynamic, Missing(), OnlinePlayPage(), getGameModule()

### Community 71 - "Werewolf Specifications"
Cohesion: 0.50
Nodes (4): Werewolf specification collection, ONUW automatic verdict, Werewolf game blueprint, Werewolf game blueprint

### Community 72 - "Server Deadline Coordination"
Cohesion: 0.50
Nodes (3): Narration-adjusted phase deadlines, Version-checked server deadline advance, SSE invalidation and authorized view refetch

### Community 73 - "Workflow Triggers"
Cohesion: 0.50
Nodes (4): on, push, workflow_dispatch, branches

### Community 74 - "Drunk Role Narration"
Cohesion: 0.50
Nodes (4): Drunk role, Blind exchange with a center card, Face-down center card, Drunk role

### Community 75 - "Insomniac Narration"
Cohesion: 0.50
Nodes (4): Close eyes, Insomniac role, Insomniac role, Inspect own card

### Community 76 - "Mason Narration"
Cohesion: 0.50
Nodes (4): Close eyes, Mason role, Identify fellow Masons, Mason role

### Community 79 - "Classic Werewolf Rules"
Cohesion: 0.50
Nodes (4): Hybrid Classic multi-night mode, Classic Werewolf state machine, Werewolf night priority order, Classic multi-night blueprint

### Community 80 - "One Night Rules"
Cohesion: 0.50
Nodes (4): ONUW physical-card mode, ONUW N+3 deck validation, ONUW night wake-up sequence, ONUW local blueprint

### Community 81 - "Online Game Architecture"
Cohesion: 0.50
Nodes (3): Public and secret state model, Werewolf OnlineGameServer adapter, Phase 2 platform extensions

### Community 83 - "Voice Provider Fallback"
Cohesion: 0.67
Nodes (3): Microsoft Edge Neural fallback, Named on-demand announcements, Static voice pack

### Community 84 - "Hunter Revenge Narration"
Cohesion: 0.67
Nodes (3): Hunter role, Hunter is dying, Choose a revenge target

### Community 85 - "Night Phase Narration"
Cohesion: 0.67
Nodes (3): Night phase begins, Players check their individual screens, Villagers remain silent

### Community 86 - "One Night Morning Narration"
Cohesion: 0.67
Nodes (3): Players shuffle the cards in front of them, Morning phase begins, Stop shuffling cards

### Community 87 - "One Night Voting Countdown"
Cohesion: 0.67
Nodes (3): Voting countdown, Vote target selection, Voting timeout

### Community 88 - "Silence Spell Rules"
Cohesion: 0.67
Nodes (3): Cannot speak during the day, Silence spell, A player is silenced

### Community 89 - "Voting Tie Narration"
Cohesion: 0.67
Nodes (3): Revote, Three Minute Deliberation, Tied Vote Candidates

### Community 90 - "Lone Wolf Victory"
Cohesion: 0.67
Nodes (3): Lone Wolf, Lone Wolf Victory, Survive Alone

### Community 91 - "Lovers Victory"
Cohesion: 0.67
Nodes (3): Lovers, Lovers Victory, Survive Together

### Community 92 - "Undercover Victory Rules"
Cohesion: 0.67
Nodes (3): Mr. White word-guess victory, One-revote tie resolution, Jester Mr. White last-guess line

### Community 94 - "Role Card Interface"
Cohesion: 1.00
Nodes (3): RoleCard(), collapse(), toggle()

## Knowledge Gaps
- **156 isolated node(s):** `PartyQuest platform`, `OnlineGameServer contract`, `Authorized private player view`, `Werewolf voice moderator`, `Shared TV screen` (+151 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 575 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **79 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Online Room Lobby` to `One Night Gameplay`, `Game Landing Pages`, `Guest Session Authentication`, `JavaScript Toolchain`, `Werewolf Voice Pilot`, `TTS API Route`, `TV Room API`, `Werewolf TV Display`, `TV Pairing Screen`, `Application Global Styles`, `Room Creation UI`, `TV Pairing API`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **What connects `PartyQuest platform`, `OnlineGameServer contract`, `Authorized private player view` to the rest of the system?**
  _156 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `One Night Gameplay` be split into smaller, more focused modules?**
  _Cohesion score 0.0653417645287564 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `One Night Gameplay` to `Werewolf Voice Pilot`, `JavaScript Toolchain`, `Voice Generation Scripts`, `Werewolf Roles and Narration`, `Advanced Werewolf Rules`, `Voice Runtime Providers`, `Classic Engine Tests`, `Voice API`, `TV Pairing API`, `Undercover Online Types`, `Undercover Word Pairs`, `Narration Tests`, `Night Phase Timing`, `Werewolf Online State`, `Classic Engine Tests`, `Guest Session Authentication`, `Fake Tap Mini Game`, `Room Lobby Experience`, `Clue Window Rules`, `TTS API Route`, `Voting Interface`, `Hunter Elimination UI`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `PostgreSQL Room Schema` be split into smaller, more focused modules?**
  _Cohesion score 0.06180733162830349 - nodes in this community are weakly interconnected._
- **Why does `zod` connect `TV Pairing API` to `JavaScript Toolchain`, `Room Event API`, `Classic Online Rules`, `TTS API Route`, `TV Room API`, `Undercover Local Mode`, `Advanced Werewolf Rules`, `Room Persistence Layer`, `Voice Pilot API`, `Undercover Online Types`, `Undercover Rules Engine`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `Game Landing Pages` be split into smaller, more focused modules?**
  _Cohesion score 0.058384547848990345 - nodes in this community are weakly interconnected._