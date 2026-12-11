# Graph Report - PartyQuest-project  (2026-12-11)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 2140 nodes · 5620 edges · 146 communities (101 shown, 45 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 48 edges (avg confidence: 0.85)
- Token cost: 91,857 input · 2,076 output

## Graph Freshness
- Built from commit: `10ff1aec`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ONUW Local Setup
- Initial Room Schema
- Dev Adapter Bench
- Werewolf Roles Contract
- Werewolf Dev Sandbox
- Narration Phase Timing
- Docker Compose Config
- Room Settings APIs
- Room Membership APIs
- Dev Tools Access
- Voice Pack Generator
- Classic Werewolf Engine
- Undercover Contract Types
- App Layouts and Theme
- Classic Engine Tests
- TV Link Pairing API
- Game Setup UI Kit
- Session View and TTS APIs
- Werewolf Phone Game UI
- Nine Lives Phone Parts
- Werewolf TV Stage
- Nine Lives Online Adapter
- TTS Audio Cache
- Nine Lives Contract
- Nine Lives Phone Clock
- SFX Pack Generator
- Werewolf Voice Templates
- Shared TV Waiting Lobby
- Nine Lives TV and SFX
- Werewolf Night Resolution
- Undercover Local Session
- Nine Lives Engine Core
- Nine Lives Card Interaction
- Browser Narrator Audio
- Game Catalog Home
- TV Pairing Screen
- Nine Lives Rules and Theme
- Undercover Online Adapter
- Site Chrome and Pages
- Nine Lives Card Effects
- Undercover Game Engine
- Package Dev Dependencies
- Werewolf Voice Pilot
- Game Module Registry
- Undercover Word Pairs
- Voice Presets Config
- Database Pool and Events
- Nine Lives Game Tests
- TypeScript Config
- Room Repository Queries
- Room Lobby Components
- Nine Lives Engine Tests
- Nine Lives Dev Bots
- Nine Lives Final Leaderboard
- Role Flip Cards
- Werewolf TV Model
- Werewolf Module and Routes
- Guest Session Tokens
- SFX Audio Engine
- Werewolf Online Adapter Tests
- Fake Tap Decoy
- Hunter Shot and Votes
- Production Compose Services
- Deploy Workflow Steps
- Voice Provider Config
- Room Lobby Actions
- Nine Lives Deck
- TV QR Scanner
- Runtime Dependencies
- NPM Scripts
- Undercover Local Play
- Werewolf Night Actions
- Allowed Narration Lines
- Production Environment Variables
- Undercover Engine Tests
- Werewolf Dev Bots
- Nine Lives Score Log
- Migrate and Cleanup Services
- Postgres Service Config
- Deploy Workflow Config
- CI Verify Job
- CI Postgres Service
- Game Definition Interface
- Platform Architecture Concepts
- Production Compose Stack
- Container Healthcheck
- Web Service Config
- ESLint Config
- Deploy Environment
- Deploy Job
- Werewolf Voice Moderator
- Postgres Client Env
- Vote Arrows Diagram
- Werewolf Spec Docs
- Server Deadline Sync
- Workflow Triggers
- Category Select Dropdown
- Classic Werewolf Blueprint
- ONUW Local Blueprint
- Werewolf Server Adapter State
- My Card Panel UI
- Game Module Contracts
- Werewolf Voice Pack
- Undercover Voting and Guess
- Play Modes and Engine
- Guest Auth and Privacy
- TV Screen and Narrator
- Advanced Werewolf Roles
- Undercover Clue Rules
- Deployment Workflow and Secrets
- PostCSS Config
- Game Catalog Cards
- Jester Timer Lines
- Anti-Tell Mobile UI
- Werewolf TV Pairing
- Werewolf Wins and Voting
- Code-Searcher Agent
- Implementer Agent
- Reviewer Agent
- Test-Runner Agent
- Graphify Navigation
- PartyQuest Platform
- Production Cleanup Service
- Nginx SSE Proxy
- GameDefinition Contract
- Supabase Anonymous Auth
- Undercover MVP Spec
- Presence-Gated Rematch
- Jester Narrator Profile
- Jester Continue Line
- Werewolf Hybrid Vision
- AFK Reassignment Penalty
- Dawn Multi-Kill Announcement
- Dawn No-Kill Announcement
- Dawn Single-Kill Announcement
- Day Discussion Announcement
- Phase 8 Narration Wiring
- Phase 1 Engine Implementation
- Shared Game UI Kit
- Undercover Noir Theme
- Werewolf Dark Outline Theme

