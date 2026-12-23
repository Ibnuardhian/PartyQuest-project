# 04 — Arsitektur dan Integrasi Platform PartyQuest

Menggantikan asumsi PRD tentang kanal real-time dan route sendiri. Perilaku di file 01–03 tetap sama; hanya cara menjalankannya yang mengikuti platform. Jika bentrok dengan `AGENTS.md`, `AGENTS.md` yang menang.

## 1. Tempat game berjalan

Satu mode: **Online Room** (PostgreSQL). Tangan pemain rahasia sehingga game kartu ini tidak punya mode satu perangkat.

## 2. Tata letak folder (rencana, belum dibuat)

```
src/games/nine-lives/
  contract.ts            # tipe: kartu, fase, state, intent, settings
  deck.ts                # master data 91 kartu + validasi (91 = 43+17+13+10+8)
  engine/                # engine murni (tanpa React/DB/jaringan) + *.test.ts
  server/online.ts       # adapter OnlineGameServer (settings schema, intents, view, publicView, advance, roundPoints)
  ui/                    # layar HP, layar TV, modal aturan, tema (CSS)
  dev/                   # bench sandbox: bots + settings default untuk AdapterBench
  voice/ atau sfx/       # SFX statis (public/audio/nine-lives/)
  docs/
  index.ts               # GameModule
```

Pendaftaran: `src/games/registry.ts` (UI), `src/games/online-registry.ts` (adapter), `src/games/dev-games.ts` + `dev-benches.tsx` (sandbox `/dev`). Platform tidak boleh mengimpor aturan game; hanya file registri.

## 3. Bentuk state

- **Publik** (juga untuk TV): `clocks` (sisa milidetik tiap pemain, pemain yang jamnya berjalan, dan `clockStartedAt`), `phase` (`LOBBY`, `PLAYING`, `SUPER_STEAL_SELECT`, `BUST_ANIMATION`, `GAME_OVER`), `players` (nama, warna, kursi, `handCount`, `scoreCount`, terhubung), `currentTurnIndex`, `direction`, `currentTotal`, `drawPileCount`, `initialDrawPileCount`, `cardsPlayedFromDeck`, `discardPileCount`, `topDiscardCard`, `activeSuperStealByPlayerId`, `lastPlayedByPlayerId`, `bustPlayerId`, `phaseDeadlineAt`.
- **Rahasia server:** urutan Draw Pile, isi Discard Pile, tangan tiap pemain, isi Tumpukan Poin (id kartu).
- **View pemain:** tangan sendiri + state publik. Pratinjau "Total akan menjadi X" dihitung dari tangan sendiri; tidak perlu info rahasia lain.
- **Public view TV:** hanya state publik.

## 4. Intent dan fase

| Intent | Siapa | Syarat |
| --- | --- | --- |
| `play-card { cardId }` | Pemain giliran aktif | Fase `PLAYING`, kartu ada di tangannya |
| `pick-steal-target { playerId }` | Pemilik Curi 9 | Fase `SUPER_STEAL_SELECT`, target bukan diri sendiri dan punya poin |
| `start` | Host | Lobi, minimal 2 pemain siap |
| `return-to-lobby` | Pemain | Aturan rematch platform |
| `restart-game` | Host | Menghentikan permainan berjalan tanpa pemenang (`host-restart`); semua kembali ke lobi |

`advance` (server, berbasis deadline). **Jam catur:** server menyimpan sisa waktu tiap pemain dan kapan jam pemain aktif mulai berjalan; deadline giliran = sekarang + sisa waktu pemain itu. Saat `play-card` diterima, sisa waktu dikurangi dan jam berhenti. Browser hanya menampilkan hitung mundur dari deadline server; refresh tidak mengulang jam. Waktu habis mengikuti keputusan K6. Fase lain yang diatur `advance`: `SUPER_STEAL_SELECT` selesai 10 detik (pilih lawan dengan poin terbanyak, seri → acak), `BUST_ANIMATION` selesai otomatis, dan giliran yang jamnya habis (K6). Intent yang kompatibel urutan boleh `retryOnConflict`; `play-card` tidak boleh (urutan penting).

