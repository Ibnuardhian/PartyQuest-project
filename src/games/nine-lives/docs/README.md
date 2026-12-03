# Nine Lives: Edisi Indonesia — Blueprint Game (PartyQuest)

Sumber: PRD dan daftar task "Nine Lives: Edisi Indonesia" (zip `PRD_Nine_Lives_Indonesia-v3.zip`, 3 Desember 2026; salinan asli ada di `source/`). Aturan, 91 kartu, tampilan, dan suara berasal dari PRD itu. Arsitektur dan stack mengikuti PartyQuest. Jika file spesifikasi bentrok dengan `AGENTS.md` di root, `AGENTS.md` yang menang.

**Status: pra-implementasi. Belum ada kode.** Folder `src/games/nine-lives/` baru berisi `docs/`. Game belum didaftarkan di katalog (katalog tetap menampilkan "Segera hadir" sampai game benar-benar bisa dimainkan).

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

## 5. Keputusan yang masih terbuka

Hal berikut belum jelas di PRD atau bentrok dengan platform. Usulan ada di file yang ditunjuk; belum final sampai disetujui.

| # | Pertanyaan | Mengapa penting | Usulan | Detail |
| --- | --- | --- | --- | --- |
| K1 | Pemain minimal. PRD 2 pemain, tetapi constraint DB `max_players` 3–16. | Game 2 pemain tidak bisa dibuat tanpa migrasi. | Minimal pemain per game (2 untuk Nine Lives), tanpa menyentuh Werewolf/Undercover. | `04` §6 |
| K2 | Pilihan warna hanya 6, tetapi pemain hingga 8. | Dua pemain tidak kebagian warna. | Tambah 2 warna (Cyan `#06B6D4`, Lime `#84CC16`); jangan pakai merah (dipakai tanda meledak). | `03` §1.4 |
| K3 | Mode Cepat 2 pemain (~55 kartu) tidak terdefinisi. | Engine butuh angka pasti. | Tunda dari MVP, atau buang tepat 36 kartu acak. | `02` R6 |
| K4 | Batas waktu giliran dan AFK tidak ada di PRD. | Satu pemain diam menahan seluruh room. | `turnSeconds` per room (45 dtk), main otomatis kartu teratas aman. | `02` R4 |
| K5 | TV wajib atau opsional? PRD "TV + HP", platform TV opsional. | Menentukan HUD HP dan perangkat suara. | TV opsional; tanpa TV, HUD HP sudah menampilkan total meja dan pemutar SFX = HP Host. | `01` §3 |
| K6 | Penerima rampasan saat ada Putar Balik/Lewati. | Hasil permainan bisa berbeda. | Pemain yang terakhir memainkan kartu. | `02` R1 |
| K7 | Poin scoreboard room. | `roundPoints` wajib diisi. | Pemenang +1, juara bersama masing-masing +1. | `02` R7 |
| K8 | Pemain dikeluarkan Host di tengah game. | Integritas dek dan Tumpukan Poin. | Kartu tangan dan Tumpukan Poinnya dikocok ke Draw Pile. | `02` R5 |
| K9 | Versi PRD: judul dokumen tertulis v1.2, zip bernama v3. | Rujukan versi. | Anggap isi zip sebagai versi terbaru; tulis "v3" di sini. | — |

## 6. Catatan penyatuan dokumen

- Teks aturan dan tabel 91 kartu disalin tanpa perubahan angka dari PRD (diverifikasi ulang: jumlah kartu, rekap efek, dan sisa Draw Pile 75 s/d 27 benar).
- Di PRD §5.3 ada sisa tulisan LaTeX `$ightarrow$` (rusak). Di sini diganti panah biasa (`→`).
- PRD §6.2 menyebut TV "tidak menampilkan kartu apa saja yang sudah keluar" tetapi §3 juga menyebut 4 kartu poin awal "terbuka". Diputuskan: hanya jumlah kartu poin yang publik; wajah kartu poin tidak mempengaruhi skor.
- Target PRD "kurang dari 100 ms" untuk sinkronisasi diganti target realistis untuk SSE + refetch: terasa instan (di bawah 1 detik di LAN).
