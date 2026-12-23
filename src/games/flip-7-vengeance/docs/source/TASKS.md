# Task List Implementasi: Flip 7: Vengeance (PartyQuest)

Strategi pengerjaan mengikuti prinsip: **Existing Stack -> Reusable Modules -> Core Functional First -> UI Polish Last**.

---

## Fase 1: Reuse Fondasi & Core Game Engine (108 Kartu)
*Tujuan: Membangun logika permainan, komposisi 108 kartu, skor Standard/Brutal Mode, dan state machine server-authoritative hingga 100% akurat sebelum menyentuh tampilan akhir.*

- [ ] **Task 1.1 — Registrasi Katalog & Reuse Konfigurasi Lobi PartyQuest**
  - Daftarkan entri game `flip-7-vengeance` pada registri katalog game PartyQuest.
  - Gunakan ulang modul lobi existing (4-digit Room Code + QR Join + manajemen pemain 2–8 orang).
  - Tambahkan konfigurasi lobi khusus Host: `targetScore` (`150` | `200` | `250`, default `200`) dan `brutalMode` (`boolean`, default `false`).

- [ ] **Task 1.2 — Skema Data & Generator Deck Resmi 108 Kartu**
  - Definisikan tipe TypeScript untuk `Card`, `NumberCard`, `SpecialNumberCard` (`THE_ZERO`, `UNLUCKY_7`, `LUCKY_13`), `NegativeModifierCard` (`-2`, `-4`, `-6`, `-8`, `-10`, `DIV_2`), dan `ActionCard` (`JUST_ONE_MORE`, `FLIP_FOUR`, `SWAP`, `STEAL`, `DISCARD`).
  - Implementasikan generator deck 108 kartu sesuai distribusi resmi dan fungsi auto-reshuffle *Discard Pile* saat *Draw Pile* habis.

- [ ] **Task 1.3 — Engine Kalkulasi Skor & Aturan Kartu Spesial (Standard & Brutal Mode)**
  - Implementasikan perhitungan skor ronde: `(Jumlah Angka) -> ÷2 bulat ke bawah -> dikurangi Modifier Minus`.
  - Terapkan perbedaan aturan mode: floor `0` (Standard) vs boleh minus (Brutal Mode), target Negative Modifier termasuk pemain `BUST` (Brutal Mode), dan pilihan bonus `+15` sendiri atau `-15` ke lawan saat *Flip 7* (Brutal Mode).
  - Implementasikan efek instan `Unlucky 7` (menghapus semua kartu angka & modifier lain di baris pemilik), proteksi maksimal dua kartu `13` pada `Lucky 13`, dan penguncian skor dasar `0` + penguncian `STAY` pada `The Zero`.

- [ ] **Task 1.4 — State Machine Resolusi Aksi & Deferred Queue**
  - Bangun handler server-authoritative untuk aksi `HIT`, `STAY`, pemasangan `Negative Modifier`, `Just One More`, `Steal`, `Swap`, dan `Discard`.
  - Implementasikan mekanisme `Flip Four` lengkap dengan *deferred FIFO queue* untuk menahan kartu Action/Modifier yang ditarik di tengah urutan 1–4 dan membatalkan sisa antrean jika target mengalami `BUST` atau `FLIP_7`.
  - Pastikan pemain berstatus `STAY` tetap valid sebagai target kartu Action maupun Negative Modifier.

- [ ] **Task 1.5 — Unit Test Edge Cases Aturan Resmi**
  - Tulis pengujian otomatis untuk seluruh skenario kritis: `The Zero` mengunci `STAY` namun lolos via `Flip 7`, `Unlucky 7` membersihkan modifier minus, `Steal/Swap` memicu `BUST` karena kartu kembar, *deferred queue* pada `Flip Four`, dan skenario `Brutal Mode`.

---

## Fase 2: Sinkronisasi Real-Time TV–HP & Reuse Modul Sesi
*Tujuan: Menghubungkan engine permainan dengan arsitektur dual-screen PartyQuest yang sudah ada.*

- [ ] **Task 2.1 — Sinkronisasi Room State, Turn Lock & Last Action Event**
  - Hubungkan state mesin Flip 7: Vengeance ke mekanisme broadcast real-time PartyQuest (TV sebagai shared display, HP sebagai controller).
  - Terapkan penguncian input pemain lain saat satu pemain sedang berada dalam status pemilihan target (`PENDING_TARGET_PLAYER`, `PENDING_TARGET_CARD`, atau `PENDING_BRUTAL_FLIP7_CHOICE`).
  - Kirimkan payload `lastAction` terstruktur untuk ditampilkan pada log aksi TV dan HP.

