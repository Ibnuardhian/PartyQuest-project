# Product Requirements Document (PRD)
## Nine Lives: Edisi Indonesia (Second-Screen TV & Mobile Web Game)

| Atribut Dokumen | Detail |
| :--- | :--- |
| **Nama Produk** | Nine Lives: Edisi Indonesia |
| **Referensi Permainan** | Nine Lives (BoardGameGeek ID: 476750) |
| **Platform Utama** | Smart TV / Layar Besar (Shared Board) + Browser HP (Private Controller) |
| **Tema Visual** | Putih Cerah & Penuh Warna (*Bright White & Colorful Party Theme*) |
| **Bahasa Antarmuka** | Bahasa Indonesia (100% Rendered UI & Aturan Permainan) |
| **Versi Dokumen** | v1.2 — Spesifikasi Produk Final (Pra-Implementasi) |
| **Tanggal** | 3 Desember 2026 |

---

## 1. Ringkasan Eksekutif & Visi Produk

**Nine Lives: Edisi Indonesia** adalah adaptasi digital berbasis *second-screen* dari permainan kartu taktis *Nine Lives*. Dalam permainan ini, pemain berlomba mengumpulkan kartu poin terbanyak dengan cara bertahan agar total nilai kartu di meja tidak melebihi angka **9**, sekaligus memancing pemain lain agar **MELEDAK (*Bust > 9*)** sehingga kartu poin mereka dapat dirampas.

### Nilai Utama Adaptasi Digital TV + HP
1. **Perhitungan Otomatis & Bebas Salah Hitung:** Layar TV menghitung dan menampilkan total nilai meja terkini (`-2` s/d `9`) secara otomatis, termasuk efek kartu negatif (`-1`, `-2`) maupun pengubah total (`SET KE 0`, `SET KE 9`).
2. **Transparansi Posisi Kartu (Mode Ketegangan / Opsi B):** TV menampilkan sisa kartu di *Draw Pile*, posisi urutan kartu ke berapa yang sedang dimainkan dari total tumpukan awal, jumlah kartu jarahan di *Discard Pile*, dan skor masing-masing pemain tanpa membocorkan kartu apa saja yang sudah keluar—menjaga ketegangan psikologis dan memori pemain tetap hidup.
3. **Estetika Putih Cerah & Colorful:** Mengusung latar putih bersih (`#FFFFFF` / `#F8FAFC`) dengan kartu dan indikator warna-warni cerah yang ramah mata, segar untuk suasana kumpul keluarga/teman, serta sangat mudah dibaca dari jarak jauh di ruang terang maupun redup.
4. **Lokalisasi Penuh Tanpa Aset Berat:** Seluruh teks kartu, efek khusus, notifikasi, dan panduan aturan di-render langsung sebagai elemen UI berbahasa Indonesia.

---

## 2. Target Pengguna & Kapasitas Pemain (Rasio Deck 91 Kartu)

### 2.1 Kapasitas & Skalabilitas Pemain
- **Jumlah Pemain Didukung:** **2 hingga 8 Pemain** per *room*.
- **Jumlah Pemain Optimal:** **3 hingga 6 Pemain**.
- **Alokasi Awal per Pemain:** **8 Kartu** (`4 Kartu Tangan Tertutup` + `4 Kartu Tumpukan Poin Terbuka`).

### 2.2 Simulasi Rasio Deck (Total 91 Kartu)
Sistem secara otomatis menyesuaikan jumlah kartu di *Draw Pile* berdasarkan jumlah pemain yang bergabung di lobi:

| Jumlah Pemain | Kartu Tangan Awal (4/pemain) | Tumpukan Poin Awal (4/pemain) | Total Kartu Terbagi Awal | Sisa Kartu di *Draw Pile* | Estimasi Durasi Sesi |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **2 Pemain** | 8 kartu | 8 kartu | 16 kartu | **75 kartu** | 15 – 20 menit |
| **3 Pemain** | 12 kartu | 12 kartu | 24 kartu | **67 kartu** | 12 – 18 menit |
| **4 Pemain** | 16 kartu | 16 kartu | 32 kartu | **59 kartu** | 12 – 18 menit |
| **5 Pemain** | 20 kartu | 20 kartu | 40 kartu | **51 kartu** | 15 – 20 menit |
| **6 Pemain** | 24 kartu | 24 kartu | 48 kartu | **43 kartu** | 15 – 22 menit |
| **7 Pemain** | 28 kartu | 28 kartu | 56 kartu | **35 kartu** | 15 – 25 menit |
| **8 Pemain** | 32 kartu | 32 kartu | 64 kartu | **27 kartu** | 15 – 25 menit |

> **Catatan Pengaturan Lobi (Opsional):** Untuk sesi **2 Pemain**, Host dapat memilih **Mode Standar (91 Kartu)** atau **Mode Cepat / Quick Deck (~55 Kartu Proporsional)** agar fase akhir permainan (*Draw Pile* habis) tercapai lebih cepat.

