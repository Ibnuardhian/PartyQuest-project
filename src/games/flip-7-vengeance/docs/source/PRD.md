# Product Requirements Document (PRD): Flip 7: Vengeance

## 1. Ringkasan Produk & Prinsip Pengembangan
* **Nama Game:** Flip 7: Vengeance *(adaptasi digital resmi Flip 7: With a Vengeance)*
* **Platform Host:** PartyQuest (`playquest.ibnuardhian.web.id`) — Second-Screen Party Game (Shared TV Display + Mobile Browser Controller).
* **Kapasitas Pemain:** 2 – 8 Pemain (optimal 4 – 8 pemain).
* **Prinsip Utama Eksekusi:**
  1. **100% Existing Tech Stack:** Dibangun sepenuhnya di atas stack PartyQuest yang sudah berjalan (Next.js, TypeScript, PostgreSQL, real-time state sync existing, Docker, dan Caddy) tanpa menambah *library* atau layanan eksternal baru.
  2. **Maximum Module Reusability:** Menggunakan ulang arsitektur, komponen, dan utilitas yang sudah terbukti stabil di **Nine Lives** dan game PartyQuest lainnya.
  3. **Functional-First, UI Polish Last:** Prioritas utama adalah memastikan seluruh aturan 108 kartu, *state machine* giliran, resolusi kartu aksi, dan sinkronisasi TV–HP berfungsi 100% akurat terlebih dahulu. Improvisasi visual, animasi, dan penyempurnaan proporsi tata letak ditempatkan pada **Fase Paling Akhir**.

---

## 2. Pemetaan Modul Reusable (PartyQuest & Nine Lives)

Untuk mempercepat pengembangan dan mencegah duplikasi kode, komponen berikut wajib menggunakan ulang modul existing:

| Komponen / Fitur | Sumber Modul Existing | Strategi Reuse & Adaptasi untuk Flip 7: Vengeance |
| :--- | :--- | :--- |
| **Room & Lobby Engine** | Core PartyQuest Lobby | **Reuse penuh:** Pembuatan room, kode 4-digit, daftar pemain masuk/keluar, kesiapan pemain, dan transisi `LOBBY -> PLAYING -> GAME_OVER`. |
| **QR Join & Reconnect Flow** | PartyQuest Join System | **Reuse penuh:** QR code responsif di layar TV, penyimpanan token sesi di browser HP, dan pemulihan state otomatis saat pemain *refresh* atau *reconnect*. |
| **Host & Tier-3 Controls** | Nine Lives UI Architecture | **Reuse pola & handler:** Tombol aturan singkat di navigasi tersier, serta kontrol *Ulang Game* dan *Bubarkan Room* yang dibatasi khusus untuk Host. |
| **Card Component Primitives** | Nine Lives Card UI | **Extend ringan:** Menggunakan ulang struktur dasar komponen kartu (`face-up`, `face-down`, badge nilai, varian warna) dengan penyesuaian tipe kartu Flip 7. |
| **Shared TV & Mobile Shell** | Nine Lives Dual-Screen | **Reuse arsitektur, sederhanakan state:** Tidak memerlukan mekanik *private hand* tersembunyi karena seluruh kartu meja terbuka di TV. |
| **Audio & VO Dispatcher** | PartyQuest Audio Engine | **Reuse penuh (Fase Akhir):** Memanggil pemutar SFX & file MP3 Voice-Over Bahasa Indonesia (`id-ID-ArdiNeural` / ElevenLabs) yang sudah ada pada event baru. |

---

## 3. Spesifikasi Aturan Resmi & Komposisi Deck (108 Kartu)

Game menggunakan aturan resmi **Flip 7: With a Vengeance** tanpa *house rule* tambahan.

### 3.1 Komposisi Deck Resmi (108 Kartu)