- [ ] **Task 2.2 — Reuse Session Reconnect & Host Controls**
  - Pastikan fitur *auto-reconnect* browser HP tetap memulihkan state pemilihan target yang tertunda jika pemain terputus sementara.
  - Hubungkan kontrol tersier existing untuk modal *Aturan Singkat* dan tombol khusus Host (*Ulang Game* / *Bubarkan Room*).

---

## Fase 3: Implementasi Antarmuka Fungsional (Playable MVP)
*Tujuan: Membuat game dapat dimainkan secara penuh dari awal hingga akhir di TV dan HP dengan struktur komponen bersih sebelum pemolesan visual.*

- [ ] **Task 3.1 — Layar TV Fungsional (All Players Grid & Board State)**
  - Bangun tampilan grid adaptif untuk semua pemain (`2×2` untuk 2–4p, `3×2` untuk 5–6p, `4×2` untuk 7–8p).
  - Tampilkan seluruh kartu terbuka milik setiap pemain, daftar Negative Modifier aktif, indikator status (`ACTIVE` / `STAY` / `BUST`), total skor, skor ronde sementara, dan *Last Action Banner*.

- [ ] **Task 3.2 — Layar HP Fungsional (Controller Dasar & Target Player Picker)**
  - Bangun tampilan controller HP berisi status giliran, *Mini-Card Strip* kartu milik sendiri + kalkulasi poin ronde, dan tombol besar **HIT** / **STAY** (dengan kondisi `disabled` otomatis saat memegang `The Zero`).
  - Bangun tampilan daftar pemilih pemain target saat kartu Action atau Negative Modifier aktif.

- [ ] **Task 3.3 — Layar HP Fungsional (Interactive Card Picker & Brutal Flip 7 Choice)**
  - Bangun antarmuka pemilihan kartu spesifik milik target untuk aksi **Steal**, **Swap** (2 tahap pilih kartu), dan **Discard**, lengkap dengan penanda teks `[RISIKO BUST]` jika kartu target kembar dengan kartu milik pemain.
  - Bangun tampilan pilihan **`+15 Poin Sendiri`** vs **`-15 Poin Lawan`** saat pemain mencapai *Flip 7* di *Brutal Mode*.

- [ ] **Task 3.4 — Pengujian End-to-End Multi-Device (2–8 Pemain)**
  - Uji permainan penuh menggunakan layar TV + beberapa sesi browser HP secara bersamaan untuk memverifikasi transisi ronde, skor akhir 200 poin, *Sudden Death*, dan kestabilan *reconnect*.

---

## Fase 4: Improvisasi UI, Proporsi Kartu & Audio Polish (Fase Paling Akhir)
*Tujuan: Menyempurnakan tampilan visual, proporsi kartu di TV/HP, animasi status, dan audio setelah seluruh fungsi game berjalan tanpa bug.*

- [ ] **Task 4.1 — Kalibrasi Proporsi Kartu 5:7 & Overlapping Horizontal Stack di TV**
  - Terapkan ukuran kartu dasar `104×146px` (2–4 pemain) dan `80×112px` (5–8 pemain) dengan indeks angka & ikon sudut kiri atas berukuran besar (`22–28px`).
  - Terapkan penumpukan kartu menyamping *horizontal overlap* **38%** (maksimal 7 slot) dan penempatan *tucked badge* modifier (`52×36px`) di sudut kanan atas kotak pemain.

- [ ] **Task 4.2 — Visual State Meja (Rotasi STAY & Flip BUST)**
  - Tambahkan rotasi kartu paling kiri sebesar **90° menyamping** saat pemain berstatus `STAY` (dengan seluruh kartu tetap terbuka).
  - Tambahkan transisi flip tertutup (*face-down*) dan overlay redup saat pemain mengalami `BUST`.

- [ ] **Task 4.3 — Penyempurnaan Ergonomi Layar HP (`100dvh` Thumb-Reach)**
  - Kunci tinggi layar HP menjadi `100dvh` bebas scroll dengan pembagian proporsi `12%` header, `26%` mini-card strip, dan `62%` thumb action zone.
  - Perjelas hierarki visual tombol aksi, badge peringatan `The Zero` / `Lucky 13`, dan highlight kartu berisiko bust.

- [ ] **Task 4.4 — Integrasi SFX, Voice-Over Bahasa Indonesia & Final Visual QA**
  - Hubungkan event penting (*Draw*, *Stay*, *Bust*, *Flip 7*, *Unlucky 7*, *Steal/Swap*, *Brutal Strike*) ke Audio/VO Dispatcher PartyQuest.
  - Lakukan audit visual akhir pada resolusi TV `1080p`/`4K` dan berbagai layar HP memastikan keselarasan tema cerah PartyQuest.
