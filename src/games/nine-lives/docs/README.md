# Nine Lives: Edisi Indonesia — Blueprint Game (PartyQuest)

Sumber: PRD dan daftar task "Nine Lives: Edisi Indonesia" (zip `PRD_Nine_Lives_Indonesia-v3.zip`, 3 Desember 2026; salinan asli ada di `source/`). Aturan, 91 kartu, tampilan, dan suara berasal dari PRD itu. Arsitektur dan stack mengikuti PartyQuest. Jika file spesifikasi bentrok dengan `AGENTS.md` di root, `AGENTS.md` yang menang.

**Status: Fase 1 selesai.** Master data 91 kartu (`deck.ts`), token tema (`theme.ts`), teks aturan (`rules.ts`), dan engine murni (`engine/engine.ts`, dengan Vitest) sudah ada. Adapter online, layar, dan sandbox `/dev` belum. Katalog tetap menampilkan "Segera hadir" sampai game benar-benar bisa dimainkan.

Nama game: **Nine Lives** (folder `src/games/nine-lives/`, `game_key` dan slug katalog `nine-lives`).

## 1. Ringkasan

Game kartu taktis 2–8 pemain. Pemain bergiliran membuang 1 kartu dan menjaga total nilai meja tidak melewati **9**. Yang membuat total menjadi 10 atau lebih **meledak**, dan kartu poinnya dirampas pemain sebelumnya. Pemenang adalah pemegang kartu terbanyak di Tumpukan Poin saat permainan berakhir. Tiap pemain memegang kartu di HP-nya sendiri. Layar TV bersama (opsional di PartyQuest) menampilkan total meja, tumpukan, dan skor tanpa membocorkan kartu yang sudah keluar ("Mode Ketegangan"). Tema visual putih cerah dan penuh warna.

## 2. Pemetaan stack PRD ke PartyQuest

| PRD | Implementasi PartyQuest |
| --- | --- |
| Komunikasi real-time TV dan HP | Postgres `LISTEN/NOTIFY` → SSE sebagai sinyal invalidasi, lalu view diambil ulang |
| Token sesi untuk reconnect | Cookie tamu `pq_guest` (HttpOnly, bertanda tangan); keanggotaan room dipertahankan selama ronde |
| Kode room `9L-482` | Kode room platform (6 karakter dari `src/lib/room-code.ts`) |
| Halaman `/play/[roomCode]` | Alur join room yang sudah ada (`/room/...`, QR di lobi lewat `qrcode-generator`) |
| Katalog `Mainkan di TV` | `GameCatalogCard` platform; game hanya mengirim metadata, aksen, dan artwork |
| Layar TV | Pairing TV platform (kode sekali pakai, token di-hash), view publik read-only (`publicView`) |
| Efek suara TV | Satu perangkat pemutar: TV bila terpasang, kalau tidak HP Host; SFX statis di `public/audio/nine-lives/` |
| Tema putih & colorful | Tema game: hanya `--game-accent` dan `--game-accent-ink` di UI kit platform, sisanya CSS tema game |

## 3. Prinsip (dari PRD, disesuaikan)

1. **Engine murni.** Aturan kartu ada di `engine/` tanpa import React, database, atau jaringan; dipakai Vitest dan adapter online.
2. **Server-authoritative.** Browser hanya mengirim *intent* (buang kartu id X, pilih target rampasan). Server memvalidasi giliran, fase, dan kepemilikan kartu. Browser tidak pernah mengirim state, total, atau id pemain.
3. **Tanpa kebocoran.** Urutan Draw Pile, isi Discard Pile, dan tangan pemain lain adalah state rahasia server. TV dan pemain lain hanya menerima jumlah kartu dan satu kartu teratas Discard Pile. Pratinjau hasil ("Total akan menjadi 11") dihitung dari tangan sendiri dan total publik.
4. **Mode Ketegangan.** Tidak ada daftar kartu yang sudah keluar di tampilan mana pun (TV maupun HP).
5. **Satu sumber audio.** Hanya TV (bila terpasang) atau HP Host yang memutar SFX.
6. **Jangan buat framework baru.** Memakai kit UI platform (`src/components/ui/game-ui.tsx`) dan registri game yang sudah ada.

## 4. Indeks spesifikasi