## God Nodes (most connected - your core abstractions)
1. `react` - 58 edges
2. `vitest` - 57 edges
3. `next` - 49 edges
4. `apiError()` - 48 edges
5. `OnuwLocalGame()` - 46 edges
6. `apiSuccess()` - 41 edges
7. `NineLivesOnlineGame()` - 40 edges
8. `requireGuest()` - 37 edges
9. `normalizeRoomCode()` - 34 edges
10. `WerewolfOnlineGame()` - 32 edges

## Surprising Connections (you probably didn't know these)
- `onuwNight()` --calls--> `buildOnuwNightSequence()`  [EXTRACTED]
  src/games/werewolf/ui/voice-pilot.tsx → src/games/werewolf/engine/onuw/night-sequence.ts
- `toggleAdvanced()` --calls--> `isTwistRole()`  [EXTRACTED]
  src/games/werewolf/ui/room-settings-editor.tsx → src/games/werewolf/roles.ts
- `expire()` --calls--> `advanceClassic()`  [EXTRACTED]
  src/games/werewolf/ui/narration.test.ts → src/games/werewolf/engine/classic/engine.ts
- `colorOf()` --calls--> `playerColorHex()`  [EXTRACTED]
  src/games/nine-lives/ui/fx.tsx → src/games/nine-lives/theme.ts
- `joinRoom()` --calls--> `ensureBrowserGuest()`  [EXTRACTED]
  src/components/lobby/room-lobby.tsx → src/lib/auth/browser-guest.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **PartyQuest Online Room authority and privacy flow** — agents_guest_cookie_security, agents_private_player_view, readme_postgresql_room_authority, readme_sse_invalidation, src_games_werewolf_docs_04_architecture_and_platform_integration_werewolf_online_adapter [EXTRACTED 1.00]
- **Werewolf play modes and shared display** — src_games_werewolf_docs_readme_classic_mode_blueprint, src_games_werewolf_docs_readme_onuw_mode_blueprint, src_games_werewolf_docs_readme_werewolf_blueprint [EXTRACTED 1.00]
- **Werewolf narration and audio fallback pipeline** — src_games_werewolf_docs_03_ai_voice_and_ux_specs_static_voice_pack, src_games_werewolf_docs_03_ai_voice_and_ux_specs_named_announcements, src_games_werewolf_docs_03_ai_voice_and_ux_specs_single_device_narration [EXTRACTED 1.00]

## Communities (146 total, 45 thin omitted)

### Community 0 - "ONUW Local Setup"
Cohesion: 0.06
Nodes (74): vitest, metadata, OnuwPage(), StepperGrid(), StepperTile(), ThemedSlider(), ValidationBanner(), ONUW_MAX_PLAYERS (+66 more)

### Community 1 - "Initial Room Schema"
Cohesion: 0.06
Nodes (48): game_rooms_host_created_idx, game_rooms_status_expiry_idx, game_rooms_touch_updated_at, game_sessions_room_round_idx, guest_profiles_touch_updated_at, public.apply_game_action(), public.assert_session_players(), public.cleanup_expired_rooms() (+40 more)

### Community 2 - "Dev Adapter Bench"
Cohesion: 0.08
Nodes (47): AdapterBench(), AdapterBenchProps, AUTO_MS, AutoPlay, act(), AdapterSandbox, advanceTime(), asError() (+39 more)

### Community 3 - "Werewolf Roles Contract"
Cohesion: 0.08
Nodes (50): TileTone, counts, Actor, Alignment, BASE_ROLES, CLASSIC_MAX_PLAYERS, CLASSIC_MIN_PLAYERS, CLASSIC_ROLES (+42 more)

### Community 4 - "Werewolf Dev Sandbox"
Cohesion: 0.11
Nodes (40): ClassicAction, ClassicGameState, ClassicRole, AUTO_MS, AutoPlay, DevSandbox(), applyPlot(), back() (+32 more)

### Community 5 - "Narration Phase Timing"
Cohesion: 0.10
Nodes (38): ClassicPhase, NightRole, CLIP_SECONDS, daySpeech(), hunterSpeech(), lineSeconds(), longestHeartbreak(), longestHunterFire() (+30 more)

