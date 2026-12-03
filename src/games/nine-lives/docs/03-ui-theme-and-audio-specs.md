# 03 — Tema, Tampilan TV/HP, dan Desain Suara

Sumber: PRD §5–8, disalin dengan penyesuaian platform. Catatan adaptasi ada di kotak "Adaptasi" di tiap bagian; teks selain itu adalah PRD apa adanya.

> **Adaptasi umum:** kode room `9L-482` pada contoh di bawah menjadi kode room platform (6 karakter, misalnya `K7M2QX`). Tema hanya mengatur `--game-accent` dan `--game-accent-ink` di UI kit platform; token putih/colorful lainnya adalah CSS khusus game (seperti tema Classic Noir milik Undercover). Emoji di kartu/pil boleh diganti ikon SVG agar konsisten dengan `UI_STYLE_GUIDE.md`.

## 1. Tema Putih & Colorful, Katalog, dan Pengalaman Scan QR

Karena platform web menampung berbagai pilihan game pesta dalam satu katalog terpadu, **Nine Lives: Edisi Indonesia** mengusung identitas visual **"Putih Cerah & Penuh Warna (*Bright White & Colorful*)"**—perpaduan kanvas putih bersih (`#FFFFFF` / `#F8FAFC`) dengan kartu dan lencana warna-warni cerah dari spektrum 91 kartunya.

### 1.1 Palet Warna Utama Tema (*Theme Tokens*)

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

### 1.2 Tampilan di Halaman Game Catalog (*Uniform Catalog Card*)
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

### 1.3 Tampilan Layar TV Saat Lobi QR (*Host Lobby*)
- **Latar Putih Cerah & Kartu QR Pelangi:** Layar TV menampilkan latar putih bersih `#F8FAFC` dengan kartu utama putih di tengah berisi **QR Code** yang dibingkai gradasi pelangi 5 warna (`#7C3AED` → `#2563EB` → `#16A34A` → `#F59E0B` → `#EF4444`) dan penanda angka **`0`** hingga **`9`** di sudut bingkai.
- **Identitas Game & Kode Room:**
  - Pil warna-warni di atas: **`NINE LIVES • EDISI INDONESIA`**
  - Kode Room besar dengan font *monospace* gelap di dalam kotak putih berbingkai biru/ungu (contoh: **`9L-482`**).
  - Instruksi singkat: *"Scan QR pakai kamera HP untuk ambil 4 kartumu"*.
- **Daftar Kursi Pemain (*Colorful Player Pods*):** Setiap pemain yang bergabung tampil sebagai kartu putih bersih dengan aksen bar atas berwarna cerah sesuai warna pilihan pemain tersebut.

### 1.4 Tampilan Layar HP Saat QR Ter-scan (`/play/[roomCode]`)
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

> **Adaptasi 1.2 / 1.4:** kartu katalog memakai `GameCatalogCard` platform (game hanya mengirim metadata, aksen, artwork). Tombol "Mainkan di TV" menjadi aksi buat room platform dan tetap tersembunyi selama status "Segera hadir". Layar masuk HP memakai alur join room yang sudah ada, bukan route `/play/[roomCode]` baru.
>
> **Adaptasi 1.4 (warna pemain):** PRD hanya memberi 6 warna, padahal pemain hingga 8. Diputuskan (K2): tambahkan **Cyan `#06B6D4`** dan **Lime `#84CC16`** (merah dihindari karena menandakan meledak). Warna yang sudah dipakai pemain lain terkunci. Pilihan warna perlu perubahan platform (lihat `04` §6).

---

## 2. Spesifikasi Layar TV (Mode Ketegangan / Opsi B)

Layar TV dirancang untuk resolusi **1920x1080 (Full HD)** maupun **4K** dengan tata letak tunggal tanpa *scroll*, latar putih bersih `#F8FAFC`, dan kontras tinggi yang mudah terbaca dari jarak 2–4 meter.

### 2.1 Tata Letak Zona Layar TV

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

### 2.2 Detail Komponen Visual TV (Opsi B — Mode Ketegangan)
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

> **Adaptasi:** TV bersifat opsional di PartyQuest (K7) dan hanya membaca `publicView`. Tanpa TV, papan di atas tersedia di HP sebagai panel setengah layar (lihat bagian 3). Penentuan perangkat suara: TV jika terpasang, kalau tidak HP Host.

---

## 3. Spesifikasi Layar HP (Mobile Web Controller)

Antarmuka HP dirancang *mobile-first* (orientasi portrait), berlatar putih bersih `#F8FAFC`, responsif di berbagai ukuran layar ponsel, tanpa memerlukan instalasi aplikasi.

### 3.1 Antarmuka Bermain Utama di HP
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

> **Panel meja setengah layar (K7):** tombol `Lihat meja` di mini-HUD membuka bottom sheet setinggi sekitar setengah layar (dapat ditutup dengan geser ke bawah atau ketuk di luar), berisi papan TV versi vertikal: total meja dengan cincin warna bahaya, arah putaran, kartu teratas Discard Pile dan `Potensi Jarahan`, sisa Draw Pile dan `Kartu ke-X dari Y`, serta daftar pemain dengan jumlah kartu tangan, Tumpukan Poin, dan sisa jam. Tetap Mode Ketegangan: tidak ada daftar kartu yang sudah keluar. Saat TV terpasang, tombol ini tetap ada tetapi tidak wajib dipakai.
>
> **Adaptasi:** pratinjau hasil dihitung di klien dari tangan sendiri dan total publik; server tetap memvalidasi dan menghitung ulang saat intent `play-card`. Jam catur (K3): banner giliran menampilkan sisa waktu pemain itu (bawaan 3 menit total, host dapat mengubah). Jam hanya berjalan di gilirannya dan berhenti saat ia membuang kartu. Sisa waktu semua pemain tampil di pod TV dan HUD HP; di bawah 30 detik ada peringatan visual.

---

## 4. Desain Audio & Efek Suara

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

> **Adaptasi:** SFX berupa berkas statis di `public/audio/nine-lives/` (tidak ada TTS). Hanya satu perangkat yang memutar (TV bila terpasang, kalau tidak HP Host), dengan tombol bisu/aktif memakai ikon (konsisten dengan Werewolf). Detak jantung pada total 8 dan 9 berulang selama total itu aktif dan berhenti ketika total berubah.