---

## 3. Spesifikasi Lengkap 91 Kartu & Lokalisasi Bahasa Indonesia

Deck standar terdiri dari **tepat 91 kartu** (83 kartu angka `-2` hingga `+8` serta 8 kartu pengubah total `SET TO 0` dan `SET TO 9`). Seluruh kartu dirender secara programatik di atas permukaan kartu berbingkai putih bersih dengan isi warna cerah sesuai palet aslinya.

### 3.1 Master Data Komposisi 91 Kartu

| No | Jenis Kartu | Nilai Modifikasi | Efek Khusus | Jumlah | Warna Dasar Kartu | Kode Hex UI | Label Render UI (Bahasa Indonesia) |
| :---: | :--- | :---: | :--- | :---: | :--- | :--- | :--- |
| 1 | **KARTU -2** | `-2` | Tanpa efek tambahan | **4** | Ungu | `#7C3AED` | `-2` • *Kurangi 2* |
| 2 | **KARTU -1** | `-1` | Tanpa efek tambahan | **4** | Ungu | `#8B5CF6` | `-1` • *Kurangi 1* |
| 3 | **KARTU +0 (Reverse)** | `+0` | Reverse | **4** | Ungu / Biru | `#6366F1` ke `#3B82F6` | `+0` • **PUTAR BALIK** |
| 4 | **KARTU +0 (Super Steal)** | `+0` | Super Steal | **5** | Ungu / Biru | `#6366F1` ke `#3B82F6` | `+0` • **RAMPAS 9** |
| 5 | **KARTU +0 (Biasa)** | `+0` | Tanpa efek tambahan | **2** | Ungu / Biru | `#6366F1` ke `#3B82F6` | `+0` • *Tahan Angka* |
| 6 | **KARTU +1 (Reverse)** | `+1` | Reverse | **3** | Biru | `#2563EB` | `+1` • **PUTAR BALIK** |
| 7 | **KARTU +1 (Skip)** | `+1` | Skip | **4** | Biru | `#2563EB` | `+1` • **LEWATI** |
| 8 | **KARTU +1 (Super Steal)** | `+1` | Super Steal | **4** | Biru | `#2563EB` | `+1` • **RAMPAS 9** |
| 9 | **KARTU +1 (Biasa)** | `+1` | Tanpa efek tambahan | **6** | Biru | `#2563EB` | `+1` • *Tambah 1* |
| 10 | **KARTU +2 (Reverse)** | `+2` | Reverse | **1** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • **PUTAR BALIK** |
| 11 | **KARTU +2 (Skip)** | `+2` | Skip | **3** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • **LEWATI** |
| 12 | **KARTU +2 (Super Steal)** | `+2` | Super Steal | **4** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • **RAMPAS 9** |
| 13 | **KARTU +2 (Biasa)** | `+2` | Tanpa efek tambahan | **4** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • *Tambah 2* |
| 14 | **KARTU +3 (Reverse)** | `+3` | Reverse | **1** | Hijau | `#16A34A` | `+3` • **PUTAR BALIK** |
| 15 | **KARTU +3 (Skip)** | `+3` | Skip | **4** | Hijau | `#16A34A` | `+3` • **LEWATI** |
| 16 | **KARTU +3 (Super Steal)** | `+3` | Super Steal | **1** | Hijau | `#16A34A` | `+3` • **RAMPAS 9** |
| 17 | **KARTU +3 (Biasa)** | `+3` | Tanpa efek tambahan | **6** | Hijau | `#16A34A` | `+3` • *Tambah 3* |
| 18 | **KARTU +4 (Reverse)** | `+4` | Reverse | **1** | Kuning / Hijau | `#EAB308` ke `#22C55E` | `+4` • **PUTAR BALIK** |
| 19 | **KARTU +4 (Super Steal)** | `+4` | Super Steal | **1** | Kuning / Hijau | `#EAB308` ke `#22C55E` | `+4` • **RAMPAS 9** |
| 20 | **KARTU +4 (Biasa)** | `+4` | Tanpa efek tambahan | **6** | Kuning / Hijau | `#EAB308` ke `#22C55E` | `+4` • *Tambah 4* |
| 21 | **KARTU +5 (Skip)** | `+5` | Skip | **1** | Oranye | `#F97316` | `+5` • **LEWATI** |
| 22 | **KARTU +5 (Super Steal)** | `+5` | Super Steal | **1** | Oranye | `#F97316` | `+5` • **RAMPAS 9** |
| 23 | **KARTU +5 (Biasa)** | `+5` | Tanpa efek tambahan | **5** | Oranye | `#F97316` | `+5` • *Tambah 5* |
| 24 | **KARTU +6 (Skip)** | `+6` | Skip | **1** | Merah Oranye | `#EA580C` | `+6` • **LEWATI** |
| 25 | **KARTU +6 (Biasa)** | `+6` | Tanpa efek tambahan | **3** | Merah Oranye | `#EA580C` | `+6` • *Tambah 6* |
| 26 | **KARTU +7 (Biasa)** | `+7` | Tanpa efek tambahan | **3** | Merah Muda | `#EC4899` | `+7` • *Tambah 7* |
| 27 | **KARTU +8 (Super Steal)** | `+8` | Super Steal | **1** | Pink Ungu | `#D946EF` | `+8` • **RAMPAS 9** |
| 28 | **NEW TOTAL: SET TO 0** | `= 0` | Reset Total ke 0 | **4** | Ungu | `#6D28D9` | **SET KE 0** • *Reset Total Jadi 0* |
| 29 | **NEW TOTAL: SET TO 9** | `= 9` | Set Total ke 9 | **4** | Ungu | `#581C87` | **SET KE 9** • *Langsung Jadi 9!* |
| — | **TOTAL KESELURUHAN** | — | — | **91** | — | — | — |