### Community 6 - "Docker Compose Config"
Cohesion: 0.05
Nodes (42): context, target, postgres, DATABASE_URL, ELEVENLABS_API_KEY, ELEVENLABS_MODEL_ID, ELEVENLABS_VOICE_ID, GUEST_SESSION_SECRET (+34 more)

### Community 7 - "Room Settings APIs"
Cohesion: 0.10
Nodes (33): colorSchema, POST(), runtime, bodySchema, PATCH(), runtime, userIdSchema, bodySchema (+25 more)

### Community 8 - "Room Membership APIs"
Cohesion: 0.10
Nodes (34): dynamic, GET(), runtime, POST(), runtime, POST(), readySchema, runtime (+26 more)

### Community 9 - "Dev Tools Access"
Cohesion: 0.11
Nodes (26): attempts, unlockDev(), DevGamePage(), metadata, DevIndexPage(), metadata, DevUnlockPage(), metadata (+18 more)

### Community 10 - "Voice Pack Generator"
Cohesion: 0.07
Nodes (31): args, exists(), force, joinSegments(), pack, renderWithRetry(), root, run (+23 more)

### Community 11 - "Classic Werewolf Engine"
Cohesion: 0.17
Nodes (35): afterDeaths(), applyClassicAction(), dawnVictimNames(), eligibleVoters(), endGame(), enterPhase(), fail(), finishDayVoting() (+27 more)

### Community 12 - "Undercover Contract Types"
Cohesion: 0.11
Nodes (26): Category, CLUE_PASSES_FIRST_ROUND, CLUE_PASSES_LATER_ROUNDS, CLUE_TURN_DURATION_MS, DEFAULT_CLUE_MINUTES, formatClueMinutes(), GAME_PHASES, GamePhase (+18 more)

### Community 13 - "App Layouts and Theme"
Cohesion: 0.10
Nodes (20): metadata, metadata, metadata, metadata, apply(), listeners, OPTIONS, readPreference() (+12 more)

### Community 14 - "Classic Engine Tests"
Cohesion: 0.11
Nodes (29): activeNightRole(), advanceClassic(), createClassicGame(), shuffle(), act(), BASIC, deadlineOf(), expire() (+21 more)

### Community 15 - "TV Link Pairing API"
Cohesion: 0.12
Nodes (25): RFC-8628, bodySchema, POST(), runtime, bodySchema, POST(), runtime, bodySchema (+17 more)

### Community 16 - "Game Setup UI Kit"
Cohesion: 0.18
Nodes (24): metadata, NineLivesPage(), dynamic, WerewolfPage(), TvDeviceSection(), TvIcon(), AccentPill(), buttonClass() (+16 more)

### Community 17 - "Session View and TTS APIs"
Cohesion: 0.15
Nodes (26): bodySchema, POST(), runtime, ttsLimiter, GET(), runtime, bodySchema, POST() (+18 more)

### Community 18 - "Werewolf Phone Game UI"
Cohesion: 0.13
Nodes (27): ConnectionNote(), ALIGNMENT_LABELS, FACTION_LABELS, isNightPhase(), PHASE_LABELS, roleName(), WerewolfSnapshot, DayAnnouncement() (+19 more)

### Community 19 - "Nine Lives Phone Parts"
Cohesion: 0.18
Nodes (27): playerColorHex(), TweenNumber(), BoltIcon(), BurstIcon(), CardsIcon(), CrownIcon(), FlowSlot(), GearIcon() (+19 more)

### Community 20 - "Werewolf TV Stage"
Cohesion: 0.13
Nodes (22): metadata, WerewolfTvStagePage(), SoundToggle(), MegaphoneIcon(), MoonIcon(), SunIcon(), svg, TrophyIcon() (+14 more)

### Community 21 - "Nine Lives Online Adapter"
Cohesion: 0.09
Nodes (21): Card, standings(), NINE_LIVES_COLOR_KEYS, nineLivesActionSchema, NineLivesIntent, NineLivesPlayerView, nineLivesSettingsSchema, OFFLINE_TURN_MS (+13 more)

### Community 22 - "TTS Audio Cache"
Cohesion: 0.12
Nodes (21): bodySchema, pilotLimiter, POST(), runtime, isPackText(), isVoicePreset(), cachedAudio(), cacheDir() (+13 more)

