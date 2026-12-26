# AGENTS.md

## Project Overview

PartyQuest is a lightweight multiplayer web game for **Undercover / Tebak Kata**.

The MVP supports:
- Pass-and-Play using one device.
- Online multiplayer with each player using their own device.
- Guest access without email or password registration.
- Local development using Docker.
- Deployment to Vercel with a managed PostgreSQL database for online multiplayer.

## Technology Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Plain PostgreSQL through `pg` (server-only); no Supabase
- Signed HttpOnly guest cookies for anonymous auth
- ElevenLabs for the Werewolf voice moderator by default, with Microsoft Edge Neural TTS (`node-edge-tts`) as fallback, cached on disk
- Postgres `LISTEN/NOTIFY` relayed to browsers with Server-Sent Events
- Docker and Docker Compose
- Built-in unit testing capabilities of the selected test runner

Do not introduce additional frameworks or dependencies unless required and justified.

`next` is pinned to a specific minor (`^16.5.3`), not `"latest"`: version `16.4.2` had an upstream bug where its implicit `/_global-error` and `/_not-found` pages crashed during `next build` (`TypeError: Cannot read properties of null (reading 'useContext')` inside Next's internal `LayoutRouter`), fixed upstream by `16.5.3`. `src/app/global-error.tsx` and `src/app/not-found.tsx` exist so the app always has its own version of these routes instead of relying on Next's synthesized ones.

## Engineering Principles

1. Inspect the existing codebase before modifying files.
2. Prefer small, focused changes over unnecessary rewrites.
3. Keep game rules independent from React components, the database, and network APIs.
4. Reuse the same game engine for Pass-and-Play and online multiplayer.
5. Keep TypeScript strict and avoid `any` unless unavoidable and documented.
6. Validate all external input and game actions.
7. Never trust client-submitted game state.
8. Never expose secret words or another player's private information.
9. Avoid premature abstractions and unnecessary dependencies.
10. Preserve existing working functionality.

## Game Module Architecture

PartyQuest is a multi-game platform. Keep each game self-contained in `src/games/<game>/`:
- Rules/engine, word data, local session, server adapter (`server/`), UI (`ui/`, including the game's theme CSS), and `index.ts` exporting a `GameModule`.
- Register UI modules in `src/games/registry.ts` and online adapters (`OnlineGameServer`) in `src/games/online-registry.ts`.
- Platform code (`src/components/catalog`, `src/components/lobby`, `src/components/site`, `src/lib`, `src/app/api`) must not contain game rules or game-specific labels; it reaches games only through these contracts.
- A new online game also needs its `game_key` allowed by a migration.
- `OnlineGameServer.applyIntent` receives `{ userId, isHost, now, onlineUserIds }` and may return secret state; commutative intents opt into `retryOnConflict`.
- Werewolf voice: ElevenLabs is the default voice pack generator and runtime provider; Microsoft Edge Neural is an explicit alternate and fallback. Static lines are the committed voice pack in `public/audio/werewolf/elevenlabs/` (default) and `public/audio/werewolf/microsoft/` (fallback), each split into `classic/` (with `classic/narration/`) and `onuw/` (regenerate with `npm run voice:generate`, then `npm run voice:measure` to refresh each line's measured `seconds`, which the server adds to phase deadlines so the narrator speaks before the clock runs); named announcements are synthesized on demand. Keep the generic-clip and Web Speech fallbacks. The TTS routes must only voice those named templates (`isAllowedNarration`) and only for the session host; night turn lines name roles only.
- Shared TV screen: TV token stored only as a SHA-256 hash, read-only public view (`OnlineGameServer.publicView`); while a TV is connected it is the only narrator device. Pairing is device-code first (like YouTube or Netflix, migration `202612080001_tv_link_codes.sql`): the TV page (`TvPairScreen`, `src/components/tv/`) asks `POST /api/tv/link` for a 6-digit code (10 minutes; the response also carries a random secret the TV page keeps in memory with that code and sends on every poll, RFC 8628 style, so overlapping requests never pair a code with the wrong secret; only its hash is stored), shows it with a QR code to `/tv-link/<code>`, and polls `POST /api/tv/link/redeem`; the host claims it by typing the code in the lobby, by scanning it with the lobby's in-page scanner ("Pindai QR di TV", `TvQrScanner`: the browser asks for camera permission, `BarcodeDetector` with the `jsqr` fallback, only this site's own `/tv-link/<code>` address is accepted (`linkCodeFromQr`), claimed for that room without a confirmation page; cameras need HTTPS or localhost), or by scanning with the phone's camera app and tapping "Hubungkan TV" (`POST /api/tv/link/claim`; `claim_tv_link` re-checks host, game, and room; without a room code it picks the host's newest open room of the TV's game), and the TV then receives the `pq_tv` token and opens the room by itself. The older host-issued code typed on the TV stays as the fallback ("Ketik kode dari HP host"), built for a remote: room field focused on load, a full code moves on by itself, the last digit connects, Up/Down move like Tab. A game's setup card offers "Jadikan device ini TV" (`TvDeviceSection`) linking to its TV route. Before a round every TV shows the shared waiting lobby (`TvWaitingLobby` + `tv-lobby.css` in `src/components/tv/`): a square join QR card, the room code with "LOBI TERBUKA · min–max PEMAIN", a seat grid (at least four seats, one free seat after the last player, up to the room maximum; HOST, Siap, Offline; three columns with icon-only badges past eight seats), and one status line (`lobbyStatus`: players still missing, then readiness, then the host's start button). `GET /api/rooms/<code>/tv` carries `minPlayers`, `maxPlayers`, and each member's `color` and `isHost` for it. A game only sets the `--tvl-*` colour tokens and passes its caption, optional seat colours, and decoration (Nine Lives: fan cards and 0/9 corners in a spectrum frame; Werewolf: moonlit night colours and a crescent on the frame, with the sound switch in the top bar). The paired TV may also open the room's SSE stream (`GET /api/rooms/<code>/events`, invalidation signals only); that route checks the `pq_tv` token read-only (`isTvPaired`), so TV presence is refreshed only by the `/tv` data route.
- Optional ElevenLabs provider (`TTS_PROVIDER=elevenlabs` + `ELEVENLABS_API_KEY`): the key stays in runtime server env only (never `NEXT_PUBLIC_`, never a build arg, never committed); failures fall back to Microsoft. Voice presets, dramatic effects, and the bilingual role-name option live in `voice-pack.json`.
- The catalog renders every game through `GameCatalogCard` (`src/components/catalog/`); a game's `CatalogCard` only passes metadata, accent, and banner artwork. The catalog always ends with one "Segera hadir" card (more while there are fewer than three games).
- Site theme: the catalog home and site chrome follow a light / dark / system choice (`ThemeSwitch` in `src/components/site/theme-switch.tsx`, stored in localStorage `pq-theme`, `src/lib/theme.ts`). `THEME_INIT_SCRIPT` in the root layout sets `<html data-theme>` before the first paint (no flash); colours are `--pq-*` tokens in `globals.css` (dark default, light from the brand paper/ink/green). Game banners keep their artwork in both themes, and game screens keep their own identity themes.
- Platform typography is Bricolage Grotesque (self-hosted in `public/fonts/`, `--pq-font`; pages without a `*-theme` class and the wordmark; game screens keep their own fonts), and PartyQuest's signature accent is the folded corner (in the platform and game icons).
- Icons: each game has its own favicon, home-screen icon, and web manifest in `public/icons/<game-key>/` (the platform's in `public/icons/partyquest/`): `icon.svg` master (constructed paths, no text; every icon uses one logo system on the brand tile with the cut bottom-left corner, a card with a folded corner and one shape cut out of it: Undercover two fanned cards with a masked question mark, Werewolf a howling wolf in a crescent, Nine Lives a cat-eared card with a 9 (each with the folded corner; Flip 7: Vengeance its 7; the PartyQuest platform icon a "P" on a green tile); `icon.svg` is a heavier cut drawn on a 16 px grid, the larger PNGs use the full shape, built by `docs/logo-games/build.py` for the platform, the first three, and Exploding Cat (a card with a folded corner and a jagged cat face cut out of it), and `docs/logo-flip7/build.py` for Flip 7), `favicon.ico` (16/32/48), `icon-192/512.png`, full-bleed `apple-touch-icon.png` and `maskable-512.png`, `site.webmanifest`. A game route gets them from `src/app/games/<game>/layout.tsx` via `siteIcons(key)` (`src/lib/site-icons.ts`), and the header brand mark shows the same icon (`SiteHeader icon="<key>"` / `BrandMark`; the room lobby passes the room's game key). Nine Lives, Werewolf, Undercover, and Exploding Cat also use their lockup (`logo.svg` for light grounds, `logo-dark.svg` for dark; usage in `docs/logo-games/README.md`) in the landing nav and hero (the `logo` prop of `LandingPage`/`LandingHero`) and the catalog banner, in place of the set title; the variant follows the artwork's own ground, not the site theme; `site-icons.test.ts` checks every file exists for each registered game. A new game needs its own set.
- Every game screen links back to the catalog (`CatalogLink`), except inside an active Online Room lobby, whose only exit is the confirmed "Keluar dari Room" flow (with a Back-button guard); the catalog header offers a universal room-code quick-join instead of a per-game Online Room button.
- Game landing/setup screens use the platform UI kit `src/components/ui/game-ui.tsx` (cards, filled inputs, buttons, stepper tiles, sliders, validation banner); a game theme only sets `--game-accent`/`--game-accent-ink`.
- The Nine Lives, Werewolf, Undercover, and Exploding Cat setup pages share one landing skeleton, `src/components/landing/` (layout and room form; no game rules). Each game only sets the `--lp-*` tokens and its visuals in its own `ui/landing.css`, under `.nl-setup` / `.ww-setup` / `.uc-setup` / `.ec-setup`, so no in-game screen changes. Undercover's room card holds both modes (Pass-and-Play and Online Room, via `LandingPlayBand` + `RoomForm`; its play button reads "MAIN", and `?mode=online` scrolls to the form). Flip 7 keeps its own landing page.
- Werewolf Classic has an `advanced` room setting (default off): twist roles (`TWIST_ROLES`) are rejected by the server and excluded from AUTO until it is on (`recommendedAdvancedComposition`). Roles that wake at night or end the game need voice lines for both voices; `voice-coverage.test.ts` enforces it (checklist in `docs/03` §1.2b).
- Every member can rename themselves in the lobby (`PATCH /api/rooms/<code>/members/<id>` → `rename_room_member`, self-or-host in `202612260001_self_rename_member.sql`), except in a game with `OnlineGameServer.onlyHostRenames` (Werewolf): there only the host renames, anyone including themselves, and the route refuses everyone else. Lobby/finished phase only, unique per room ignoring case and extra spaces, room-scoped (guest profile untouched).
- Dev sandbox (`/dev`; open in development, including with `ENABLE_DEV_TOOLS=1`; in production that flag has no effect and `/dev` is a 404 unless `DEV_TOOLS_PASSWORD` is set in `.env.production`, which puts every `/dev` page behind `/dev/unlock` with a signed HttpOnly `pq_dev` cookie via `src/dev/access.ts` and `guard.ts`; never commit the password): the shared core lives in `src/dev/` (adapter runner, `fetch` bridge, UI kit, `AdapterBench`); each game keeps only its own bench, bots, and default settings in `src/games/<game>/dev/` and is registered in `src/games/dev-games.ts` + `dev-benches.tsx`. A new online game gets a sandbox by supplying its adapter, screen, valid settings, and optional bots to `AdapterBench`. A game may also pass `scenarios` (`DevScenario`, kept in its `dev/scenarios.ts`): one-click situations built from a fresh round that only move real cards, switch "Lihat sebagai" to the relevant seat, and undo with "Mundur" (Flip 7 and Exploding Cat have them). Platform code must not import a game's rules; only the registry files in `src/games/` do.
- Nine Lives (`nine-lives`, playable from the catalog as an Online Room MVP: phase 1 done, i.e. the 91-card master data `deck.ts`, theme tokens `theme.ts`, rules text `rules.ts`, and the pure engine `engine/engine.ts` with chess clock, steals, and Vitest; phase 2 platform changes done in `202612050001_nine_lives_platform.sql`; phase 3 adapter `server/online.ts` and the `/dev/nine-lives` bench done; MVP screens done: setup `/games/nine-lives`, lobby clock editor, phone controller with the half-screen table sheet and Curi 9 modal, optional TV at `/games/nine-lives/tv` whose waiting lobby (`ui/tv-lobby.tsx`) is the shared `TvWaitingLobby` in its bright colours with each seat in the player's card colour; SFX, card plotting, and the release checks remain): spec bundle in `src/games/nine-lives/docs/` (start with its `README.md`; all ten decisions K1-K10 are settled there; TV is optional with a half-screen table sheet on phones). Platform support it relies on: rooms store a per-game minimum (`game_rooms.min_players` from `OnlineGameServer.minPlayers`, 2 for Nine Lives, older rooms 3; `max_players` may now be 2-16), and room-scoped member colors (`room_members.color`, unique among active members, `set_member_color`, `POST /api/rooms/<code>/color`) offered by a game through `OnlineGameServer.memberColors` (new members get the first free one); the lobby shows a picker when the game module also supplies `memberColorOptions` (labels and hex), and `RoundMember.color` carries the color into the round. A game that sets `OnlineGameServer.usesPresence` gets `{ lastSeenAt }` (each active member's last heartbeat) as the third `advance` argument from the view route, so it can act on a player who went offline on their turn (Nine Lives K6: 45 s unseen, counted from the later of turn start and last heartbeat; the phone keeps a Screen Wake Lock during a round so a TV-watching player's phone keeps its heartbeat). Other games skip that query. Every game seats the players in a fresh random order (`randomSeatOrder` in the engine, applied by the adapter's `createRound`; not the lobby order), so the first turn and the turn order change from game to game, rematches included. The chess-style per-player clock (3 minutes by default, host-configurable, running only on that player's turn) lives in the engine. Host modes: "Santai" (the default: `playerSeconds: 0`, no clock; `public.untimed`, no deadline, clocks hidden in the UI; the 45 s offline rule still applies) or "Rapid" (3 minutes per player) and other lengths of 1–10 minutes. Card actions are named in Indonesian everywhere (REVERSE, SKIP, CURI 9, SET KE 0/9; "Siaga Curi 9"), and piles are "Deck" and "Pot". While a TV is connected the phone is only a controller (task 4.8): hand, own points, the "GILIRAN KAMU" banner, Aturan, the Curi 9 picker, the final screen, and one line about you during a bust (`controllerNote`); the table box, "Lihat Meja", other players' scores, the effect burst, and the loot scene stay on the TV, and the full phone view returns when the TV drops. The phone controller (`ui/online-game.tsx`, `ui/phone-parts.tsx`) has three tiers (nav with a host-only menu holding the two-step "Ulang game", room sub-header, utility bar), a table box with one total circle, the play-order flow and the last card played, and a hand fan whose selected card shows its action and the resulting total ("Total jadi 8", or "meledak") in the tray, also while a TV is connected; on your turn a card can also be dragged up onto a drop zone to play it (the zone shows the table total, and "total → result" while dragging, so a phone with a TV still sees the total on its own turn; the zone sits in the middle of the phone while a TV is connected and appears over the table while dragging without one; tap-to-select and "Mainkan Kartu" stay as the alternative); card numbers are sans-serif with tabular-nums. The Skip card is drawn with a fast-forward icon (`SkipIcon`, like `ReverseIcon`); the engine records each Skip/Reverse in `public.lastEffect` (`seq`, who skipped whom, new direction) and `EffectBurst` (`ui/fx.tsx`) shows it once as a big centered "SKIP!" / "REVERSE!" on phones and TV. On each bust `LootScene` plays the transfer in the middle of the screen (the robbed player and the Pot on top, chips drawn into the receiver, the gain counting up; Web Animations API), `PlayDrawFlight` flies played and drawn cards on the TV (targets `data-nl-player` / `data-nl-pot` / `data-nl-deck`), and scores roll with `TweenNumber`. A REVERSE holds the next turn for `REVERSE_HOLD_MS` (2.3 s, at least as long as its sound) by starting it in the future (`clockStartedAt`, `turnHeld`): plays are rejected, the chess clock and the 45 s offline rule start when the hold ends, SKIP has no hold, and the Nine Lives TV also follows the room's SSE stream. Sound effects (no words) are ElevenLabs Sound Effects files committed in `public/audio/nine-lives/sfx/` (prompts in `src/games/nine-lives/sfx/sfx-pack.json`, `npm run sfx:generate`); `ui/sfx.ts` plays them with Web Audio and falls back to short synthesized tones when a file is missing, `ui/table-sounds.ts` maps table changes to sounds with one table speaker per room (the TV; without a TV, the host phone), while every phone plays only its own sounds (select tap, your turn, your draw, gain, robbed, with a short vibration), and both screens have a mute toggle (browsers need a tap first). The engine keeps a public per-player track record (`public.stats`: busts, best bust streak, biggest single haul, points stolen); at `GAME_OVER` the TV shows a leaderboard (`ui/final.tsx`) and both screens list each player's track record. The host can restart a running game with the host-only intent `restart-game` ("Ulang game" in the HUD): it ends the round with `endReason: "host-restart"`, no winners and no points, and everyone returns to the lobby through the normal rematch flow to change the mode and start again. Cards are named SKIP and REVERSE (other actions stay Indonesian), the bust pause is 7 s (`BUST_ANIMATION_MS`) with a countdown bar, and the `/dev` bench shows a score log (`AdapterBench` `describe`, `dev/score-log.ts`: cards, Curi 9 armed/expired, who picked or was auto-picked after 10 s, points moved). The Nine Lives bench autoplays (`autoStart`, `loop` props of `AdapterBench`). In the bench each device frame (`DevStage`, `.dev-frame`) is its own screen: `contain: paint` keeps a game's fixed overlays (bursts, scenes, sheets) inside the phone or TV frame, and the frame is a size container, so the Nine Lives TV, sized in container units (`cqh`/`cqw`, which fall back to the viewport outside the bench), always fits one frame without scrolling; a game root sized to the window (`min-height: 100dvh`) fills the frame instead, so the phone frame only scrolls when its content is taller. Like the other games it must ship with a `/dev` sandbox bench (`AdapterBench`, bots, `now` taken from the intent context so pause/step-back work). Its catalog card opens the setup page (`GameModule.comingSoon` is off).
- Flip 7: Vengeance (`flip-7-vengeance`, playable from the catalog, `comingSoon` off): 2-12 players; spec bundle in `src/games/flip-7-vengeance/docs/` (start with its `README.md`; the five open rule questions F1-F5 are settled there). The 108-card deck (`deck.ts`, shuffled over PCG32), Standard/Brutal rules (`rules.ts`), and the engine (`engine/engine.ts`: Negative Modifiers, all five Action cards, the Flip Four deferred queue that cancels any card still queued once the round should already end, Just One More chaining, Sudden Death narrowed to the originally tied players) have Vitest coverage, including a 108-card conservation test. `server/online.ts` wires every intent (`hit`/`stay`/`pick-target-player`/`pick-target-card`/`choose-flip7-bonus`/`next-round`/`restart-game`), seats round 1 in a random order, and syncs `alive: true` for every player (`apply_game_action` needs it); rooms use the per-game `min_players` from Nine Lives' migration and `202612230001_flip_7_vengeance.sql` allows the `game_key`. Steal and Swap move any face-up card, a Number or a Negative Modifier (a number can be swapped for a modifier; holding only a modifier makes a player a valid target; a moved modifier joins the receiver's modifiers and never busts, a moved number follows the draw rules; BUST players stay excluded). STAY needs a number card (and no Zero): a turn without a number card, or with The Zero, HITs by itself about 1.2 s in (`autoHitAt` in `motion.ts`, applied by `advance()` without presence data; it waits for any animation, bust reveal included; each phone requests the view at the due time because only the view route advances), and this applies on every such turn (again after the cards are stolen or discarded, and after The Zero arrives by Steal or Swap) until the player busts or reaches Flip 7, never while a pick is pending; on a Zero turn the phone disables HIT and STAY and says the HIT is automatic. It also sets `usesPresence` (45 s unseen on your own turn or pick, same as Nine Lives, counted from the later of `actorSince` and the last heartbeat; `actorSince` changes only when the responsible player does): the offline player is auto-resolved (STAY, or HIT while STAY is not allowed; the first valid target, preferring themselves; the "self" Flip 7 bonus). Animation: the engine logs every card move of each operation in `public.events` (last 4 operations; `deck`/`discard`/player id as `from`/`to`, `bust` and `together` flags; only cards already drawn, so the draw pile order stays in the secret state), the adapter stamps `startAt` 300 ms ahead, and screens correct to the server clock with `serverNow` (a screen that hears more than 250 ms late plays from then; one more than 2 s past the end skips). `ui/staging.ts` (pure) turns the log into pictures and `ui/use-staged-table.ts` plays them on phone and TV: the table stays as it was while a card flies, a visible deck and discard pile (`TablePiles`, `ui/table-motion.tsx`) give the direction, and controls wait until the screen has caught up. A BUST (also from Flip Four, Just One More, Steal, Swap, or the one that ends the round) shows the drawn card open beside its highlighted duplicate for 1.5 s, then the row closes with the stamp and sound, and only then the score drops; `prefers-reduced-motion` keeps the timing without flights or flips. Card flights use `src/components/ui/flight.ts`, shared with Nine Lives. Setup page `/games/flip-7-vengeance` (a promotional landing page with its own fixed cream/navy palette and the room form as a section; `docs/03` §2c), lobby settings (target score, Brutal Mode), a host "Kembali ke lobi" that ends the round (`restart-game`, no winner) and takes every phone to the lobby, a phone controller with one row per player (two columns from four players, three from seven, an opened pick row spanning both; Action cards and unplaced Negative Modifiers lie in their holder's row, `heldOf`/`moveHeld` in `motion.ts`, and a used Action card is logged to the discard pile so it flies there; live score per row; with a TV connected the phone shows only your own row; tapping a player on the table opens their row, cards and all, in a modal (with a TV the modal lists the players first); Swap's first card closes it so the second player is tapped next; a row the server already fixed opens by itself and can be put away with "Lihat meja" and reopened with "Pilih sasaran"; there is no confirmation: one tap on a card, or on the row's button for a card-less action, sends the whole choice as one `pick-targets` intent (ordered player/card picks, applied all or nothing by the adapter; the single-step intents stay for bots and `/dev`), so Swap stays changeable until its last tap; `RISIKO BUST` labels on the cards; HIT and STAY stick to the bottom; without a TV the phone scrolls the row being dealt into view), and an optional TV at `/games/flip-7-vengeance/tv` with a 2x2/3x2/4x2 grid, poker-ratio overlapping card stacks (faces for TV and phone come from `ui/card-face.tsx`, styled per `docs/03` §2b), and a Last Action Banner, all in the `/dev/flip-7-vengeance` sandbox too. The SFX set (`draw`, `play`, `stay`, `bust`, `flip7`, `unlucky7`, `steal-swap`, `turn`, `brutal-strike`) is generated in `public/audio/flip-7-vengeance/sfx/` from `sfx/sfx-pack.json` with `npm run sfx:generate:flip7`; `ui/table-sounds.ts` sounds each card as it moves (`moveCues`, so every draw sounds) and each table change (`soundsFor`); a draw and a BUST sound on every phone, the other table sounds on the one speaker, and the lobby fetches the sounds and font ahead (`GameModule.preload`, which the lobby calls for any game that has it).
- Exploding Cat (`exploding-cat`, Online Room only, no TV, playable from the catalog; setup page `ui/setup.tsx` on the shared landing skeleton; phone screens in `ui/`: pure decisions in `ui/draft.ts` and `ui/screen.ts`, only one sheet at a time with anything on a clock first; a modal opens only for a play that needs a target or choice, targets confirmed before sending (K5), and every other card is played by dragging it onto the drop zone above the hand (the only place a drag plays) or double tapping it (the tray button is the keyboard way; a drag or double tap is ignored when the phase, the awaited player, the play, or its Nope count or the turns owed changed under it, `gestureKey`); Nope is one inline button above the hand; the hand is a fan that always fits, two overlapping rows from 12 cards (`handLayout`), with a corner icon on every card and names only where uncovered, can be hidden (the received-card notice then does not name the card), and keeps a client-only display order in `sessionStorage` (new cards slip in at random, a drag within the hand reorders, a lift above it plays); a danger meter shows the percentage only (`bombsInPile` over the draw pile, public facts); eliminated players leave the player list, which has a turn-direction arrow (`TurnArrow`, `ui/table-bits.tsx`); more than one owed turn burns as an escalating fire with the count; a steal is picked from face-down backs (the victim is told what was taken, from `view.lost`); Defuse reinsert uses preset buttons and a stepper (`ui/reinsert.tsx`, no slider); Armageddon is animated for everyone (`ui/duel.tsx`: a charm shows its face only where the view or `public.lastDuel` names it); own synthesized sounds in `ui/sfx.ts`, except the draw, which is Flip 7's file in `public/audio/exploding-cat/sfx/`): docs in `src/games/exploding-cat/docs/`, pure engine in `engine/`, adapter `server/online.ts`. The whole engine state is secret state; `view` hands a phone only its own hand, peek, unfinished play, held card, and the latest card that reached it (`secret.received`: drawn, given, stolen, or taken from the discard pile; only while still held) (types in `contract.ts`). Every intent carries an `actionId` (applied once per player); A pair steal is a face-down pick: the victim's hand is reshuffled in the secret state, phase "pick" waits for the thief's `pick-card` position (timeout or offline = random), and `view.pick` gives only the thief the count and `charmAt` (the gold charm's back differs). The victim of a pair, triple, or Favor is told privately which card left (`secret.lost`, `view.lost`); `public.lastDuel.swapped` lets screens animate Armageddon. Only `nope` sets `retryOnConflict`, and it names the play and Nope count it answers, so a late reply is refused. Bots (`bot.ts`, named after scientists, "Bot Arrhenius" to "Bot Zeeman") decide from their own seat's view: they re-read the public log to suspect a reinserted bomb at the top or bottom until a draw or shuffle, hide a defused bomb below their own remaining turns, and set Alter the Future traps only when they can escape. `public.log` is the public game log (`log.ts` renders it): no hidden card and no draw pile position. Randomness is Web Crypto (the adapter also runs in `/dev/exploding-cat`). Look: "Bold & Modern" (`docs/DESIGN.md`), tokens `--ek-*` in `ui/exploding-cat.css`, self-hosted Space Grotesk and Inter; unlike the other games its screens, lobby skin, landing page, and catalog card body follow the site theme (light and dark). The Imploding pack is a lobby toggle `imploding` (default and absent mean off; `docs/REQUIREMENTS.md`), not an edition: Original (then 2-6) or Party Pack, never Good vs Evil; one Defuse each with none in the pile; the Imploding Cat (own `faceUp` flag on the card) is reinserted face up on its first draw through the `reinsert` phase (danger source `bomb`, told apart by the card type) and eliminates with no Defuse or Nope when drawn again; Reverse flips `public.direction` (`seatAfter`); the only public facts about its place are `implodingFaceUp` and `implodingOnTop` (`syncTable`); the meter and the bot share the counting in `rules.ts` (`bombsInPile`, `drawRisk`).
- Computer players: a game that sets `OnlineGameServer.supportsBots` lets the host add and remove bots in the lobby (`POST`/`DELETE /api/rooms/<code>/bots`, host only, lobby or finished room; `add_bot`/`remove_bot` in `202612240001_room_bots.sql`). A bot is a normal member with its own guest row, a seat, and `room_members.is_bot`: always ready and online, never host (a room with only bots is abandoned), and it does not hold a finished room back from the lobby. `RoundMember.isBot` reaches the adapter, which must play bot turns itself from `advance`. Each game names its bots (`botNames`, next free in order: Flip 7 Greek figures from Bot Apollo to Bot Morpheus, Nine Lives the NATO one; a game with seat colours gives a bot the first free one). Nine Lives bots (`src/games/nine-lives/bot.ts`) see only their own hand and the public table: the safe card that leaves the next player least room, else the lowest; Curi 9 robs the most points; same 1.5 s pace, waiting out a REVERSE hold (`202612240002_bot_revive_color.sql` keeps a returning bot from bringing a taken colour). Flip 7: `bot.ts` decides from face-up information (never the draw pile order), weighing the bust chance with one of three styles dealt at random per game (`botStyle`: aman, greedy, pemburu); with a Swap it moves a duplicate number to BUST rivals, two at once when it can, without busting itself. A bot also remembers who last put a Negative Modifier on it (`lastAttackerId`) and, 60% of the time (`RETALIATE_CHANCE`), goes after that player on its next attack. `botTurnAt` in `motion.ts` gives it 1.5 s and waits for animations, and phones request the view at that moment (`serverTurnAt`), so a round with only bots left to act needs one phone awake.
- Werewolf type: Pirata One (self-hosted `public/fonts/pirata-one-latin.woff2`, OFL, declared in `ui/werewolf.css`) for titles, names, role names, and large labels (every button uses the sans) (`--ww-display`, one weight, at least 18px); sentences, room codes, timers, inputs, and small text use the sans (`--ww-sans`). No serif on any Werewolf screen; the rules stay scoped to `.werewolf-theme` / `.ww-setup` / `.ww-tv`.
- Werewolf specs live in `src/games/werewolf/docs/` (start with its `README.md`). They are adapted to this platform's stack; where they conflict with this file, this file wins.

## Game Rules

Implement one original Undercover game with configurable player counts and word categories. The selected voting tie rule is one revote among tied players; a second tie ends that voting without elimination and starts a new clue round. Mr. White wins immediately by correctly guessing the Civilian word after elimination. Civilians win when no Undercover or Mr. White remains; Undercover wins when its living count is at least the living Civilian count. Mr. White does not count as an Undercover for that threshold. With no Undercover left, Mr. White also wins as soon as the living Civilians are no more than Mr. White (one against one), because a two-player vote can only tie and would otherwise repeat forever.

For Pass-and-Play, clue, discussion, and voting happen verbally offline. Use one maximum-three-minute clue-round timer, store no clue turns/content or votes, and let players confirm the eliminated player in the app. Online Room retains turn-based clues and in-app voting/revote; clues are spoken freely, so the clue phase is one constant server-deadline window shown on every phone (no per-player turn; living players other than the host can ask for early voting with `request-vote` and a strict majority of all living players opens voting at once; the host may always skip straight to voting with `end-clue`, a veto over the wait; players can open "Lihat kata saya" at any time after the reveal). The host picks its length (`clueMinutes`: 1, 3, or 5; default 3). Each clue round names who speaks first (`first-player.ts`, Room Opener Bag): every player of the room opens once before anyone repeats, across games, never twice in a row with 3+, whatever their role; only that first player is picked, the table then goes clockwise, and a popup on both Online Room and Pass-and-Play announces it. The bag lives in server memory (no migration; the browser tab for Pass-and-Play), so a restart or a second instance forgets who already opened. There is exactly one window per round (`cluePassesForRound` = 1) and it is never restarted: expiry is advanced server-side by `endClueWindow`, which goes straight to voting. Online rooms keep a per-room scoreboard (winning Civilians +1 each, winning Undercover +2 each, a winning Mr. White +3) via `OnlineGameServer.roundPoints`. The private Pass-and-Play reveal shows the word without a role label (Mr. White has no word, so that card reads "Kamu adalah Mr. White!" by design); reveal roles only when the game is finished (except the Mr. White guess mechanic after elimination).

The game should support:
- Civilian players sharing one secret word.
- Undercover players receiving a different but related word.
- An optional Mr. White role, if included in the implemented rules.
- Private word reveal.
- Player clue turns.
- Voting and elimination.
- Role-specific victory conditions.
- Round progression and game-over results.
- Rematch (a new round from the lobby: a finished room only reopens as a lobby once every member who is still online (seen within 30 s) is back via `return_to_lobby`, or the host forces it).

Keep the role distribution and victory conditions in one authoritative rules module. Document all implemented rules and edge cases.

## Multiplayer Security

- Authenticate online guests with the server-issued `pq_guest` cookie (HttpOnly, HMAC-SHA256 signed with `GUEST_SESSION_SECRET`, 30-day max age) backed by a `guest_users` row.
- Derive the acting user only from the verified cookie; never accept a browser-supplied user id or full game state.
- Validate room membership, phase, turn, and permitted actions on the server.
- Keep private words in server-controlled private state.
- Return only the information authorized for the requesting player.
- Never send private words through NOTIFY or the SSE stream.
- Database access goes through server-only modules (`src/lib/db`, `src/lib/rooms`). The browser never connects to PostgreSQL; `DATABASE_URL` and `GUEST_SESSION_SECRET` stay server-only.
- Migrations revoke `PUBLIC` privileges on tables and functions. Mutations run through PL/pgSQL functions that lock rows and re-validate host, membership, phase, and player counts.
- Verify the guest cookie and active membership before reading private state or running a mutation.
- The session view returns one player's private assignment; reveal all assignments only after the engine ends the game. NOTIFY/SSE events carry only the room id as an invalidation signal.
- Compare `expectedVersion` while locking the session row before persisting a server-computed public state.
- Persist the spoken-clue deadline in public session state, create it from server time, and advance expired turns through the same version-checked RPC. The browser timer displays the remaining server deadline; refreshing must not restart it.
- Preserve active membership during a running round so a transient disconnect can reconnect without stranding a turn; explicit leave is allowed from the lobby or after the round finishes.
- Security response headers (CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `poweredByHeader: false`) are set centrally in `next.config.ts`. Room join (`POST /api/rooms/join`) is rate-limited both per authenticated guest and per client IP; minting a brand-new guest session (`POST /api/guest/session`) is separately rate-limited per client IP, so it cannot be used to reset the per-guest join limit (`src/lib/rate-limit.ts`'s `clientIpFromHeaders` reads the last `X-Forwarded-For` entry, which is the one our own reverse proxy sets from the real connection, not a client-controlled entry before it; deliberately not `X-Real-IP`, since that header is only trustworthy once a proxy is confirmed to overwrite it). `/dev`'s unlock attempts are rate-limited the same way; `ENABLE_DEV_TOOLS=1` has no effect in production. TV pairing (`POST /api/tv/link/claim` and `/redeem`) is rate-limited per guest, per IP, per guessed code, and by a server-wide budget of failed claims (closes the "spread guesses across many guests/IPs" loophole a per-key limiter alone can't). Werewolf's TTS routes (narrator + pilot) share a `TTS_DAILY_BUDGET`-configurable daily call budget on top of their per-room/per-guest/per-IP limits; on exhaustion they return their existing fallback response so the game keeps working.

## Ponytail and RTK

Before using Ponytail or RTK:
1. Check whether the tools are installed and available in the current environment.
2. Inspect their current documentation and repository instructions.
3. Use them only when compatible with the task and environment.
4. Do not assume local tool installations are available in cloud sessions.
5. Do not install extra tooling automatically without a clear need.

RTK may be used to reduce noisy terminal output when available. If unavailable, use ordinary shell commands with focused output. Ponytail (`/ponytail <level>`) may be used to keep task structure and memory short when available.

`STATUS.md`, where present, is a living handoff note used elsewhere in this repo's workflow (last updated, current focus, recent changes, next action); update it briefly after a significant subtask if it exists, alongside — not instead of — the documentation updates in this file.

Do not use the Agency Agents repository or introduce multi-agent orchestration frameworks for this MVP. The four Claude Code subagents below and the pstack principles above are allowed.

## Model routing (who cooks what)

Subagents live in `.claude/agents/`; each pins its own model and effort in frontmatter.
- Search, lookups, renames, boilerplate → `code-searcher` subagent (Haiku 5.5, low).
- Build a planned feature → `implementer` subagent (Sonnet 5.5, medium).
- Tests → `test-runner` subagent (Sonnet 5.5, low).
- UI, auth/guest sessions, hard bugs → the main session on Opus 5.5 (xhigh for auth; max only when stuck).
- Plans and security audits → Fable 5.2 (`/model fable`; high, xhigh for audits).
- Code review → `reviewer` subagent (Opus 5.5, high) before every merge. Never review with the model that wrote the code.

## Agent workflow (main session as orchestrator, and every subagent)

1. Start: `graphify update .`, so the graph matches the branch that is checked out. Then read context with `graphify query`, `def`, `callers`, or `outline` before any grep or file read.
2. Put the same graphify rule in every subagent prompt that explores or changes code.
3. After code changes: `graphify update .` again. The orchestrator runs it once more after the last subagent finishes, and again after switching branches.

## pstack (engineering principles for the orchestrator and subagents)

The [pstack](https://github.com/cursor/plugins/tree/main/pstack) plugin is enabled for this project in `.claude/settings.json` (by hand: `claude plugin install pstack@cursor-plugins --scope project`). Its principle skills cannot be auto-invoked, so read `skills/<name>/SKILL.md` under `~/.claude/plugins/cache/cursor-plugins/pstack/<version>/` and follow it. Each file in `.claude/agents/` names its own set; the orchestrator applies `principle-laziness-protocol`, `principle-prove-it-works`, and `principle-guard-the-context-window`.

This file wins over pstack wherever they differ:
- Model routing below replaces pstack's model defaults.
- Ask before commit, push, or any destructive action; `principle-never-block-on-the-human` and the autopilot or shipping playbooks do not override that.
- Run `poteto-mode`, `arena`, `swarm`, `interrogate`, or autopilot only when the user asks, because they spawn many agents.

## Testing

Use the existing unit test runner or the smallest built-in-compatible option already available in the repository. This empty project uses Vitest as its single unit-test runner.

Prioritize tests for:
- Role distribution.
- Word assignment and privacy.
- Valid and invalid game actions.
- Voting and elimination.
- Victory conditions.
- Invalid phase transitions.
- Unauthorized player actions.
- State version conflicts in online mode.

Do not add Playwright, pgTAP, or another testing framework unless explicitly requested or technically necessary.

Run relevant unit tests, lint, type checking, production build, and Docker checks where supported by the project. Run Node and application dependencies in Docker; do not require local host Node/npm installations.

Never claim tests passed unless they were actually executed.

## Docker and Deployment

- Maintain a working Dockerfile and Docker Compose configuration for local development.
- Compose runs PostgreSQL (host loopback `POSTGRES_PORT`, default 5432) as the Online Room backend; `web` waits for it, runs `npm run db:migrate`, then starts Next.js.
- Keep secrets in environment variables.
- Provide `.env.example` containing variable names and safe placeholders only.
- Document local Docker setup and PostgreSQL configuration.
- Pass `DATABASE_URL` and `GUEST_SESSION_SECRET` as runtime environment values only, never as Docker build arguments.
- Migrations live in `db/migrations/` and are applied by `scripts/migrate.mjs` (one transaction per file, tracked in `schema_migrations`). `202611220001_initial_undercover.sql` defines 12-hour room expiry and `cleanup_expired_rooms()` (extended by `202611250003` to also drop finished/abandoned rooms idle for 1 hour; `compose.prod.yaml` runs it every 10 minutes in the `cleanup` service); `202611230001_multi_game_rooms.sql` adds multi-game rooms (up to 16 players), lobby settings, presence, and secret-state persistence. `202612050001_nine_lives_platform.sql` adds `nine-lives`, `game_rooms.min_players`, and room-scoped `room_members.color`. `202611260002` extends it to delete guests with their rooms (never a member or host of a surviving room, never one seen in the last 5 minutes; idle guests with no room go after 1 hour); a deleted guest with a valid cookie gets the same id back from `POST /api/guest/session`.
- `LISTEN/NOTIFY` needs a direct or session-pooled connection; with transaction pooling, clients fall back to polling.
- Ensure the application can also be deployed to Vercel.
- Production on a VPS (Hostinger) uses `compose.prod.yaml` (Postgres, one-shot `migrate` from the `runner` image, `web` on `127.0.0.1:3005`; HTTPS terminates in the host Nginx) with secrets in `.env.production` only; see `deploy/HOSTINGER.md`. `.github/workflows/deploy.yml` verifies every push to `main` and, when `DEPLOY_ENABLED=true`, deploys that exact commit over SSH (pinned host key; app secrets never leave the VPS).
- Do not claim deployment is complete without verifying it.

## Documentation Maintenance

Whenever a feature is completed, a bug is fixed, or a significant architectural decision changes:

1. Update `AGENTS.md` if the project-wide instructions or architecture have changed.
2. Update the README if setup, commands, configuration, game rules, or deployment steps have changed.
3. Keep documentation concise and consistent with the actual implementation.

Do not mark a task complete while relevant tests are failing or required documentation is outdated.

## Token Efficiency

- Inspect only files relevant to the current task.
- Avoid repeatedly reading unchanged files.
- Use concise terminal output.
- Do not generate lengthy reports unless requested.
- Work in small, verifiable milestones.
- Report changed files, tests executed, results, and unresolved issues concisely.

## Definition of Done

A task is complete only when:
- The requested behavior is implemented.
- Relevant unit tests pass.
- Type checking and production build pass where supported.
- Security and privacy requirements remain satisfied.
- Relevant documentation is updated.
- Remaining limitations are explicitly reported.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

# graphify
- **graphify** (`.claude/skills/graphify/SKILL.md`) - any input to knowledge graph. Trigger: `/graphify`
When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