### 3.2 Rekapitulasi Distribusi Efek
- **Kartu Biasa (Angka Murni `-2` s/d `+7`):** `4 + 4 + 2 + 6 + 4 + 6 + 6 + 5 + 3 + 3` = **43 Kartu**
- **Kartu dengan Efek `RAMPAS 9` (*Super Steal*):** `5 + 4 + 4 + 1 + 1 + 1 + 1` = **17 Kartu**
- **Kartu dengan Efek `LEWATI` (*Skip*):** `4 + 3 + 4 + 1 + 1` = **13 Kartu**
- **Kartu dengan Efek `PUTAR BALIK` (*Reverse*):** `4 + 3 + 1 + 1 + 1` = **10 Kartu**
- **Kartu Pengubah Total (`SET KE 0` & `SET KE 9`):** `4 + 4` = **8 Kartu**
- **Total Keseluruhan:** `43 + 17 + 13 + 10 + 8` = **91 Kartu**

---

## 4. Aturan Permainan Resmi (Teks Bahasa Indonesia untuk In-App Rules)

Konten pada bagian ini ditulis siap pakai untuk ditampilkan di menu **"Cara Bermain"** pada layar TV maupun tab panduan di HP pemain.

### 4.1 Tujuan Permainan
Kumpulkan **kartu terbanyak** di **Tumpukan Poin** (*Score Pile*) hingga akhir permainan! Hindari membuat total nilai di meja melebihi angka **9** (**MELEDAK!**), dan paksa lawanmu meledak agar kamu bisa merampas kartu poin mereka.

### 4.2 Persiapan (*Setup*)
1. Sistem mengocok seluruh **91 kartu**.
2. Setiap pemain menerima **4 kartu tertutup** di layar HP masing-masing (rahasia).
3. Setiap pemain juga mendapatkan **4 kartu terbuka** di depan mereka di layar TV sebagai **Tumpukan Poin Awal**.
4. Sisa kartu diletakkan tertutup di tengah meja sebagai **Tumpukan Tarik** (*Draw Pile*).
5. Total nilai meja dimulai dari angka **0**.

### 4.3 Alur Giliran Bermain
Permainan dimulai searah jarum jam dari pemain pertama. Pada setiap giliran:
1. **Buang 1 Kartu:** Pilih dan mainkan 1 kartu dari tanganmu ke **Tumpukan Buangan** (*Discard Pile*).
2. **Hitung Total Nilai:** Total nilai di meja otomatis berubah sesuai nilai atau efek kartu yang kamu mainkan.
3. **Cek Kondisi Meledak (> 9):**
   - Jika total nilai meja **masih kurang dari atau sama dengan 9**, kamu **AMAN!** Kamu otomatis menarik 1 kartu baru dari *Tumpukan Tarik* (agar kartu di tangan tetap 4), lalu giliran berpindah ke pemain berikutnya.
   - Jika total nilai meja **melebihi 9 (10 ke atas)**, kamu **MELEDAK!**

### 4.4 Aturan Meledak (*Bust*) & Rampas Poin
Jika seorang pemain **MELEDAK** (total nilai meja menjadi 10 atau lebih):
1. **Pencurian Poin Standar:** Pemain yang bermain **tepat sebelum** pemain yang meledak berhak merampas **4 kartu** dari *Tumpukan Poin* pemain yang meledak (jika kartu poin korban kurang dari 4, ambil semua yang tersisa).
2. **Sapu Bersih Tumpukan Buangan:** Pemain yang merampas juga mengambil **seluruh kartu** yang ada di *Tumpukan Buangan* dan menambahkannya ke *Tumpukan Poin*-nya sendiri.
3. **Mulai Babak Baru:** Total nilai meja di-reset kembali ke **0**, pemain yang baru saja meledak tetap menarik 1 kartu pengganti (jika *Tumpukan Tarik* masih ada), dan **pemain yang meledak menjadi pemain pertama** yang memulai babak baru.