1. `01-prd-overview-and-modes.md` — ruang lingkup produk, kapasitas pemain, alur sesi, Mode Ketegangan.
2. `02-game-rules-and-deck.md` — 91 kartu, aturan resmi (teks Indonesia), model data, edge case, dan celah aturan R1–R10 yang perlu keputusan.
3. `03-ui-theme-and-audio-specs.md` — tema, kartu katalog, lobi TV, layar TV, layar HP, desain suara.
4. `04-architecture-and-platform-integration.md` — bagaimana game dipasang di PartyQuest dan perubahan platform yang dibutuhkan.
5. `05-implementation-tasklist.md` — daftar kerja bertahap (24 task PRD ditata ulang ke fase platform).
6. `source/` — PRD dan TASKS asli dari zip, tidak diubah (rujukan; jangan diedit).

## 5. Keputusan

### Diputuskan (pemilik produk, 3 Desember 2026)

| # | Keputusan | Dampak | Detail |
| --- | --- | --- | --- |
| K1 | **Game bisa dimainkan 2 pemain.** | Perlu minimal pemain per game (Nine Lives = 2) dan migrasi constraint `max_players` (saat ini 3–16). Werewolf dan Undercover tidak berubah. | `04` §6 |
| K2 | **Tambah 2 warna pemain** (Cyan `#06B6D4`, Lime `#84CC16`; bukan merah) sehingga ada 8 warna. | Perlu pilihan warna per room di platform. | `03` §1.4 |
| K3 | **Waktu bermain per game, bukan per giliran, seperti jam catur.** Tiap pemain punya total **3 menit** (host dapat mengubah). Hitungan mundur hanya berjalan di giliran pemain itu dan berhenti begitu ia selesai memainkan kartu. | Menggantikan timer per giliran. Engine dan view butuh sisa waktu per pemain. | `02` R4, `04` §3–4 |
| K4 | **Penerima rampasan = pemain yang terakhir memainkan kartu** (bukan tetangga kursi), termasuk saat ada Putar Balik atau Lewati. | Mengikat `lastPlayedByPlayerId`. | `02` R1 |
| K5 | **Mode Cepat 2 pemain ditunda** dari MVP. | Hanya dek standar 91 kartu; tidak ada `deckMode`. | `02` R6 |

| # | Keputusan | Detail |
| --- | --- | --- |
| K6 | **Jam habis:** giliran pemain itu dimainkan otomatis seketika dengan **kartu terendah** yang tidak membuat meledak (jika semua meledak, kartu terendah). Pemain tetap di permainan. Pemain offline lebih dari 45 detik pada gilirannya diperlakukan sama. | `02` R4 |
| K7 | **TV opsional.** Tanpa TV, HP menampilkan **panel setengah layar** (bottom sheet) untuk melihat keadaan meja (total, kartu teratas Discard Pile, sisa Draw Pile, skor dan jam semua pemain, arah putaran). HP Host memutar SFX. | `01` §3, `03` §3 |
| K8 | **Poin scoreboard:** pemenang +1; juara bersama masing-masing +1. | `02` R7 |
| K9 | **Pemain dikeluarkan Host:** kartu tangan dan Tumpukan Poinnya dikocok ke Draw Pile, kursi dihapus, minimal 2 pemain tersisa. | `02` R5 |
| K10 | **Memilih target Rampas 9:** timer 10 detik sendiri, tidak mengurangi jam pemain. | `02` §2.5 |

### Catatan

- Versi PRD: judul dokumen v1.2, zip bernama v3. Isi zip dianggap versi terbaru ("v3"). Zip sudah dihapus setelah dilebur; salinan asli ada di `source/`.
- **Perilaku pengkodean harus sama dengan game yang sudah ada, termasuk sandbox `/dev`** (adapter, registri, bench, bot, jeda waktu): lihat `04` §8 dan Fase 3 di `05`.

## 6. Catatan penyatuan dokumen

- Teks aturan dan tabel 91 kartu disalin tanpa perubahan angka dari PRD (diverifikasi ulang: jumlah kartu, rekap efek, dan sisa Draw Pile 75 s/d 27 benar).
- Di PRD §5.3 ada sisa tulisan LaTeX `$ightarrow$` (rusak). Di sini diganti panah biasa (`→`).
- PRD §6.2 menyebut TV "tidak menampilkan kartu apa saja yang sudah keluar" tetapi §3 juga menyebut 4 kartu poin awal "terbuka". Diputuskan: hanya jumlah kartu poin yang publik; wajah kartu poin tidak mempengaruhi skor.
- Target PRD "kurang dari 100 ms" untuk sinkronisasi diganti target realistis untuk SSE + refetch: terasa instan (di bawah 1 detik di LAN).
