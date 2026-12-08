# 05 — Daftar Kerja Implementasi (adaptasi PartyQuest)

**Status: Fase 1, 2, dan 3 selesai; Fase 4 (UI) MVP selesai. Fase 5 (suara) dan 6 (rilis) belum. Kartu katalog sudah membuka halaman setup (status "Segera hadir" dicabut lebih awal atas permintaan, sebelum suara dan uji sesi 6.2).** Kerjakan berurutan. Tandai `[x]` setelah selesai dan terverifikasi (Vitest, typecheck, lint, build di Docker). Aturan dari file 01–03, arsitektur dari file 04. ID `TASK-x.y` menunjuk task di `source/TASKS_Nine_Lives_Indonesia.md` (24 task asli); task baru untuk platform diberi ID `P-x`.

## Fase 0: Keputusan (wajib sebelum coding)
- [x] **0.1** K1–K5 diputuskan (2 pemain, 8 warna, jam catur 3 menit per pemain, penerima rampasan = pemain terakhir bermain, Mode Cepat ditunda). Lihat `README.md` §5.
- [x] **0.1b** K6–K10 diputuskan (jam habis: kartu terendah, TV opsional dengan panel setengah layar di HP, +1 pemenang, kocok ke Draw Pile, timer Rampas 9 sendiri).
- [ ] **0.2** Setelah diputuskan, perbarui `02` §0 dan hapus baris yang sudah final.

## Fase 1: Master data dan engine murni (tanpa UI, tanpa DB)
- [x] **1.1** `contract.ts` dan `deck.ts`: 29 varian kartu, 91 kartu, label Indonesia, warna (TASK-1.2). Validasi otomatis: 91 = 43 + 17 + 13 + 10 + 8.
- [x] **1.2** Token tema dan konfigurasi tampilan (TASK-1.1, `theme.ts`), konten statis panduan aturan (TASK-1.3, `rules.ts`; komponen modalnya di 4.6).
- [x] **1.3** `engine/`: setup 2–8 pemain, kocok, bagi 4 + 4, Draw Pile, pencatat `Kartu ke-X dari Y` (TASK-2.1).
- [x] **1.4** Kalkulator total dan efek kartu (Reverse, Skip, Rampas 9, SET KE 0/9) (TASK-2.2).
- [x] **1.5** Meledak dan rampas poin: standar 4 kartu + Discard Pile; Rampas 9 hingga 9 kartu dari lawan pilihan; reset total dan pembuka babak baru (TASK-2.3).
- [x] **1.5b** Jam catur di engine: sisa waktu per pemain, berhenti saat kartu dimainkan, perilaku saat habis (K6), tes edge (giliran dilewati, Reverse, babak baru).
- [x] **1.6** Akhir permainan dan pemenang: Draw Pile habis, meledak atau tangan habis, Juara Bersama (TASK-2.4).
- [x] **1.7** Vitest untuk semua aturan di atas, termasuk edge case `02` §4 dan celah R1–R10 (TASK-7.1): total negatif, korban poin < 4 atau < 9, Skip dan Reverse pada 2 pemain, tangan habis.

**Catatan Fase 1** (keputusan saat implementasi, sudah diuji):
- Fase engine: `PLAYING`, `SUPER_STEAL_SELECT`, `BUST_ANIMATION`, `GAME_OVER`. `LOBBY` milik platform, jadi game dimulai di `PLAYING`.
- K6 "kartu terendah": diurutkan menurut angkanya, `SET KE 0` dihitung 0 dan `SET KE 9` dihitung 9; seri diurutkan menurut id kartu.
- K4: penerima rampasan adalah `lastPlayedByPlayerId`; bila itu pemain yang meledak sendiri (Skip pada 2 pemain), dipakai pemain lain terakhir yang bermain (`previousOtherPlayerId`), dan bila belum ada sama sekali, kursi sebelum pemain yang meledak.
- Rampas 9 tanpa lawan yang punya poin: tidak ada fase pilih target, pemiliknya tetap menyapu Tumpukan Buangan.
- Jeda setelah meledak 7 detik (`BUST_ANIMATION_MS`), lalu jam pemain yang meledak mulai berjalan. Selama memilih target Rampas 9 dan selama jeda, tidak ada jam yang berjalan.
- Waktu habis dikerjakan di deadline-nya sendiri (bukan waktu request), sehingga langkah yang tertunda diputar ulang berurutan. Kartu yang dikirim setelah jam habis ditolak.
- Pemain offline 45 detik (K6) dan pemain dikeluarkan (K9) ada di adapter (Fase 3.3), bukan di engine.

## Fase 2: Perluasan platform (file 04 §6)
- [x] **P-1** Migrasi: `game_key` mengizinkan `nine-lives`.
- [x] **P-2** Minimal pemain per game (Nine Lives 2) di constraint `max_players`/`seat_no`, `create_room`, dan `GameModule`; Werewolf (3) dan Undercover tidak berubah.
- [x] **P-3** Pilihan warna pemain per room (8 warna, tidak duplikat), untuk lobi dan TV.
- [x] **P-4** Tes DB untuk migrasi baru dan rute settings.