### 4.5 Penjelasan Kartu Khusus
- **PUTAR BALIK (*Reverse*):** Menambahkan nilai angka kartu ke total meja, lalu **membalik arah putaran giliran** (searah jarum jam berbalik menjadi berlawanan jarum jam, dan sebaliknya).
- **LEWATI (*Skip*):** Menambahkan nilai angka kartu ke total meja, lalu **melewati giliran 1 pemain berikutnya**. *(Dalam permainan 2 pemain, giliran langsung kembali kepadamu).*
- **SET KE 0 (*New Total: Set to 0*):** Mengabaikan angka sebelumnya dan langsung mengubah total nilai meja menjadi **0**.
- **SET KE 9 (*New Total: Set to 9*):** Mengabaikan angka sebelumnya dan langsung mengubah total nilai meja menjadi **9**. Pemain berikutnya berada dalam posisi kritis!
- **RAMPAS 9 (*Super Steal*):** Menambahkan nilai angka kartu ke total meja dan mengaktifkan status **Siaga Rampas 9**. Jika pemain tepat setelahmu langsung **MELEDAK**, kamu berhak merampas hingga **9 kartu** dari *Tumpukan Poin* **siapa saja** (bebas pilih 1 lawan di layar HP-mu, bukan hanya dari pemain yang meledak!) ditambah seluruh *Tumpukan Buangan*. *(Jika pemain setelahmu selamat/tidak meledak, efek Siaga Rampas 9 hangus).*

### 4.6 Akhir Permainan & Penentuan Pemenang
1. Ketika **Tumpukan Tarik (*Draw Pile*) habis (0 kartu)**, pemain tidak lagi menarik kartu baru setelah membuang kartu.
2. Permainan terus berlanjut dalam fase menegangkan hingga salah satu kondisi tercapai:
   - Ada pemain yang **MELEDAK** (proses rampas poin tetap dijalankan terlebih dahulu sebelum skor dihitung), **ATAU**
   - Seorang pemain berhasil **menghabiskan kartu terakhir** di tangannya dengan aman.
3. **Pemenang:** Pemain dengan **jumlah kartu terbanyak** di *Tumpukan Poin* dinyatakan sebagai pemenang!

---

## 5. Tema Putih & Colorful pada Game Catalog dan Pengalaman Scan QR

Karena platform web menampung berbagai pilihan game pesta dalam satu katalog terpadu, **Nine Lives: Edisi Indonesia** mengusung identitas visual **"Putih Cerah & Penuh Warna (*Bright White & Colorful*)"**—perpaduan kanvas putih bersih (`#FFFFFF` / `#F8FAFC`) dengan kartu dan lencana warna-warni cerah dari spektrum 91 kartunya.

### 5.1 Palet Warna Utama Tema (*Theme Tokens*)

| Elemen UI | Kode Hex | Karakter Visual |
| :--- | :---: | :--- |
| **Latar Belakang Utama (*Canvas*)** | `#F8FAFC` / `#FFFFFF` | Putih bersih terang, segar, dan tidak melelahkan mata. |
| **Permukaan Kartu & Panel (*Surface*)** | `#FFFFFF` | Kartu putih dengan border halus `#E2E8F0` dan bayangan lembut (*soft drop shadow*). |
| **Teks Utama & Judul** | `#0F172A` | Hitam slate gelap kontras tinggi untuk keterbacaan jarak jauh. |
| **Teks Sekunder / Keterangan** | `#475569` | Abu-abu slate terbaca jelas di atas permukaan putih. |
| **Aksen Utama (*Brand Accent*)** | `#7C3AED` (Ungu Cerah) | Dipadukan dengan gradasi pelangi kartu (`#2563EB`, `#16A34A`, `#F59E0B`, `#F97316`). |
| **Zona Aman (`-2` s/d `5`)** | `#10B981` (Hijau Zamrud) | Latar pil hijau pastel `#ECFDF5` dengan teks `#047857`. |
| **Zona Waspada (`6` s/d `7`)** | `#F59E0B` (Kuning Amber) | Latar pil kuning pastel `#FFFBEB` dengan teks `#B45309`. |
| **Zona Kritis (`8`)** | `#F97316` (Oranye Cerah) | Latar pil oranye pastel `#FFF7ED` dengan teks `#C2410C`. |
| **Batas Bahaya (`9`) & MELEDAK** | `#EF4444` (Merah Menyala) | Latar peringatan merah pastel `#FEF2F2` atau kilat merah `#EF4444` saat meledak. |