### Community 23 - "Nine Lives Contract"
Cohesion: 0.12
Nodes (25): BUST_ANIMATION_MS, BustResult, CARD_EFFECTS, DEFAULT_PLAYER_SECONDS, Direction, HAND_SIZE, MAX_PLAYER_SECONDS, MAX_PLAYERS (+17 more)

### Community 24 - "Nine Lives Phone Clock"
Cohesion: 0.16
Nodes (22): BUST_LIMIT, NineLivesPublicState, PublicPlayer, CLOCK_WARNING_MS, clockLeftMs(), formatClock(), secondsUntil(), ApiPayload (+14 more)

### Community 25 - "SFX Pack Generator"
Cohesion: 0.09
Nodes (16): apiKey, args, baseUrl, force, items, only, outDir, pack (+8 more)

### Community 26 - "Werewolf Voice Templates"
Cohesion: 0.11
Nodes (23): ONUW_NIGHT_ORDER, werewolfSpeech(), indonesianVoices(), elevenLabsText(), HUNTER_FIRE_KEYS, joinNames(), LOVERS_HEARTBREAK_KEYS, NAME_LINES (+15 more)

### Community 27 - "Shared TV Waiting Lobby"
Cohesion: 0.14
Nodes (18): react-dom, CheckIcon(), CrownIcon(), HourglassIcon(), lobbySeatCount(), lobbyStatus(), OfflineIcon(), PeopleIcon() (+10 more)

### Community 28 - "Nine Lives TV and SFX"
Cohesion: 0.14
Nodes (20): metadata, NineLivesTvStagePage(), useServerNow(), SoundIcon(), Entry, sfx(), SFX_KEYS, SfxKey (+12 more)

### Community 29 - "Werewolf Night Resolution"
Cohesion: 0.15
Nodes (23): ClassicPlayer, DeathReason, LogEntry, PACK_ROLES, VoteRecord, alignmentOf(), appearsAsWerewolf(), consensus() (+15 more)

### Community 30 - "Undercover Local Session"
Cohesion: 0.14
Nodes (18): zod, GameState, isClueMinutesOption(), createLocalGameSession(), hashLocalGameId(), LOCAL_GAME_PATH, LOCAL_GAME_STORAGE_KEY, LocalGameSession (+10 more)

### Community 31 - "Nine Lives Engine Core"
Cohesion: 0.14
Nodes (24): advanceNineLives(), applyNineLivesAction(), autoPlayCurrentTurn(), closeRound(), currentPlayerId(), draw(), emptyStats(), endGame() (+16 more)

### Community 32 - "Nine Lives Card Interaction"
Cohesion: 0.11
Nodes (17): controllerNote(), NineLivesOnlineGame(), dragHandlers(), overZone(), perform(), tapCard(), previewOf(), bigNumberOf() (+9 more)

### Community 33 - "Browser Narrator Audio"
Cohesion: 0.14
Nodes (8): ClipResolver, darkRoomImpulse(), isSpeechSupported(), loadVoices(), Narrator, NarratorOptions, splitSentences(), applyVoiceChoice()

### Community 34 - "Game Catalog Home"
Cohesion: 0.14
Nodes (16): HomePage(), ActionControl(), CatalogAction, GameCatalogCard(), GameCatalogCardProps, GameCatalogGrid(), UsersIcon(), COMING_SOON (+8 more)

### Community 35 - "TV Pairing Screen"
Cohesion: 0.17
Nodes (15): metadata, NineLivesTvPairPage(), cleanPairingCode(), cleanRoomCode(), formatLinkCode(), PAIR_CODE_LENGTH, CodeWait(), ManualPairForm() (+7 more)

### Community 36 - "Nine Lives Rules and Theme"
Cohesion: 0.14
Nodes (18): DECK_SIZE, EXPECTED_COMPOSITION, QUICK_RULES, RULE_SECTIONS, RuleSection, NINE_LIVES_THEME, PLAYER_COLORS, PlayerColorKey (+10 more)

### Community 37 - "Undercover Online Adapter"
Cohesion: 0.12
Nodes (16): OnlineGameError, GameAction, PublicState, SecretState, advanceClueDeadline(), requireSeat(), restoreState(), ctx() (+8 more)

### Community 38 - "Site Chrome and Pages"
Cohesion: 0.18
Nodes (13): nextConfig, next, UndercoverPage(), metadata, TvLinkPage(), SiteFooter(), SiteHeader(), TvLinkClaim() (+5 more)