**Catatan Fase 2** (`db/migrations/202612050001_nine_lives_platform.sql`):
- `game_rooms.min_players` (2–`max_players`) diisi dari `OnlineGameServer.minPlayers` saat room dibuat; `assert_session_players` memakainya. Room lama dan pemanggil tanpa nilai tetap 3. Efek samping yang disengaja: room Werewolf baru kini menyimpan minimal 5 (sama dengan pengecekan server yang sudah ada), sehingga tombol Mulai di lobi juga menampilkan "BUTUH MINIMAL 5 PEMAIN".
- `room_members.color`: kunci warna huruf kecil, unik di antara anggota aktif room (indeks unik parsial); `set_member_color` hanya di lobi atau saat room selesai, hanya untuk anggota aktif, `null` menghapus warna. Warna yang tersedia ditentukan game lewat `OnlineGameServer.memberColors`; `POST /api/rooms/<kode>/color` menolak warna di luar palet itu. Pemain baru (host maupun yang bergabung) otomatis mendapat warna bebas pertama.
- Pemilih warna di lobi (tampilan) masuk tugas 4.2. Nine Lives belum bisa dibuat room-nya sampai adapter Fase 3 terdaftar.

## Fase 3: Adapter online
- [x] **3.1** `server/online.ts`: settings schema (`playerSeconds`, bawaan 180), `createRound`, intent `play-card`, `pick-steal-target`, `start`, `return-to-lobby`, `advance` untuk `SUPER_STEAL_SELECT`, `BUST_ANIMATION`, dan jam catur yang habis (TASK-3.1, 3.2).
- [x] **3.2** `view` per pemain (tangan sendiri) dan `publicView` untuk TV tanpa kartu rahasia (TASK-3.2).
- [x] **3.3** Reconnect lewat cookie tamu dan aturan pemain terputus/dikeluarkan (TASK-3.3).
- [x] **3.4** Daftar di `online-registry.ts`; tes adapter: privasi, aktor palsu, bukan giliran, kartu bukan miliknya, target tidak sah.
- [x] **3.5** `roundPoints` untuk scoreboard room.
- [x] **3.6** **Sandbox `/dev` sejak awal:** `dev/bots.ts`, `dev/nine-lives-bench.tsx` memakai `AdapterBench`, daftar di `dev-games.ts` dan `dev-benches.tsx`, tes `dev/*.test.ts`. Seluruh fase UI berikutnya dicoba lewat `/dev`. Adapter memakai `now` dari konteks (jeda dan mundur langkah harus bekerja).

**Catatan Fase 3** (`server/online.ts`, `dev/`):
- Intent hanya `play-card { cardId }` dan `pick-steal-target { targetPlayerId }`; `start` dan `return-to-lobby` memakai alur platform. Tidak ada `retryOnConflict` (urutan kartu penting).
- `players[].alive` selalu `true` di state tersimpan karena platform menyalinnya ke `room_members.is_alive`. Warna kursi diambil dari warna lobi (`RoundMember.color`); warna ganda atau tidak dikenal diganti warna bebas pertama.
- K6 offline: adapter memakai `usesPresence`, jadi route view mengirim `lastSeenAt` tiap anggota ke `advance`. Pemain giliran yang tidak terlihat selama 45 detik, dihitung dari waktu yang lebih akhir antara awal giliran dan detak terakhirnya, langsung dimainkan kartu terendah amannya (`autoPlayCurrentTurn`). HP memakai Screen Wake Lock selama ronde dan memuat ulang saat layar kembali terlihat, supaya HP yang ditaruh saat menonton TV tetap terhitung online. Sandbox `/dev` menganggap semua pemain online, jadi aturan ini diuji lewat Vitest. Catatan: HP yang membuka halaman lobi tetap terhitung online. Reconnect cukup lewat cookie tamu: view selalu dibangun ulang dari state server.
- K9 (host mengeluarkan pemain saat permainan berjalan) **ditunda**: platform belum punya aksi keluarkan pemain di tengah ronde.
- Bot dev: gaya aman (K6), nekat, dan peledak dibagi per kursi; tes memainkan game penuh 2, 4, dan 8 pemain lewat adapter asli dan memastikan 91 kartu tetap utuh.