## 5. Realtime, privasi, dan keamanan

- SSE hanya membawa id room sebagai sinyal; view diambil ulang per pemain.
- Pengguna dikenali dari cookie `pq_guest`; browser tidak pernah mengirim id pemain atau state.
- Setiap intent divalidasi server: keanggotaan, fase, giliran, kepemilikan kartu, target sah.
- Tidak ada kartu pemain lain di respons mana pun sebelum `GAME_OVER` (hanya jumlah).

## 6. Perubahan platform yang dibutuhkan

1. **Migrasi** `game_key` mengizinkan `nine-lives`.
2. **Minimal pemain per game (diputuskan K1: 2 pemain).** Constraint `max_players between 3 and 16` dan `seat_no` perlu diubah per game: Nine Lives min 2, Werewolf tetap 3, Undercover tetap. Lihat `create_room` dan `GameModule`; jangan mengubah perilaku game lain.
3. **Pilihan warna pemain (8 warna, K2)**: simpan per room, tidak ada duplikat. Boleh sebagai pengaturan pemain room-scoped.
4. **Settings lobi game:** `playerSeconds` (total waktu bermain per pemain, bawaan 180 detik, host dapat mengubah; sama untuk semua pemain). Tidak ada `deckMode` (Mode Cepat ditunda). Memakai `RoomSettingsEditor` dan `PATCH /api/rooms/[code]/settings`.
5. **Scoreboard:** `roundPoints` (K7).
6. **Katalog:** kartu `nine-lives` lewat `GameCatalogCard` dengan artwork CSS/SVG (3 kartu kipas + lencana `BATAS: 9`). Status tetap "Segera hadir" sampai MVP lolos.
7. **SFX:** satu perangkat pemutar (TV, atau HP Host) mengikuti pola narrator Werewolf. Tidak ada generator TTS; berkas SFX statis.

## 7. Kesamaan dengan game yang sudah ada (termasuk `/dev`)

Perilaku pengkodean mengikuti Undercover dan Werewolf:

1. Satu adapter `OnlineGameServer` (`server/online.ts`) yang sama dipakai produksi dan sandbox `/dev`. Tidak ada tiruan aturan di sandbox.
2. Semua logika waktu memakai `now` dari konteks intent (`{ userId, isHost, now, onlineUserIds }`), bukan `Date.now()`, supaya tombol **Jeda waktu** dan **Mundur 1/5 langkah** di sandbox mengendalikan jam catur dan timer Curi 9.
3. Pendaftaran: `registry.ts`, `online-registry.ts`, `dev-games.ts`, `dev-benches.tsx`.
4. Folder `dev/` berisi `bots.ts` (pemain pengganti), `nine-lives-bench.tsx` (membungkus `AdapterBench` dengan judul, adapter, layar HP, bot, dan settings default), serta tes. Layar TV menerima prop `dev` seperti Werewolf.
5. Bot minimal: pemain aman (kartu terendah yang tidak meledak), pemain nekat (acak), dan pemain yang sengaja membuat meledak, agar jalur Curi 9 dan Juara Bersama bisa dicoba cepat.
6. Opsional (seperti bench kustom Werewolf): panel **plot kartu** untuk mengatur tangan pemain, total meja, dan isi Draw Pile agar kasus ekstrem (total 9, Curi 9, Draw Pile habis) bisa dicoba langsung. Bench ini wajib memvalidasi plot terhadap dek 91 kartu.
7. `/dev` aktif di development (termasuk dengan `ENABLE_DEV_TOOLS=1`); di produksi flag itu tidak berpengaruh, hasilnya 404 kecuali `DEV_TOOLS_PASSWORD` diisi (di balik halaman password); platform tidak mengimpor aturan game.

## 8. Testing dan verifikasi

Vitest untuk engine (91 kartu, curian, kasus ekstrem), adapter (privasi, intent palsu, pemain bukan giliran), dan UI penting. Verifikasi dengan Docker: `docker compose run --rm web sh -c "npx tsc --noEmit && npx eslint . --quiet && npx vitest run"`.