### 5.2 Tampilan di Halaman Game Catalog (*Uniform Catalog Card*)
Kartu katalog dirancang mengikuti struktur grid seragam platform agar sejajar rapi dengan game lain:
1. **Cover / Thumbnail Kartu (Rasio 16:9, 100% CSS/SVG):**
   - Latar belakang putih bersih (`#FFFFFF`) dengan pola titik-titik (*confetti dots*) warna-warni lembut (ungu, biru, hijau, kuning, oranye, pink) serta angka samar `0–9`.
   - Di tengah cover terdapat ilustrasi 3 kartu kipas penuh warna dengan bingkai putih rapi: kartu **`-2` (Ungu)**, **`+4` (Kuning-Hijau)**, dan kartu depan **`SET KE 9` (Ungu Gelap)** lengkap dengan lencana pil merah cerah bertuliskan **`BATAS: 9`**.
   - **Interaksi Hover / Fokus:** Kartu kipas melebar halus dan bayangan kartu berubah menjadi kilau warna-warni lembut.
2. **Header & Tagline:**
   - **Judul Game:** `Nine Lives: Edisi Indonesia` (warna gelap `#0F172A`).
   - **Subjudul (1 baris):** *Hitung sampai 9, jangan sampai meledak!*
3. **Baris Metadata (*Colorful Pastel Badge Pills*):**
   - `👥 2–8 Pemain` *(Pil Ungu Pastel)*
   - `⏱️ 15–20 Menit` *(Pil Biru Pastel)*
   - `🃏 Kartu Taktis` *(Pil Hijau Pastel)*
   - `📺 TV + HP` *(Pil Oranye Pastel)*
4. **Tombol Aksi Katalog:**
   - **Tombol Utama:** `Mainkan di TV` (tombol solid Ungu/Biru cerah dengan teks putih).
   - **Tombol Sekunder:** `Cara Main` (tombol putih dengan border `#CBD5E1` untuk membuka modal aturan ringkas).

### 5.3 Tampilan Layar TV Saat Lobi QR (*Host Lobby*)
- **Latar Putih Cerah & Kartu QR Pelangi:** Layar TV menampilkan latar putih bersih `#F8FAFC` dengan kartu utama putih di tengah berisi **QR Code** yang dibingkai gradasi pelangi 5 warna (`#7C3AED` $ightarrow$ `#2563EB` $ightarrow$ `#16A34A` $ightarrow$ `#F59E0B` $ightarrow$ `#EF4444`) dan penanda angka **`0`** hingga **`9`** di sudut bingkai.
- **Identitas Game & Kode Room:**
  - Pil warna-warni di atas: **`NINE LIVES • EDISI INDONESIA`**
  - Kode Room besar dengan font *monospace* gelap di dalam kotak putih berbingkai biru/ungu (contoh: **`9L-482`**).
  - Instruksi singkat: *"Scan QR pakai kamera HP untuk ambil 4 kartumu"*.
- **Daftar Kursi Pemain (*Colorful Player Pods*):** Setiap pemain yang bergabung tampil sebagai kartu putih bersih dengan aksen bar atas berwarna cerah sesuai warna pilihan pemain tersebut.

### 5.4 Tampilan Layar HP Saat QR Ter-scan (`/play/[roomCode]`)
Dirancang untuk **1 layar penuh tanpa *scroll*** dengan nuansa putih bersih dan ceria:
1. **Header Identitas Game (Auto-Themed):**
   - Kartu header putih dengan aksen pita warna-warni di bagian atas, ikon kartu angka `9`, judul **`Nine Lives: Edisi Indonesia`**, dan pil status room: *"Bergabung ke Room **9L-482**"*.
2. **Input Nama Panggilan:**
   - Kolom input putih berbingkai jelas (`placeholder="Masukkan nama panggilan..."`, maksimal 12 karakter).
3. **Pemilih Warna Kartu Pemain:**
   - 6 pilihan lingkaran warna solid cerah (**Ungu `#7C3AED`**, **Biru `#2563EB`**, **Hijau `#16A34A`**, **Kuning `#EAB308`**, **Oranye `#F97316`**, **Pink `#EC4899`**). Warna yang sudah dipilih pemain lain otomatis diberi tanda centang/kunci agar warna tiap pemain di TV mudah dibedakan.
4. **Tombol Utama & Akses Aturan Kilat:**
   - **CTA Utama:** **`AMBIL KARTU & MASUK LOBBY`** (aktif setelah nama diisi).
   - **Tautan Bawah:** `📖 Baca Aturan Kilat (30 Detik)` — membuka *bottom sheet* putih bersih berisi ringkasan aturan main Bahasa Indonesia.
5. **Layar Ruang Tunggu di HP (Setelah Masuk):**
   - Menampilkan 4 punggung kartu berpola warna-warni di atas latar putih bertuliskan *"Menunggu Host memulai permainan..."*, serta tombol **`MULAI PERMAINAN`** khusus di HP pemain pertama (Host) apabila room sudah terisi minimal 2 pemain.

---

## 6. Spesifikasi Layar TV (Host Board Display — Mode Ketegangan / Opsi B)

Layar TV dirancang untuk resolusi **1920x1080 (Full HD)** maupun **4K** dengan tata letak tunggal tanpa *scroll*, latar putih bersih `#F8FAFC`, dan kontras tinggi yang mudah terbaca dari jarak 2–4 meter.