### Community 39 - "Nine Lives Card Effects"
Cohesion: 0.19
Nodes (17): cardBackground(), CardFace(), effectBadge(), Face, ReverseIcon(), SkipIcon(), cardBg(), center() (+9 more)

### Community 40 - "Undercover Game Engine"
Cohesion: 0.18
Nodes (18): cluePassesForRound(), applyAction(), confirmOfflineElimination(), countAlive(), createInitialState(), deadlineAfter(), endClueWindow(), endIfWon() (+10 more)

### Community 41 - "Package Dev Dependencies"
Cohesion: 0.14
Nodes (19): devDependencies, tailwindcss@latest, @tailwindcss/postcss@latest, @types/node@latest, @types/pg@^8.23.1, @types/react@latest, @types/react-dom@latest, typescript@latest (+11 more)

### Community 42 - "Werewolf Voice Pilot"
Cohesion: 0.16
Nodes (16): dynamic, metadata, WerewolfVoicePilotPage(), useNarration(), enable(), VoicePilot(), activate(), adapt() (+8 more)

### Community 43 - "Game Module Registry"
Cohesion: 0.16
Nodes (11): nineLivesModule, NINE_LIVES_SETUP_PATH, NINE_LIVES_TV_PATH, Fan(), NineLivesCatalogCard(), formatPlayerSeconds(), NineLivesRoomSettingsEditor(), GameModule (+3 more)

### Community 44 - "Undercover Word Pairs"
Cohesion: 0.17
Nodes (15): undercoverGame, PairBadge(), BENDA_PAIRS, HEWAN_PAIRS, MAKANAN_PAIRS, PEKERJAAN_PAIRS, TEMPAT_PAIRS, UMUM_PAIRS (+7 more)

### Community 45 - "Voice Presets Config"
Cohesion: 0.14
Nodes (17): ONUW_ROLE_INFO, BILINGUAL_SAMPLES, ENGINE_LABELS, MICROSOFT_VOICES, NIGHT_ROLES, PRESET_IDS, Step, VoiceConfig (+9 more)

### Community 46 - "Database Pool and Events"
Cohesion: 0.18
Nodes (9): pg@^8.23.1, pg, getDatabaseUrl(), getPool(), globalForDb, globalForEvents, Listener, ROOM_CHANGED_CHANNEL (+1 more)

### Community 47 - "Nine Lives Game Tests"
Cohesion: 0.13
Nodes (13): CARD_VARIANTS, createNineLivesGame(), randomSeatOrder(), shuffle(), base(), bust(), players, base() (+5 more)

### Community 48 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 49 - "Room Repository Queries"
Cohesion: 0.21
Nodes (16): GET(), runtime, query(), findLatestSession(), listActiveMembers(), listFinishedSessions(), MemberRow, MutationResult (+8 more)

### Community 50 - "Room Lobby Components"
Cohesion: 0.19
Nodes (11): react, Member, RoomData, RoomPreview, CatalogLink(), QrCode(), qrModules(), BrandMark() (+3 more)

### Community 51 - "Nine Lives Engine Tests"
Cohesion: 0.15
Nodes (13): NineLivesRuleError, buildDeck(), describeBust(), drawCounterLabel(), fail(), cardFactory(), ids(), newGame() (+5 more)

### Community 52 - "Nine Lives Dev Bots"
Cohesion: 0.20
Nodes (14): NineLivesSecretState, cardRank(), totalAfter(), BOT_STYLES, BotStyle, botStyleOf(), chooseCard(), nineLivesBots() (+6 more)

### Community 53 - "Nine Lives Final Leaderboard"
Cohesion: 0.20
Nodes (13): BADGE_ORDER, END_REASONS, finalTitle(), rankPlayers(), over(), players, stat(), trackBadge() (+5 more)

### Community 54 - "Role Flip Cards"
Cohesion: 0.16
Nodes (11): ABILITY, CardData, CARDS, RoleCard(), RoleFlipGrid(), SIDES, Tone, TONE (+3 more)

### Community 55 - "Werewolf TV Model"
Cohesion: 0.18
Nodes (14): causeOf(), DAY_PHASES, DeathInfo, deathInfo(), DeathState, Faction, FACTION_LABEL, freshFrom() (+6 more)