| Kategori | Kartu | Jumlah | Aturan & Efek Spesifik |
| :--- | :--- | :---: | :--- |
| **Kartu Angka** | `0` (*The Zero*) | 1 | Skor dasar ronde otomatis terkunci menjadi `0` selama kartu ini berada di baris pemain (kecuali mencapai *Flip 7*). **Mengunci tombol STAY** (pemain wajib terus melakukan *HIT*). |
| **Kartu Angka** | `1` – `6` | 21 | Jumlah kartu mengikuti nilai angkanya (`1`=1, `2`=2, `3`=3, `4`=4, `5`=5, `6`=6). |
| **Kartu Angka** | `7` (6 Normal + 1 *Unlucky 7*) | 7 | **Unlucky 7 (1x):** Saat diterima, langsung membuang semua kartu Angka lain dan Negative Modifier di baris pemilik, menyisakan **hanya kartu `7` ini** (tidak memicu *Bust*). |
| **Kartu Angka** | `8` – `12` | 50 | Jumlah kartu mengikuti nilai angkanya (`8`=8, `9`=9, `10`=10, `11`=11, `12`=12). |
| **Kartu Angka** | `13` (12 Normal + 1 *Lucky 13*) | 13 | **Lucky 13 (1x):** Mengizinkan pemilik memegang hingga **dua kartu `13`** tanpa *Bust* (keduanya dihitung poin dan progres *Flip 7*). Kartu `13` ke-3 baru menyebabkan *Bust*. |
| **Negative Modifier** | `-2`, `-4`, `-6`, `-8`, `-10`, `÷2` | 6 | Masing-masing 1x. Tidak dihitung sebagai kartu angka. Wajib langsung dipasang ke target valid (otomatis ke diri sendiri jika tidak ada target lain). |
| **Action Card** | **Just One More** | 2 | Memaksa target (belum *Bust*, termasuk yang sudah *Stay*) menarik 1 kartu lagi lalu otomatis berstatus **STAY** (kecuali memicu *Bust*, *Flip 7*, atau menarik *The Zero*). |
| **Action Card** | **Flip Four** | 2 | Memaksa target menarik hingga **4 kartu berturut-turut**. Kartu Action/Modifier yang muncul di tengah tarikan ditahan di *deferred queue* dan dieksekusi berurutan setelah tarikan ke-4 selesai (batal jika target *Bust* atau *Flip 7*). |
| **Action Card** | **Swap** | 2 | Menukar 2 kartu angka terbuka milik dua pemain berbeda di meja (belum *Bust*, termasuk pemain berstatus *Stay*). |
| **Action Card** | **Steal** | 2 | Mengambil 1 kartu angka terbuka milik lawan yang belum *Bust* (termasuk pemain *Stay*) dan memindahkannya ke baris kartu sendiri. |
| **Action Card** | **Discard** | 2 | Membuang 1 kartu terbuka (Angka atau Negative Modifier) milik target yang belum *Bust* (termasuk pemain *Stay* atau diri sendiri) ke *Discard Pile*. |
| **TOTAL DECK** | | **108** | Apabila *Draw Pile* habis di tengah ronde, *Discard Pile* dikocok ulang otomatis menjadi *Draw Pile* baru. |

### 3.2 Aturan Resolusi & Edge Cases
1. **Eksekusi Instan (Tanpa Simpan Kartu):** Semua kartu **Action** dan **Negative Modifier** wajib langsung dieksekusi saat ditarik. Satu-satunya penundaan adalah antrean FIFO (*deferred queue*) selama resolusi **Flip Four**.
2. **Pemain *Stay* Tetap Bisa Diserang:** Pemain yang memilih **STAY** belum keluar dari ronde; mereka tetap valid menjadi target **Negative Modifier**, **Just One More**, **Flip Four**, **Swap**, **Steal**, dan **Discard** hingga ronde berakhir. Hanya pemain berstatus **BUST** yang keluar dari ronde.
3. **Validasi *Bust* pada *Steal* & *Swap*:** Jika pemain menerima kartu angka lewat *Steal* atau *Swap* yang angkanya sudah dimiliki di barisnya (dan bukan *Unlucky 7* atau terlindungi *Lucky 13*), pemain penerima tersebut langsung mengalami **BUST**.
4. **Kondisi Akhir Ronde:** Ronde berakhir seketika apabila salah satu pemain mengumpulkan **7 kartu angka** (*Flip 7*), atau seluruh pemain di meja sudah berstatus **STAY** atau **BUST**.

---

## 4. Sistem Skor & Mode Permainan (Standard vs. Brutal Mode)

Target kemenangan default adalah **200 poin** (Host dapat memilih `150` / `200` / `250` di lobi). Pemenang ditentukan di akhir ronde saat minimal satu pemain mencapai atau melampaui target poin. Jika lebih dari satu pemain melewati target di ronde yang sama, pemain dengan total skor tertinggi menang (*Sudden Death* 1 ronde jika seri).