### 6.1 Tata Letak Zona Layar TV

```
+-----------------------------------------------------------------------------------+
| [ROOM: 9L-482]   NINE LIVES: EDISI INDONESIA        [? ATURAN] [🔊 AUDIO] [⚙️]    |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|   [PEMAIN 1]                     +-----------------------+         [PEMAIN 2]     |
|   Kartu Tangan: 4                |   ARAH PUTARAN: ↻     |         Kartu Tangan: 4|
|   Tumpukan Poin: 6               |                       |         Tumpukan Poin: 4|
|                                  |    TOTAL MEJA:        |                        |
|                                  |         7             |                        |
|   [PEMAIN 6]                     |     (Batas: 9)        |         [PEMAIN 3]     |
|   Kartu Tangan: 4                +-----------------------+         Kartu Tangan: 4|
|   Tumpukan Poin: 9                 |                   |           Tumpukan Poin: 2|
|                              [DRAW PILE]         [DISCARD PILE]                   |
|                              Sisa: 38 Kartu      Jarahan: 6 Kartu                 |
|   [PEMAIN 5]                 Kartu ke-21/59      Terakhir: +3 LEWATI              |
|   Kartu Tangan: 4                                                  [PEMAIN 4]     |
|   Tumpukan Poin: 4               [BANNER STATUS: GILIRAN RAKA]     Kartu Tangan: 4|
|                                                                    Tumpukan Poin: 8|
+-----------------------------------------------------------------------------------+
```

### 6.2 Detail Komponen Visual TV (Opsi B — Mode Ketegangan)
1. **Meteran Total Meja (Pusat Perhatian):**
   - Kartu lingkaran/persegi bulat putih besar di tengah layar dengan cincin warna tebal yang berubah dinamis sesuai tingkat bahaya:
     - **Total `-2` s/d `5` (Zona Aman):** Cincin & angka Hijau Zamrud (`#10B981`).
     - **Total `6` s/d `7` (Zona Waspada):** Cincin & angka Kuning Amber (`#F59E0B`), latar kartu `#FFFBEB`.
     - **Total `8` (Zona Kritis):** Cincin & angka Oranye Cerah (`#F97316`), latar kartu `#FFF7ED` dengan animasi denyut pelan.
     - **Total `9` (Ujung Tanduk):** Cincin & angka Merah Menyala (`#EF4444`), latar kartu `#FEF2F2` dengan efek getar halus.
     - **Total `> 9` (MELEDAK!):** Layar kilat merah cerah menampilkan animasi ledakan, angka akhir yang membuat meledak (misal `11!`), dan nama pemain yang meledak.
2. **Pelacak Posisi & Sisa Kartu (*Card Position & Deck Tracker*):**
   - **Sisa Kartu *Draw Pile*:** Menampilkan jumlah kartu tertutup yang masih tersisa (misal: `38 Kartu Tersisa`).
   - **Penghitung Urutan / Posisi Kartu:** Menampilkan progres kartu yang telah dimainkan/ditarik dari total tumpukan *Draw Pile* awal (misal: `Kartu ke-21 dari 59`).
   - **Prinsip Opsi B (Menjaga Ketegangan):** TV **tidak** menampilkan daftar atau statistik kartu apa saja yang sudah keluar, sehingga pemain tetap mengandalkan ingatan mereka sendiri.
3. **Tumpukan Buangan & Potensi Jarahan (*Discard Pile*):**
   - Menampilkan visual **1 kartu teratas** yang baru saja dimainkan (lengkap dengan warna asli cerah, bingkai putih, angka, dan label efeknya).
   - Menampilkan pil warna-warni mencolok **"Potensi Jarahan: X Kartu"** di atas tumpukan buangan.
4. **Indikator Arah Putaran & Status Aktif:**
   - Cincin panah melingkar di sekitar meteran angka yang berputar searah jarum jam (`↻`) atau berbalik arah secara dramatis (`↺`) saat kartu **PUTAR BALIK** dimainkan.
   - Jika kartu **RAMPAS 9** baru saja dimainkan dan masih aktif untuk giliran saat ini, muncul pil peringatan warna ungu-emas: **`⚡ SIAGA RAMPAS 9 (Milik [Nama Pemain])`**.
5. **Kartu Status Pemain (*Player Pods*):**
   - Tersusun melingkar mengikuti urutan duduk/giliran dengan latar putih bersih `#FFFFFF`, border warna pemain saat gilirannya aktif, ikon jumlah kartu di tangan (`🂠 x4`), dan angka besar **Tumpukan Poin (`🏆 X Kartu`)**.

---

## 7. Spesifikasi Layar HP (Mobile Web Controller)

Antarmuka HP dirancang *mobile-first* (orientasi portrait), berlatar putih bersih `#F8FAFC`, responsif di berbagai ukuran layar ponsel, tanpa memerlukan instalasi aplikasi.