## Fase 4: UI
- [x] **4.1** Kartu katalog seragam dengan artwork CSS (TASK-4.1): sudah tampil di katalog sebagai "Segera hadir" (`GameModule.comingSoon`, `ui/catalog-card.tsx`, `ui/nine-lives.css`, branch `nine-lives-game`). Tombol main dan halaman setup menyusul; status berubah di tugas 6.4.
- [x] **4.2** Lobi dengan QR, kode room, daftar pemain, pilihan warna, aturan kilat 30 detik (TASK-4.2, 4.3). Memakai lobi platform (QR dan kode sudah ada); pemilih warna platform lewat `GameModule.memberColorOptions`; aturan kilat di halaman setup dan modal aturan.
- [x] **4.3** Layar TV: meteran total dinamis, pelacak Draw/Discard Pile, pod pemain melingkar, arah putaran, `SIAGA RAMPAS 9` (TASK-5.1–5.3).
- [x] **4.4** Layar HP: mini-HUD, banner giliran, 4 kartu, konfirmasi dua langkah (TASK-6.1–6.3).
- [x] **4.5** Modal pilih target Rampas 9 (hitung mundur 10 detik) dan layar hasil akhir (TASK-6.4).
- [x] **4.6** Modal "Cara Bermain" dari katalog, lobi, dan saat bermain.
- [x] **4.7** Panel meja setengah layar di HP (K7): bottom sheet dengan papan versi vertikal, tanpa daftar kartu yang sudah keluar.
- [x] **4.8** HP sebagai pengontrol saat TV tersambung (`tvConnected`). Tanpa TV, HP tetap lengkap seperti sekarang (kotak meja dengan total, alur giliran, skor pemain lain, "Lihat Meja"). Dengan TV, HP hanya menampilkan: kartu di tangan, poin sendiri, teks "Giliranmu" (dengan jam bila mode Rapid), dan tombol Aturan. Kotak meja, total meja, skor pemain lain, dan tombol "Lihat Meja" disembunyikan karena sudah ada di TV. Yang tetap ada: modal pilih target Rampas 9, info singkat saat kamu meledak atau dirampas, layar akhir. Kalau TV putus, tampilan lengkap kembali otomatis. Uji di `/dev/nine-lives` dengan "Pemain saja" vs "Pemain + TV". Selesai: `ui/online-game.tsx` (`tvMode` dari `tvConnected`, kalimat pribadi `controllerNote` dengan tes); SKIP/REVERSE, adegan rampasan, dan efek vignette total hanya di TV, HP tetap memakai suara dan getar pribadi.
- [x] **4.9** Geser untuk memainkan: pada giliranmu kartu bisa digeser ke atas ke zona "Geser kartu ke sini" di tengah HP (selalu tampil saat ada TV; tanpa TV muncul di atas meja selama kartu digeser). Zona menampilkan total meja pada giliranmu (juga saat ada TV) dan "total → hasil" selama kartu digeser. Lepas di zona = kartu dimainkan, lepas di luar = kartu kembali. Ketuk lalu "Mainkan Kartu" tetap ada. Tray menulis aksi kartu dan "Total jadi N" (atau "meledak"), juga saat ada TV.

**Catatan Fase 4** (`ui/`): setup `/games/nine-lives`, editor jam di lobi (1, 2, 3, 5, 10 menit), layar HP `ui/online-game.tsx` (mini-HUD, banner giliran dengan jam catur, 4 kartu dengan konfirmasi dua langkah, modal Rampas 9 dengan hitung mundur, layar akhir dengan Juara Bersama), papan meja bersama `ui/table-board.tsx` untuk TV dan panel setengah layar HP, TV di `/games/nine-lives/tv` (pairing platform). HP meminta view lagi tepat setelah deadline agar jeda meledak dan jam habis langsung maju. Belum: geser-turun untuk menutup panel (ketuk di luar atau ✕ sudah bisa).

## Fase 5: Suara
- [ ] **5.1** SFX statis, pemutar satu perangkat (TV atau HP Host), tombol bisu/aktif berikon (TASK-5.4).
- [ ] **5.2** Detak jantung total 8/9, ledakan, rampas, fanfare; tes berkas ada untuk setiap SFX.

## Fase 6: Sandbox, uji, dan rilis
- [ ] **6.1** Perluas sandbox: bot nekat dan pembuat meledak, panel plot kartu (tangan, total, Draw Pile) dengan validasi dek 91 kartu, tampilan TV dengan prop `dev`.
- [ ] **6.2** Simulasi sesi 2 sampai 8 pemain dengan TV dan beberapa HP (TASK-7.2).
- [ ] **6.3** Poles visual: kontras, jarak, animasi, keterbacaan TV besar (TASK-7.3).
- [ ] **6.4** Dokumen: `AGENTS.md`, `README.md`, `CHANGELOG.md`; ubah status katalog dari "Segera hadir" menjadi dapat dimainkan.

## Pemetaan ke 24 task asli

| Epic asli | Task | Masuk ke |
| --- | --- | --- |
| 1 Tema dan data | 1.1–1.3 | 1.1, 1.2 |
| 2 Engine | 2.1–2.4 | 1.3–1.6 |
| 3 Room dan real-time | 3.1–3.3 | P-1–P-4, 3.1–3.3 |
| 4 Katalog dan join | 4.1–4.3 | 4.1, 4.2 |
| 5 TV dan suara | 5.1–5.4 | 4.3, 5.1 |
| 6 Kontroler HP | 6.1–6.4 | 4.4, 4.5 |
| 7 Pengujian | 7.1–7.3 | 1.7, 6.2, 6.3 |
