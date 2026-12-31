# PartyQuest

PartyQuest is a catalog of social party games. The Indonesian version of this document is the primary one. This file is an English reference for international readers. Undercover / Guess the Word is the first game in the catalog. The catalog marks future games as coming soon. The MVP supports two modes: Pass-and-Play on one device, and Online Room, where each player uses their own device. Online Room uses plain PostgreSQL, not Supabase.

## Run with Docker

You need Docker Desktop with the Linux engine active, and Docker Compose v2.

Once, before the first run: copy `.env.example` to `.env`, then set `GUEST_SESSION_SECRET` to a random string of at least 32 characters. Without it, Compose refuses to start.

```powershell
docker compose up --build
```

Open [http://localhost:3100](http://localhost:3100). The development container uses Node.js 24 Alpine and installs dependencies inside Docker. You do not need Node.js or npm on the host. Docker mounts the source code for hot reload. Docker stores `node_modules` and the Next.js cache in named volumes. The `web` service waits until PostgreSQL is healthy, then runs `npm run db:migrate`, then runs `npm run dev`. Stop the stack with `Ctrl+C`, or with `docker compose down`.

Docker fills the dependency volume only when it creates it. After `package-lock.json` changes, refresh the volume: `docker compose run --rm --no-deps web npm ci`.

Compose runs PostgreSQL 17 on `127.0.0.1:5432` (default user and database: `partyquest`, local password: `partyquest_dev_only`). The port binds to localhost only on the host. Compose stores data in the `postgres_data` volume. The web app opens on host port 3100 (inside the container, it stays on port 3000). If port 5432 or 3100 is already in use, or Windows blocks it, set `POSTGRES_PORT` and `WEB_PORT` in `.env`. For example, set `POSTGRES_PORT=55432` and `WEB_PORT=3200`.

Compose builds `DATABASE_URL` from the `POSTGRES_*` values. Compose reads `GUEST_SESSION_SECRET` from `.env` and has no built-in value. Compose passes both as runtime environment values, not as build arguments, so they do not end up inside the image.

## Configuration

Apart from `GUEST_SESSION_SECRET`, change a value in `.env` only to replace a default.

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for the server. Required for Vercel and production. |
| `GUEST_SESSION_SECRET` | A random string of at least 32 characters. The server uses it to sign the guest cookie. Server only. |
| `DATABASE_POOL_MAX` | Optional. Number of connections per server process. Default: 10. |
| `TTS_VOICE` | Optional. Voice of the Werewolf moderator: `id-ID-ArdiNeural` (default, matches the voice pack) or `id-ID-GadisNeural`. |
| `TTS_CACHE_DIR` | Optional. Folder for cached MP3 files. Default: the OS temp folder. Compose uses the `tts_cache` volume. |
| `WEREWOLF_VOICE_PILOT` | Set to `1` to show the voice-selection page `/games/werewolf/suara` (the "Try the moderator voice" link appears in Werewolf setup, and the page becomes active in production) and the pilot voice route. Without this variable, the page returns 404 in production, and the link stays hidden. The narrator still uses ElevenLabs Adam. |
| `TTS_PROVIDER` | `elevenlabs` (default: the committed Adam voice pack, no API key needed to play) or `microsoft`. |
| `ELEVENLABS_API_KEY` | Optional. ElevenLabs key. Server only. Never commit a real key. |
| `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID` | Optional. ElevenLabs voice and model. |
| `POSTGRES_*`, `WEB_PORT` | For local Compose only. |

### Werewolf Classic: basic mode and advanced mode

The host picks the mode in the lobby settings editor. **Basic mode** (default) uses only the standard roles: Werewolf, Villager, Seer, Guardian Angel, Hunter, Mason, and Disease. **Advanced mode** adds the full twist roles: Witch, Mayor, Cupid, Lycan, Tanner, Cursed, and Minion. These roles change hidden information or the win condition. While advanced mode is off, the server rejects any composition that includes these roles, and the automatic composition never uses them. When advanced mode is on, the automatic composition adds them gradually as the player count grows (at most `ceil(players / 4)`, and it always keeps at least one Villager). You can still set a manual composition yourself.

Voice coverage: the roles that take a turn at night (Cupid, Mason, Werewolf, Guardian Angel, Seer, Witch) and all four win conditions (Villagers, Werewolf, Tanner, Lovers) already have voice lines in both packs (Microsoft and ElevenLabs Adam). No other role speaks. To add a voice line for a new role, follow the steps in `src/games/werewolf/docs/03-ai-voice-and-ux-specs.md` (section 1.2b). `voice-coverage.test.ts` fails if a night role has no voice line, or if an MP3 file is missing.

The host can rename a player in the lobby (the pencil icon on the player's row, Werewolf only), so that no one can pass as another player. The name must be unique in the room, ignoring case and extra spaces. Only the host can rename a player, only before the round starts, and the change applies only to that room. The player's guest profile, and other rooms, do not change. The function is `rename_room_member`, in migration `202611260001`.

The Hunter's last shot (the only action a player can take outside their own night turn) now works in two steps: pick a target, then press the **Shoot** button. The game no longer shoots as soon as you tap a name. If time runs out, the Hunter does not shoot.

On a phone, when a player taps a role card, the card flips over and fills the screen with a 16 px margin (17 px text, with scrolling if the text is longer), so the description is never cut off. The same change applies to the cards in the "Role list" on the setup page (before this change, the cards were 149 px tall with 12 px text, so the description was cut off). On a wide screen, the card still only flips in place.

### ONUW on one phone: how the game decides the winner

At night, the narrator calls each role in the official order, with a 3-second silent pause after each "... close your eyes" line (`ONUW_ROLE_GAP_SECONDS`). At dawn, the game asks each player to swipe their card while keeping their eyes closed (this hides the sound of the card), then to open their eyes. The narrator then tells everyone to stop swiping.

After everyone points at the same time, tap the player who got the most points (tap everyone if there is a tie). Choosing no one means no one dies, for example when every player got exactly one point. Then the game flips all the cards over, and the app corrects each player's final card, because the Robber, the Troublemaker, or the Drunk may have swapped it. If the Hunter dies, the game asks the Hunter to point at one player who dies with them. The win rules live in `src/games/werewolf/engine/onuw/winner.ts`:
- If a Werewolf is among the players: the villagers win if at least one Werewolf dies. The Werewolf team (Werewolf plus Minion) wins if no Werewolf dies and no Tanner dies.
- If no Werewolf is among the players: the villagers win if no one dies, or if only the Minion dies. The Minion wins if any other player dies.
- The Tanner wins if the Tanner dies. The Tanner's death alone is enough to stop the Werewolf team from winning.

### Werewolf TV screen (optional)

A TV or laptop opens the game page, then selects **Make this device the TV** (or opens `/games/werewolf/tv` directly). The TV does not need to type anything: the screen shows a 6-digit code and a QR code (valid for 10 minutes, and replaced automatically). The host presses **Connect a TV screen** in the lobby, then **Scan the QR code on the TV** (the browser asks for camera permission. The camera only works over HTTPS or on `localhost`), or types the code shown on the TV. The host can also scan the QR code with the phone's own camera app, then press **Connect TV**. The TV then opens the room by itself. In migration `202612080001_tv_link_codes.sql`, the server checks that the device that claims the code is the host, and that the game matches. The TV keeps a random secret together with its code in page memory, and the server stores only the hash of that secret. The server sends the room token to the TV in an HttpOnly cookie. The older method still works as a fallback: in the lobby, select **Create a code to type on the TV**, then on the TV, select **Type the code from the host's phone**, and enter the room code and the TV code. You can enter these with a remote control or a keyboard alone: the first box is selected automatically, the next box is selected automatically after 6 characters, the last digit connects right away, and the up and down arrow keys move between boxes. After the TV connects, it receives a random token in an HttpOnly cookie (the server stores only its SHA-256 hash, migration `202611230002_tv_screens.sql`). Before a round starts, the TV shows a waiting lobby: a large QR code to join, the room code with the player limit, the seats taken by players (HOST, Ready, or an empty seat), and one status line that says what is still missing. Nine Lives uses the same waiting lobby, in its own colors. After the round starts, the page `/games/werewolf/tv/<code>` shows the phase, the countdown, the player list, the voting status, the open voting results, and the winner. It never shows a role before the game ends. While the TV is active (seen in the last 30 seconds), it plays the moderator's voice, and the host's phone stays silent.

### Werewolf moderator voice

The default narrator uses the **ElevenLabs Adam** voice pack (`public/audio/werewolf/elevenlabs/`, with emotion, and day announcements that do not name a player). It needs no API key to play. With `TTS_PROVIDER=microsoft`, or with a per-device choice, the narrator uses **Microsoft Edge Neural TTS** (`id-ID-ArdiNeural`, speed -6%, pitch -4Hz). This voice has two parts:

1. **Static voice pack.** 41 lines that do not name a player (22 for Classic, 19 for ONUW), built from a merged voice-pack zip file, are stored as MP3 files in `public/audio/werewolf/` and committed to the repository. This means the game needs no TTS service to play these lines. The script for these lines lives in `src/games/werewolf/voice/voice-pack.json`. Rebuild them with `docker compose run --rm --no-deps web npm run voice:generate` (this uses ElevenLabs by default. Add `-- --provider microsoft` for Edge Neural, and add `-- --force` to overwrite existing files). The script waits between requests, and retries a request when the service applies a rate limit (HTTP 429). The game uses the `text` field for subtitles and for the Web Speech fallback. The optional `edgeText` field, for Microsoft only, can contain a pause tag, `<break time="1000ms"/>`. node-edge-tts escapes SSML tags, so the script reads each part separately, then joins the parts with ffmpeg, with silence for the length of the pause. This step runs only in the development image. The optional `elevenlabsText` field is for ElevenLabs only.
2. **Named announcements.** Four day announcements (the night's victim, multiple victims, the Hunter, and an execution) name a player. `POST /api/games/werewolf/tts` builds these announcements on demand, using the `node-edge-tts` package with the same voice, then stores the result in a disk cache. If this fails, the game plays a generic MP3 for that event instead, then falls back to the browser's Web Speech API.

During a night turn, the narrator names only the role, not the player, so it never reveals who holds that role. The voice route reads aloud only the four named templates (`src/games/werewolf/voice/allowed-lines.ts`), only for the session host, and only with the names of players in that session. `POST /api/games/werewolf/tts/pilot` serves the test page `/games/werewolf/suara` (this route is off in production unless `WEREWOLF_VOICE_PILOT=1` is set).

This service is Edge's "Read Aloud" feature, not an official public API. It can change without notice, and server-side use sits in a gray area of Microsoft's terms. The official alternative with the same voice is Azure Speech.

**Voice styles and effects.** `voice-pack.json` contains Microsoft prosody presets (`standar`, `berat`, `sangat-berat`, `gelap`). The `activePreset` value sets both the pack and the named lines. It also contains `dramaticEffects` (room echo, heavy bass, and a compressor, all applied through the Web Audio API in the browser). Edge does not support emotion styles for the Indonesian voice. It supports only speed and pitch. Compare the presets at `/games/werewolf/suara`, then rebuild the pack with `TTS_PRESET=<preset> npm run voice:generate -- --force` (this uses ElevenLabs by default. Add `-- --provider microsoft` for Edge).

**English role names (Microsoft).** The `--bilingual segments` option makes Ardi read the Indonesian text, and a separate English voice (`bilingual.englishVoice`) read each role name. ffmpeg then trims the gaps and joins the parts into one MP3 file. The `--bilingual multilingual` option uses one multilingual voice for the whole sentence instead. To compare samples, run `npm run voice:generate -- --samples --bilingual segments` (and the same command with `multilingual`). The script stores the samples in `public/audio/werewolf/samples/`, and does not commit them. ffmpeg exists only in the development image.

**ElevenLabs (optional).** Set `ELEVENLABS_API_KEY` in `.env` (optionally also `ELEVENLABS_VOICE_ID` and `ELEVENLABS_MODEL_ID`). The defaults are the premade "Adam" voice and the `eleven_v4` model. The `eleven_v3` and `eleven_v4` models read emotion tags inside `elevenlabsText` (for example, `[sad]` or `[sighs]` when a player dies, `[evil laugh]` when the Werewolf team wins). Other models get the same text with the tags removed automatically. You can use a Voice Library voice (for example, "Eyang") through the API only on a paid plan. On the free plan, the API returns HTTP 402, and the script stops before it uses any quota. The server uses the key only on the server, and never sends it to the browser. Build the ElevenLabs pack with `docker compose run --rm --no-deps web npm run voice:generate` (this uses about 3,200 characters of your account quota, and needs `ELEVENLABS_API_KEY`). The script writes the files to `public/audio/werewolf/elevenlabs/`. ElevenLabs is already the default provider (`TTS_PROVIDER=elevenlabs`). ElevenLabs also builds the named lines, and caches each one. If ElevenLabs fails, the server falls back to Microsoft. `GET /api/games/werewolf/voice-config` tells the browser which pack is active.

**Per-device voice choice** (this page is hidden by default. Turn it on with `WEREWOLF_VOICE_PILOT=1`). On `/games/werewolf/suara`, pick a voice with the radio buttons: **Microsoft · Ardi** (day announcements name the player) or **ElevenLabs · Adam** (the committed pack with emotion. Its announcements do not name the player, and it needs no API key to play). Then turn the dramatic effects on or off. Press **Listen** to try the voice, and press **Save for this device** on the host's phone or on the TV that acts as narrator. The app stores this choice in that device's `localStorage`. Without a saved choice, the app uses the server default (`TTS_PROVIDER`, which defaults to ElevenLabs Adam). ElevenLabs only has the Adam voice. Other Microsoft voice styles and speakers are in the "Experiments" section, and the game does not use them yet.

Do not add the `NEXT_PUBLIC_` prefix to the variables above. Do not commit `.env`.

## Dev sandbox: test screens and flows without starting a game

Open `http://localhost:3100/dev` (use the port set by `WEB_PORT`) to try a game's screens without creating a room, a database, or multiple phones. The sandbox runs the game's engine or adapter in a browser tab, with bots acting as the other players.

- **Werewolf** (`/dev/werewolf`): the real Classic engine. The player screen and the TV screen sit side by side. You can pick the player count, your own role, advanced mode, and which player you "view as". Bots act on their own. You can advance one step at a time, **jump to any phase or any role's turn** (including a tied defense or the Hunter's shot), or auto-play until the game ends.
- **Undercover** (`/dev/undercover`): the real Online Room adapter, with its real online screen. It has bots, a "skip time" control (30 sec, 2 min, or 10 min) for timed phases, auto-play, and round settings as JSON.
- **Nine Lives** (`/dev/nine-lives`): the real Online Room adapter, with the phone screen and the TV screen. Bots play in three styles, safe, reckless, and a "buster" style (assigned per seat), so a bust or a Steal 9 happens quickly. The "skip time" and "step back" controls also move the chess clock.
- **Nine Lives sound effects** (no spoken words): 11 MP3 files from ElevenLabs Sound Effects, in `public/audio/nine-lives/sfx/` (the prompts live in `src/games/nine-lives/sfx/sfx-pack.json`). Rebuild them with `docker compose run --rm --no-deps web npm run sfx:generate` (this builds only the files that do not exist yet. Add `-- --force --only bust,loot` to replace specific files). This command needs `ELEVENLABS_API_KEY` in `.env`. Each room has one table speaker: the TV (click "Turn on sound" once), or the host's phone if no TV is connected. Each phone plays only its own player's sounds: a card tap, your turn, a card you drew, points gained, and points stolen from you (with a short vibration). A speaker button on the phone and on the TV mutes the sound. If a sound file is missing, the game plays a short synthesized tone instead.
- **Skip time** (this stops the timer. In Werewolf, the on-screen countdown also stops) and **step back 1 or 5 steps** (this reverts the action history, bot moves, and phase changes, and restores the time left in the phase) are available on both benches.
- This page is open by default in development, including when `ENABLE_DEV_TOOLS=1` is set. In production, that variable has no effect: the page still returns 404 unless you also set `DEV_TOOLS_PASSWORD` in `.env.production`. The page `/dev/unlock` then asks for the password, and sets a signed HttpOnly cookie that lasts 12 hours. Changing the password logs out every session. The sandbox runs fully in the browser, so it never exposes real game or room data.
- **Nine Lives** starts in **auto-play** right away (bots play every seat, at Fast speed), and starts a new game 6 seconds after the current one ends. Turn "Auto-play" off to take control yourself. The screen updates in place, without a reload, so you still hear the sounds and see the SKIP and REVERSE effects and the steal animation, just as in a real room. You can also check "Manual play on the viewed seat" to keep bots playing every other seat while you play the seat you picked under "View as" yourself (this does not skip time).
- To add a game, place its bench in `src/games/<game>/dev/`. A game with an `OnlineGameServer` adapter can use `AdapterBench` (`src/dev/adapter-bench.tsx`) directly, with its own screen, settings, and optional bots. Then register it in `src/games/dev-games.ts` and `src/games/dev-benches.tsx`. The shared core (the adapter runner, the `fetch` bridge, and the UI kit) lives in `src/dev/`.
- Windows and Docker note: if a code change does not show up in the browser, run `docker compose restart web`.

## Online Room architecture (PostgreSQL)

- **Guest session.** `POST /api/guest/session` creates a row in `guest_users` and sets the `pq_guest` cookie (HttpOnly, SameSite=Lax, Secure in production, valid for 30 days). The cookie value is `v1.<uuid>.<issued-at>.<HMAC-SHA256>`, and it carries no game data. The server reads the player's identity only from this verified cookie. The browser never sends a user ID directly. The app needs no email address and no password. If you clear the browser's data, you lose the guest session.
- **Database.** All database access goes through the server-only module `src/lib/db/pool.ts` (using `pg`). Every mutation runs through a PL/pgSQL function (`create_room`, `join_room`, `set_room_ready`, `start_game`, `return_to_lobby`, `apply_game_action`, `leave_room`). Each function locks the relevant rows, and checks the host, the membership, the phase, and the player count. `apply_game_action` compares `expectedVersion` while it holds the lock on the session row.
- **Privacy.** The database keeps `game_sessions.public_state`, `game_private_state`, and `player_private_state` in separate columns. The view endpoint checks that the request comes from an active member before it reads any private state, and it returns only that player's own assignment. The game reveals every role only after the engine ends the game.
- **Realtime.** Each mutation function calls `pg_notify('partyquest_room_changed', <room id>)` when it commits. Each server process keeps one `LISTEN` connection, and forwards each signal to `GET /api/rooms/<code>/events` (a Server-Sent Events endpoint) for every active member. Each event is only an invalidation signal. The client then fetches its own authorized view again. The lobby and the game also poll slowly in the background, as a fallback.
- **Presence and lobby settings.** Each lobby and view request updates `last_seen_at`. A member counts as online if the server saw them in the last 30 seconds. The host can change the game's settings in the lobby through `PATCH /api/rooms/<code>/settings`, when the game module provides a settings editor.
- **Access rights.** The migrations revoke the `PUBLIC` privilege from every table and function. Run the app as the schema owner role, or as a dedicated application role. Never expose the database directly to a client.

### Migrations

`npm run db:migrate` (`scripts/migrate.mjs`) applies the files in `db/migrations/*.sql` in order. Each file runs in its own transaction, gets recorded in `schema_migrations`, and runs under an advisory lock, so it is safe to run this command at the same time from more than one place. Migration `202611220001_initial_undercover.sql` sets a 12-hour room expiry, and adds the function `cleanup_expired_rooms()`. Migration `202611260002_cleanup_guest_users.sql` changes this function so it also deletes a guest's row together with their room, unless the guest is still a member or host of another room, or the server saw them in the last 5 minutes. The function deletes a guest with no room after 1 hour of inactivity. A still-valid cookie then restores the same guest ID. Migration `202611230001_multi_game_rooms.sql` opens rooms to more than one game (`undercover`, `werewolf`), up to 16 players. It adds `update_room_settings` (so the host can change lobby settings), `touch_member` (for presence), and lets `apply_game_action` store secret state atomically. Migration `202612050001_nine_lives_platform.sql` allows the `nine-lives` game, stores the minimum player count per room (`game_rooms.min_players`, set from `OnlineGameServer.minPlayers`. Older rooms keep a minimum of 3), and adds a player color per room (`room_members.color`, unique among active members, set through `set_member_color` and `POST /api/rooms/<code>/color`, for a game that uses `memberColors`). Migration `202611250003` changes `cleanup_expired_rooms()` so it also deletes a finished or abandoned room that has not changed in 1 hour, on top of the 12-hour expiry. In production, the `cleanup` service in `compose.prod.yaml` calls this function every 10 minutes. In another environment, schedule `select cleanup_expired_rooms();` with cron or `pg_cron`. The app does not delete old `guest_users` rows on its own. Set your own retention policy for them, as your project needs.

## Game rules

1. Enter 3 to 12 players, pick a category, the number of Undercover players, and whether to include Mr. White.
2. Each player learns one secret word. In Pass-and-Play, players hand the device to each other in turn. In Online Room, each player gets their own private view.
3. In Pass-and-Play, every player gives a clue and discusses it out loud, in person. Each round has a timer of at most 3 minutes. The app does not store any clue or any player's turn. Players also vote out loud. After the group agrees, a player picks the eliminated name in the app and presses confirm.
4. In Online Room, players give clues out loud and freely. There is no turn order. Any living player other than the host can propose an early vote, and voting opens as soon as a majority of living players, more than half, agrees. The host can also skip straight to voting at any time. Each player can open "See my word" at any time. This happens during one **fixed time window**, which every player's phone shows, counted from a deadline set by the server. This means a page refresh, or any player's click, never resets the timer. The host picks the window length, **1, 3, or 5 minutes** (the default is 3 minutes), in the lobby. Each round has exactly **one clue window**, and the game never repeats it: when time runs out, the server opens voting directly, in the same version-checked mutation. The app does not record what any clue said. After a round ends, the room stays in a "finished" state until **every player who is still online returns to the lobby** (the app does not wait for a player who went offline more than 30 seconds ago. Opening the lobby page marks a player as returned automatically. The host can also press "Open the lobby now" without waiting for everyone). Only then does the room become a lobby again, where the host can change settings, players can mark themselves ready, and the host can start a new round. A new player can still join a finished room, and a player who leaves can open the lobby for the others. Each room keeps a running score: a winning Civilian gets +1 point, a winning Undercover player gets +2 points, and a winning Mr. White gets +3 points.
5. In Pass-and-Play, each card shows only the word, never the role name. Mr. White has no word, so that player's card reads "You are Mr. White!" on purpose. In Online Room, each card also shows only the word (Mr. White's card reads "You are Mr. White"). The server never sends any role to the browser while the game is running, and it reveals roles only in the final result, so an Undercover player cannot find their role through devtools. At the end of the game, the result screen shows every role. The Civilians win once every Undercover player and Mr. White are eliminated. The Undercover team wins once the number of active Undercover players equals or exceeds the number of active Civilians (Mr. White does not count toward this). If the players eliminate Mr. White, Mr. White gets one guess at the Civilian word, and wins the game if that guess is correct.

**Word list.** `src/games/undercover/word-pairs.ts` holds 210 curated word pairs (from `kamus_undercover_import.json` v3.0.0). Each pair is similar but not identical. The list has 5 themed categories, Food, Animals, Everyday objects, Places, and Jobs, with 35 pairs each, plus 35 general pairs (weather, nature, materials) that appear only in the Mixed category. The Mixed category picks from the whole list. Each game picks one pair at random, then picks at random which word in the pair becomes the Civilian word (so the first word in the pair is never a hint by itself). The list has no duplicate pairs, and `words.test.ts` checks this. To add a pair, add one line, `["Word A", "Word B"]`, to the array for its category.

A player can leave a room while it is in the lobby, or after a round ends. The app keeps a player's membership active while a round is running, so their turn is never skipped. Open the room again in the same browser to reconnect.

Pass-and-Play uses the URL `/games/undercover/local#<session-hash>`. The app stores the session ID and a random salt, together with the game state, in `sessionStorage`. The URL carries only a SHA-256 hash of these values. This hash identifies the session. It is not an access token. The hand-off between players protects privacy only through the UI, not against someone who inspects the browser directly.

## Project commands

Run these commands inside the `web` Docker service:

```powershell
docker compose run --rm web npm test
docker compose run --rm web npm run typecheck
docker compose run --rm web npm run lint
docker compose run --rm -e NODE_ENV=production web npm run build
docker compose run --rm web npm run db:migrate
```

Vitest is the only test framework in this project. The tests cover the game engine's rules, phase transitions, tied votes, win conditions, each player's private view, the Undercover Online Room adapter (a forged action, a player with no seat, a server-side deadline), guest session tokens, and PostgreSQL integration tests (`src/lib/rooms/database.integration.test.ts`) for host and ready state, duplicate names, version conflicts, membership, and NOTIFY. The integration tests skip automatically when `DATABASE_URL` is not set. Inside Compose, they run against the development database, and roll back their own changes afterward.

## Structure

```
src/
  app/                      Next.js routes (thin pages and API routes)
  components/
    catalog/                catalog home page (reads the game registry)
    lobby/                  Online Room lobby, shared by every game
    site/                   shared header and footer, light/dark/system theme choice
  games/
    types.ts                game UI module contract (catalog card, online screen, settings labels)
    online-game.ts           game server contract for Online Room
    registry.ts              list of games shown in the catalog
    online-registry.ts       list of games playable online (server side)
    undercover/              all Undercover logic and UI
      contract.ts, engine.ts, words.ts, word-pairs.ts, local-session.ts
      server/online.ts      Online Room adapter (settings, actions, deadlines, view)
      ui/                    setup, Pass-and-Play, online screen, catalog card, theme CSS
      index.ts               game module for the platform
    werewolf/docs/           Werewolf game spec, already adapted to this platform (not yet implemented)
  lib/
    auth/                   signed guest cookie
    db/                     pg connection pool and the LISTEN/NOTIFY hub
    rooms/                  SQL repository for rooms and sessions, start, return to lobby, session loader
    realtime/               browser-side SSE hook
db/migrations/              PostgreSQL schema
scripts/migrate.mjs         migration runner
```

The platform layer (catalog, lobby, room API, auth, database) holds no game rules. To add a new game:

1. Create a folder at `src/games/<game>/`, with the engine, the UI, and an `index.ts` file that exports a `GameModule`.
2. Register the module in `src/games/registry.ts`. The catalog then shows the game's own `CatalogCard`. Set up its icons in `public/icons/<game>/` (favicon, home-screen icon, manifest), and wire them up through `src/app/games/<game>/layout.tsx`, using `siteIcons("<game>")`.
3. For Online Room support, implement `OnlineGameServer` in `src/games/<game>/server/`, register it in `src/games/online-registry.ts`, and allow the new `game_key` through a migration (the `game_rooms.game_key` constraint). The app reads the minimum player count from the adapter's `minPlayers` value, and stores it on the room. A game that uses player colors fills in `memberColors` (the set of color keys). A new player then gets the first free color automatically.

## Deploy to a VPS with Docker (Hostinger)

`compose.prod.yaml` runs PostgreSQL, a one-shot migration step, and a standalone Next.js server (the `runner` build target), and serves the web app on `127.0.0.1:3005` for the host's Nginx (Nginx handles HTTPS). On the server, copy `.env.production.example` to `.env.production`, fill in the secrets, then run `docker compose -f compose.prod.yaml --env-file .env.production up -d --build`. For the full steps for a Hostinger VPS, including automatic deployment from GitHub Actions (`.github/workflows/deploy.yml`), see [deploy/HOSTINGER.md](deploy/HOSTINGER.md).

## Deploy to Vercel

1. Set up a managed PostgreSQL database, then run `npm run db:migrate` with the production `DATABASE_URL` (from your local machine, or from CI, through Docker).
2. Set `DATABASE_URL` and `GUEST_SESSION_SECRET` in Vercel.
3. `LISTEN/NOTIFY` needs a direct connection, or a session-mode pooler. A transaction-mode pooler (for example, PgBouncer in transaction mode) does not forward NOTIFY events. If only a transaction-mode pooler is available, Online Room still works, through its polling fallback (every 15 seconds in the lobby, every 8 seconds in the game), but it responds more slowly.
4. Serverless functions have a duration limit. The browser's `EventSource` reconnects on its own after the stream closes.
5. Test with two browsers or two devices. A successful local build does not prove that the deployment works.

## Check status

The project verified these checks inside Docker: `npm test` (30 tests, including 6 PostgreSQL integration tests), `typecheck`, `lint`, and `npm run build`. The project also ran an end-to-end API smoke test with three guest sessions, on a local Compose stack: create, join, ready, and start a room, each player's private view, rejection of a non-host action, duplicate names, version conflicts, a forged action, leaving while a round is running, a forged cookie, and the SSE stream. The project has not yet verified a two-device UI test, or a Vercel deployment.

## Attribution

The Werewolf role icons (`src/games/werewolf/ui/role-icons.ts`) come from [Game-Icons.net](https://game-icons.net), by Lorc, Delapouite, Carl Olsen, and DarkZaitzev, under the [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) license. The attribution appears below the role list.