### 7.1 Antarmuka Bermain Utama di HP
1. **Bar Status Atas (*Mini-HUD*):**
   - Kartu putih ringkas di atas layar menampilkan **Total Meja Saat Ini** (`Total: 7 / 9` dengan warna sesuai tingkat bahaya), **Skor Poin Pribadi** (`Poin: 6`), serta tombol ikon **`[?]` (Aturan Main)** dan **`[⚙️]` (Keluar/Refresh)**.
2. **Banner Giliran:**
   - Saat menunggu: Kartu putih tenang bertuliskan *"Menunggu giliran **Budi**..."*.
   - Saat giliran sendiri: Banner warna cerah kontras tinggi **"GILIRAN KAMU! Pilih 1 kartu untuk dibuang"** disertai getaran *haptic* singkat di HP.
3. **Area 4 Kartu Tangan (*Rendered Colorful Card Hand*):**
   - Menampilkan hingga 4 kartu milik pemain dalam tata letak grid 2x2 atau kipas yang mudah dijangkau jempol.
   - Setiap kartu memiliki bingkai luar putih bersih dan isi kartu warna-warni cerah sesuai palet dek asli (Ungu, Biru, Hijau, Kuning, Oranye, Merah Oranye, Merah Muda, Pink Ungu), angka besar di sudut dan tengah, serta label efek Bahasa Indonesia (`PUTAR BALIK`, `LEWATI`, `RAMPAS 9`, `SET KE 0`, `SET KE 9`).
   - **Konfirmasi 2-Langkah (*Tap to Preview* lalu *Tap "Buang Kartu Ini"*):** Saat kartu diketuk sekali, kartu terangkat dan menampilkan kotak pratinjau hasil (misal: *"Total akan menjadi **9** (Aman)"* berlatar hijau/kuning pastel, atau *"Total akan menjadi **11** (⚠️ KAMU AKAN MELEDAK!)"* berlatar merah pastel), lalu tombol **"BUANG KARTU INI"** muncul untuk mengeksekusi.
4. **Modal Pemilihan Target *RAMPAS 9* (*Super Steal Modal*):**
   - Ketika pemain berstatus *Siaga Rampas 9* berhasil membuat pemain berikutnya meledak, muncul modal putih bersih dengan header ungu-emas di HP pemilik *Rampas 9*:
     - Judul: **"RAMPAS 9 BERHASIL! Pilih 1 lawan untuk dirampas hingga 9 kartu poinnya:"**
     - Daftar seluruh lawan beserta jumlah *Tumpukan Poin* mereka saat ini.
     - *Countdown timer* **10 detik** (jika waktu habis, sistem otomatis memilih lawan dengan *Tumpukan Poin* terbanyak).

---

## 8. Desain Audio & Efek Suara TV (*TV Sound Engine*)

Seluruh efek suara diputar terpusat melalui **speaker TV** dengan tombol *Mute/Unmute* di sudut layar TV:

| Momen / Kejadian | Efek Suara (*SFX*) | Tujuan Pengalaman Pemain |
| :--- | :--- | :--- |
| **Kartu Biasa Dimainkan** | *Card flick / crisp snap* | Memberi umpan balik taktil setiap giliran berjalan. |
| **PUTAR BALIK (*Reverse*)** | *Record rewind / whoosh balik* | Menegaskan perubahan arah putaran secara instan. |
| **LEWATI (*Skip*)** | *Jump / boing taktis* | Memberi sinyal audio bahwa 1 pemain dilewati. |
| **SET KE 0 / SET KE 9** | *Power down (0)* / *Alarm chime (9)* | Menandai perubahan total angka yang drastis. |
| **RAMPAS 9 Dipasang** | *Electric charge / tension hum* | Meningkatkan ketegangan untuk pemain berikutnya. |
| **Total Meja = 8** | *Heartbeat* pelan (60 BPM) | Memicu detak jantung pemain saat mendekati batas. |
| **Total Meja = 9** | *Heartbeat* cepat (120 BPM) + *low siren* | Tekanan psikologis maksimal di ujung tanduk. |
| **MELEDAK (*Bust > 9*)** | *Dramatic explosion + glass shatter* | Klimaks babak saat pemain gagal menahan angka maksimal 9. |
| **Rampas Kartu Poin** | *Coin/card sweep* | Kepuasan audio saat kartu poin berpindah ke pencuri. |
| **Akhir Permainan** | *Victory fanfare* | Selebrasi pemenang dengan kartu terbanyak. |

---

## 9. Spesifikasi Data & Logika Mesin Permainan (*State Machine*)

### 9.1 Skema Entitas Data Utama
1. **Entitas Kartu (*Card*):**
   - `id`: Pengenal unik kartu (`card_01` sampai `card_91`).
   - `label`: Teks utama kartu (`-2` sampai `+8`, `SET KE 0`, `SET KE 9`).
   - `value`: Nilai numerik (`-2` sampai `+8`, atau `0` untuk kartu pengubah total).
   - `effect`: Jenis efek (`NONE`, `REVERSE`, `SKIP`, `SUPER_STEAL`, `SET_TO_0`, `SET_TO_9`).
   - `colorTheme` & `gradientHex`: Warna asli kartu untuk rendering UI.
   - `indonesianTitle` & `indonesianDesc`: Judul dan deskripsi efek berbahasa Indonesia.