### Community 56 - "Werewolf Module and Routes"
Cohesion: 0.24
Nodes (8): metadata, WerewolfTvPairPage(), WEREWOLF_ONUW_PATH, WEREWOLF_SETUP_PATH, WEREWOLF_TV_PATH, WEREWOLF_VOICE_PILOT_PATH, WerewolfCatalogCard(), WerewolfTvPair()

### Community 57 - "Guest Session Tokens"
Cohesion: 0.34
Nodes (10): POST(), runtime, createGuestToken(), getGuestSessionSecret(), GUEST_COOKIE_NAME, GUEST_SESSION_MAX_AGE_SECONDS, sign(), now (+2 more)

### Community 59 - "Werewolf Online Adapter Tests"
Cohesion: 0.23
Nodes (12): ClassicPublicState, restoreClassic(), act(), expire(), finishNight(), NOW, readyAll(), session() (+4 more)

### Community 60 - "Fake Tap Decoy"
Cohesion: 0.24
Nodes (9): FakeTap(), reshuffle(), tap(), FAKE_TAP_MAX_TILES, FAKE_TAP_MIN_TILES, makeTapGrid(), TapGrid, TAP_COOLDOWN_MS (+1 more)

### Community 61 - "Hunter Shot and Votes"
Cohesion: 0.26
Nodes (9): HunterShot(), HunterShotProps, Player, names, player(), render(), Votes, CrosshairIcon() (+1 more)

### Community 62 - "Production Compose Services"
Cohesion: 0.17
Nodes (12): context, target, postgres, DATABASE_URL, build, command, depends_on, environment (+4 more)

### Community 63 - "Deploy Workflow Steps"
Cohesion: 0.18
Nodes (12): steps, VPS_KNOWN_HOSTS, VPS_SSH_KEY, env, if, name, run, uses (+4 more)

### Community 64 - "Voice Provider Config"
Cohesion: 0.32
Nodes (9): dynamic, GET(), runtime, configuredNamedLines(), configuredProvider(), elevenLabsPackReady(), STATIC_PACK_BASE, voiceConfig() (+1 more)

### Community 65 - "Room Lobby Actions"
Cohesion: 0.20
Nodes (6): RoomLobby(), claimTvCode(), claimTvLink(), confirmLeave(), joinRoom(), roomAction()

### Community 66 - "Nine Lives Deck"
Cohesion: 0.18
Nodes (8): CardEffect, CardVariant, BLUE_GREEN, deckComposition(), EFFECT_TEXT, PURPLE_BLUE, validateDeck(), YELLOW_GREEN

### Community 67 - "TV QR Scanner"
Cohesion: 0.24
Nodes (8): linkCodeFromQr(), cameraError(), Detector, DetectorConstructor, TvQrScanner(), start(), read(), tick()

### Community 68 - "Runtime Dependencies"
Cohesion: 0.18
Nodes (11): dependencies, jsqr@^1.4.0, next@latest, node-edge-tts@^1.2.12, qrcode-generator@2.0.4, react@latest, react-dom@latest, zod@latest (+3 more)

### Community 69 - "NPM Scripts"
Cohesion: 0.18
Nodes (11): scripts, build, db:migrate, dev, lint, sfx:generate, start, test (+3 more)

### Community 70 - "Undercover Local Play"
Cohesion: 0.29
Nodes (10): LocalUndercoverPage(), finishOfflineClueRound(), clearLocalGameState(), UndercoverLocalGame(), act(), confirmElimination(), finishClueRound(), leave() (+2 more)

### Community 71 - "Werewolf Night Actions"
Cohesion: 0.29
Nodes (9): nameOf(), NightActionPanel(), pickAndConfirm(), Perform, Player, TargetList(), baseView(), player() (+1 more)

### Community 72 - "Allowed Narration Lines"
Cohesion: 0.25
Nodes (8): compile(), escapeRegex(), isAllowedNarration(), Pattern, PATTERNS, PlayerNameCheck, players, valueAllowed()

### Community 73 - "Production Environment Variables"
Cohesion: 0.20
Nodes (10): DATABASE_POOL_MAX, DEV_TOOLS_PASSWORD, ELEVENLABS_API_KEY, ELEVENLABS_MODEL_ID, ELEVENLABS_VOICE_ID, GUEST_SESSION_SECRET, TTS_PROVIDER, TTS_VOICE (+2 more)

### Community 74 - "Undercover Engine Tests"
Cohesion: 0.29
Nodes (9): CLUE_MINUTES_OPTIONS, GameSettings, cluesAndVoting(), revealAll(), run(), sequence(), settings, start() (+1 more)