| Aspek Aturan | Standard Mode (Default) | Brutal Mode (Toggle Lobi) |
| :--- | :--- | :--- |
| **Urutan Hitung Skor Ronde** | `(Sum Angka) -> ÷2 (round down) -> - Modifier Minus` | Sama: `(Sum Angka) -> ÷2 (round down) -> - Modifier Minus` |
| **Batas Bawah Skor Ronde** | Minimal **`0`** (skor ronde tidak pernah minus). | **Tanpa batas bawah** (skor ronde boleh minus dan mengurangi *Total Score*). |
| **Target Negative Modifier** | Hanya pemain yang belum *Bust* (*Active* / *Stay*). | **Semua pemain**, termasuk pemain yang sudah **BUST** (membuat skor rondenya minus). |
| **Bonus *Flip 7* (7 Kartu)** | Otomatis **`+15 Poin`** untuk diri sendiri. | Pemain memilih: **`+15 Poin` untuk diri sendiri** ATAU **`-15 Poin` ke 1 lawan**. |
| **Interaksi *The Zero*** | Skor dasar ronde `0` (kecuali *Flip 7*). | Skor dasar ronde `0`, namun **tetap dikurangi** Negative Modifier yang menempel. |

---

## 5. Arsitektur Antarmuka TV & HP (Bertahap)

### 5.1 Tahap Fungsional (Prioritas Utama — Playable Core)
Fokus pada kejelasan status permainan dan alur input tanpa hambatan:
* **Layar TV (`16:9` Shared Board):**
  * Menampilkan area seluruh pemain sekaligus dalam grid responsif (`2×2` untuk 2–4 pemain, `3×2` untuk 5–6 pemain, `4×2` untuk 7–8 pemain).
  * Setiap kotak pemain menampilkan: Nama, Total Skor, Status (`ACTIVE` / `STAY` / `BUST`), daftar kartu angka terbuka (*face-up*), daftar *Negative Modifier* aktif, dan kalkulasi skor ronde sementara.
  * Header menampilkan nomor ronde, target skor, badge `BRUTAL MODE` (jika aktif), sisa kartu deck, dan *Last Action Banner* (log aksi terakhir).
* **Layar HP (`100dvh` Pure Controller):**
  * **Header Status:** Nama pemain, status giliran, dan skor saat ini (`Total / Target`).
  * **Personal Mini-Card Strip:** Menampilkan kartu milik pemain sendiri di ronde berjalan, skor ronde sementara, serta peringatan jika memegang *The Zero* atau *Lucky 13*.
  * **Zona Aksi Utama:**
    * Tombol **HIT** dan **STAY** saat giliran aktif (tombol **STAY** terkunci/disabled jika memegang *The Zero*).
    * Daftar tombol pemilih pemain target saat kartu *Action* atau *Negative Modifier* aktif.
    * Pemilih kartu spesifik milik target untuk kartu **Steal**, **Swap**, dan **Discard** (disertai label `[RISIKO BUST]` jika kartu tersebut kembar dengan kartu milik pemain).
    * Pilihan **`+15 Poin Sendiri`** vs **`-15 Poin Lawan`** saat memicu *Flip 7* di *Brutal Mode*.

### 5.2 Tahap Improvisasi UI (Fase Paling Akhir)
Dikerjakan setelah seluruh skenario permainan teruji berfungsi 100%:
* **Proporsi Kartu Poker `5:7` & Overlapping Stack:** Kalibrasi ukuran kartu dasar TV (`104×146px` untuk 2–4 pemain; `80×112px` untuk 5–8 pemain) dengan tumpukan menyamping *horizontal overlap* **38%** (maksimal 7 slot kartu angka) agar terbaca jelas dari jarak sofa tanpa mengecilkan teks.
* **Visual State Meja Otentik:** Rotasi kartu paling kiri **90° menyamping** untuk status `STAY`, animasi flip tertutup (*face-down*) untuk status `BUST`, dan *tucked badge* modifier (`52×36px`) di sudut kanan atas kotak pemain.
* **Ergonomi Mobile & Visual Polish:** Penyempurnaan proporsi zona ibu jari (`12%` header, `26%` mini-card strip, `62%` action zone), animasi transisi kartu, integrasi SFX/TTS Bahasa Indonesia, dan audit visual selaras tema cerah PartyQuest.