2. **Entitas Pemain (*Player*):**
   - `id`, `token` (untuk *reconnection*), `name`, `avatarColorHex`, `seatIndex`.
   - `hand` (daftar kartu tangan — privat hanya dikirim ke HP pemain terkait) & `handCount` (publik di TV).
   - `scorePile` (tumpukan kartu poin) & `scoreCount` (jumlah kartu poin — publik di TV).
   - `isConnected`: Status koneksi real-time pemain.
3. **Entitas Ruang Permainan (*Room State*):**
   - `roomCode`, `phase` (`LOBBY`, `PLAYING`, `SUPER_STEAL_SELECT`, `BUST_ANIMATION`, `GAME_OVER`).
   - `players`, `currentTurnIndex`, `direction` (`1` searah jarum jam / `-1` berlawanan arah).
   - `currentTotal` (nilai meja aktif), `drawPileCount` (sisa kartu tarik), `initialDrawPileCount`, `cardsPlayedFromDeck` (urutan posisi kartu ke-X dari Y).
   - `discardPileCount` (jumlah kartu jarahan), `topDiscardCard`, `activeSuperStealByPlayerId`, `lastPlayedByPlayerId`, `bustPlayerId`.

### 9.2 Alur Validasi & Transisi Giliran
1. **Validasi Giliran:** Server memverifikasi bahwa aksi buang kartu berasal dari pemain yang sedang mendapat giliran dan fase permainan berstatus `PLAYING`.
2. **Kalkulasi Total Baru:**
   - Kartu `SET_TO_0` mengubah total langsung menjadi `0`.
   - Kartu `SET_TO_9` mengubah total langsung menjadi `9`.
   - Kartu lainnya menjumlahkan `currentTotal + card.value`.
3. **Evaluasi *Bust* (`newTotal > 9`):**
   - **Jika Aman (`newTotal <= 9`):** Kartu masuk ke *Discard Pile*, pemain menarik 1 kartu dari *Draw Pile* (jika masih ada), status `activeSuperStealByPlayerId` diperbarui, efek `REVERSE` atau `SKIP` diterapkan, lalu cek apakah *Draw Pile* dan tangan pemain sudah habis (`GAME_OVER`) atau lanjut ke giliran berikutnya.
   - **Jika Meledak (`newTotal > 9`):** Kartu masuk ke *Discard Pile*, pemain yang meledak tetap menarik 1 kartu pengganti (jika *Draw Pile* masih ada). Jika `activeSuperStealByPlayerId` aktif (dan bukan pemain yang meledak sendiri), masuk ke fase `SUPER_STEAL_SELECT` (maks. 10 detik) untuk merampas hingga 9 kartu poin target pilihan + seluruh *Discard Pile*. Jika tidak aktif, pemain sebelum yang meledak otomatis merampas hingga 4 kartu poin korban + seluruh *Discard Pile*. Setelah itu total di-reset ke `0`, cek akhir permainan jika *Draw Pile* habis, atau mulai babak baru dari pemain yang baru saja meledak.

---

## 10. Edge Cases & Penanganan Kondisi Khusus

| Skenario Khusus | Aturan & Perilaku Sistem |
| :--- | :--- |
| **Total menjadi negatif (`-1` atau `-2`)** | Diperbolehkan secara matematis (misal total `0` dimainkan `-2` menjadi `-2`). Pemain tetap aman karena kondisi meledak hanya jika total melebihi `9`. |
| **Tumpukan Poin korban `< 4` (atau `< 9`)** | Sistem mengambil seluruh sisa kartu poin yang dimiliki korban tanpa menyebabkan error nilai negatif. |
| **Kartu `LEWATI` (*Skip*) pada 2 Pemain** | Melewati lawan sehingga giliran langsung kembali ke pemain yang baru membuang kartu *Skip*. |
| **Kartu `PUTAR BALIK` (*Reverse*) pada 2 Pemain** | Indikator arah di TV berbalik, dan giliran berpindah ke lawan seperti biasa (bukan *Skip*). |
| **Pemain Terputus / *Disconnect* di Tengah Game** | Kursi pemain ditandai *Menghubungkan Ulang* di TV. Jika dalam 45 detik tidak kembali, Host dapat mengeluarkan pemain (kartu tangannya dikembalikan & dikocok ke *Draw Pile*). |
| **Skor Seri di Akhir Permainan (*Tie-Breaker*)** | Jika dua pemain atau lebih memiliki jumlah kartu *Tumpukan Poin* tertinggi yang sama, sistem menampilkan status **Juara Bersama**. |