### Community 75 - "Werewolf Dev Bots"
Cohesion: 0.24
Nodes (6): botMoves(), shared(), live(), mulberry32(), nightMove(), turnRoles()

### Community 76 - "Nine Lives Score Log"
Cohesion: 0.33
Nodes (5): describeNineLives(), nameOf(), scores(), base(), players

### Community 77 - "Migrate and Cleanup Services"
Cohesion: 0.25
Nodes (8): command, depends_on, image, restart, migrate, condition, cleanup, depends_on

### Community 78 - "Postgres Service Config"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, environment, image, restart, volumes, postgres

### Community 79 - "Deploy Workflow Config"
Cohesion: 0.25
Nodes (7): concurrency, cancel-in-progress, group, jobs, name, permissions, contents

### Community 80 - "CI Verify Job"
Cohesion: 0.25
Nodes (8): DATABASE_URL, GUEST_SESSION_SECRET, NEXT_TELEMETRY_DISABLED, verify, env, runs-on, services, timeout-minutes

### Community 81 - "CI Postgres Service"
Cohesion: 0.25
Nodes (8): POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER, env, image, options, ports, postgres

### Community 83 - "Platform Architecture Concepts"
Cohesion: 0.33
Nodes (6): Guest and expired-room cleanup, Hostinger production Compose stack, Hostinger Docker deployment, PostgreSQL Online Room authority, Signed pq_guest session, LISTEN/NOTIFY to SSE invalidation

### Community 84 - "Production Compose Stack"
Cohesion: 0.33
Nodes (5): name, services, volumes, postgres_data, tts_cache

### Community 85 - "Container Healthcheck"
Cohesion: 0.53
Nodes (6): interval, retries, test, timeout, healthcheck, healthcheck

### Community 86 - "Web Service Config"
Cohesion: 0.33
Nodes (6): web, image, init, ports, restart, volumes

### Community 87 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@latest, eslint-config-next@latest, eslint, eslint-config-next

### Community 88 - "Deploy Environment"
Cohesion: 0.33
Nodes (6): env, APP_DIR, DEPLOY_URL, VPS_HOST, VPS_PORT, VPS_USER

### Community 89 - "Deploy Job"
Cohesion: 0.33
Nodes (6): environment, if, needs, runs-on, timeout-minutes, deploy

### Community 90 - "Werewolf Voice Moderator"
Cohesion: 0.40
Nodes (4): ElevenLabs Werewolf voice pack, ElevenLabs Werewolf moderator, Werewolf AI voice moderator, Voice coverage test gate

### Community 91 - "Postgres Client Env"
Cohesion: 0.40
Nodes (5): environment, PGDATABASE, PGHOST, PGPASSWORD, PGUSER

### Community 92 - "Vote Arrows Diagram"
Cohesion: 0.50
Nodes (3): Seat, seatPositions(), Vote

### Community 93 - "Werewolf Spec Docs"
Cohesion: 0.50
Nodes (4): Werewolf specification collection, ONUW automatic verdict, Werewolf game blueprint, Werewolf game blueprint

### Community 94 - "Server Deadline Sync"
Cohesion: 0.50
Nodes (3): Narration-adjusted phase deadlines, Version-checked server deadline advance, SSE invalidation and authorized view refetch

### Community 95 - "Workflow Triggers"
Cohesion: 0.50
Nodes (4): on, push, workflow_dispatch, branches

### Community 97 - "Category Select Dropdown"
Cohesion: 0.83
Nodes (4): CategorySelect(), choose(), onKeyDown(), openMenu()

### Community 98 - "Classic Werewolf Blueprint"
Cohesion: 0.50
Nodes (4): Hybrid Classic multi-night mode, Classic Werewolf state machine, Werewolf night priority order, Classic multi-night blueprint

### Community 99 - "ONUW Local Blueprint"
Cohesion: 0.50
Nodes (4): ONUW physical-card mode, ONUW N+3 deck validation, ONUW night wake-up sequence, ONUW local blueprint

### Community 100 - "Werewolf Server Adapter State"
Cohesion: 0.50
Nodes (3): Public and secret state model, Werewolf OnlineGameServer adapter, Phase 2 platform extensions

### Community 101 - "My Card Panel UI"
Cohesion: 0.83
Nodes (4): MyCardPanel(), bringIntoView(), reduced(), toggle()

### Community 103 - "Werewolf Voice Pack"
Cohesion: 0.67
Nodes (3): Microsoft Edge Neural fallback, Named on-demand announcements, Static voice pack

### Community 104 - "Undercover Voting and Guess"
Cohesion: 0.67
Nodes (3): Mr. White word-guess victory, One-revote tie resolution, Jester Mr. White last-guess line

## Knowledge Gaps
- **67 isolated node(s):** `RFC-8628`, `Public and secret state model`, `Phase 2 platform extensions`, `OnlineGameServer contract`, `GameModule and registry architecture` (+62 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 671 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **45 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `ONUW Local Setup` to `Dev Adapter Bench`, `Werewolf Roles Contract`, `Werewolf Dev Sandbox`, `Narration Phase Timing`, `Dev Tools Access`, `Voice Pack Generator`, `App Layouts and Theme`, `Classic Engine Tests`, `TV Link Pairing API`, `Nine Lives Online Adapter`, `TTS Audio Cache`, `Nine Lives Phone Clock`, `SFX Pack Generator`, `Werewolf Voice Templates`, `Shared TV Waiting Lobby`, `Nine Lives Card Interaction`, `TV Pairing Screen`, `Nine Lives Rules and Theme`, `Undercover Online Adapter`, `Package Dev Dependencies`, `Undercover Word Pairs`, `Voice Presets Config`, `Nine Lives Game Tests`, `Room Lobby Components`, `Nine Lives Engine Tests`, `Nine Lives Dev Bots`, `Nine Lives Final Leaderboard`, `Werewolf TV Model`, `Guest Session Tokens`, `Werewolf Online Adapter Tests`, `Fake Tap Decoy`, `Hunter Shot and Votes`, `Voice Provider Config`, `Werewolf Night Actions`, `Allowed Narration Lines`, `Undercover Engine Tests`, `Nine Lives Score Log`, `Vote Arrows Diagram`?**
  _High betweenness centrality (0.176) - this node is a cross-community bridge._
- **What connects `RFC-8628`, `Public and secret state model`, `Phase 2 platform extensions` to the rest of the system?**
  _67 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ONUW Local Setup` be split into smaller, more focused modules?**
  _Cohesion score 0.05516596540439458 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Room Lobby Components` to `ONUW Local Setup`, `Dev Adapter Bench`, `Werewolf Roles Contract`, `Werewolf Dev Sandbox`, `Narration Phase Timing`, `Dev Tools Access`, `Undercover Contract Types`, `App Layouts and Theme`, `Game Setup UI Kit`, `Werewolf Phone Game UI`, `Nine Lives Phone Parts`, `Werewolf TV Stage`, `Nine Lives Contract`, `Nine Lives Phone Clock`, `Shared TV Waiting Lobby`, `Nine Lives TV and SFX`, `Undercover Local Session`, `Game Catalog Home`, `TV Pairing Screen`, `Nine Lives Rules and Theme`, `Site Chrome and Pages`, `Nine Lives Card Effects`, `Package Dev Dependencies`, `Game Module Registry`, `Voice Presets Config`, `Nine Lives Final Leaderboard`, `Role Flip Cards`, `Fake Tap Decoy`, `Hunter Shot and Votes`, `TV QR Scanner`, `Runtime Dependencies`, `Werewolf Night Actions`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **Should `Initial Room Schema` be split into smaller, more focused modules?**
  _Cohesion score 0.06180733162830349 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Site Chrome and Pages` to `ONUW Local Setup`, `Dev Tools Access`, `Undercover Contract Types`, `App Layouts and Theme`, `TV Link Pairing API`, `Game Setup UI Kit`, `Session View and TTS APIs`, `Werewolf Phone Game UI`, `Werewolf TV Stage`, `Nine Lives Phone Clock`, `Nine Lives TV and SFX`, `Undercover Local Session`, `Game Catalog Home`, `TV Pairing Screen`, `Package Dev Dependencies`, `Werewolf Voice Pilot`, `Voice Presets Config`, `Room Lobby Components`, `Werewolf Module and Routes`, `Guest Session Tokens`, `Runtime Dependencies`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **Should `Dev Adapter Bench` be split into smaller, more focused modules?**
  _Cohesion score 0.07972027972027972 - nodes in this community are weakly interconnected._