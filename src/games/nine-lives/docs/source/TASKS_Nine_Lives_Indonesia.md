# Rencana Pengerjaan (Task Breakdown)
## Nine Lives: Edisi Indonesia — Tema Putih & Colorful

> **STATUS DOKUMEN:** Rencana Task Tahap Pra-Implementasi (**Belum ada file kode yang dibuat**). Pengerjaan coding baru akan dimulai setelah daftar task di bawah ini disetujui.

---

## Ringkasan Tahapan Kerja

| Fase / Epic | Fokus Utama | Jumlah Task | Status |
| :--- | :--- | :---: | :---: |
| **Epic 1** | Konfigurasi Tema Putih & Colorful + Master Data 91 Kartu | 3 Task | `[ ] Belum Mulai` |
| **Epic 2** | Game Engine & State Machine (Server-Authoritative) | 4 Task | `[ ] Belum Mulai` |
| **Epic 3** | Sistem Room, QR Code, & Sinkronisasi Real-Time | 3 Task | `[ ] Belum Mulai` |
| **Epic 4** | UI Game Catalog & Halaman Scan-to-Join HP | 3 Task | `[ ] Belum Mulai` |
| **Epic 5** | Layar Utama TV (Mode Ketegangan Opsi B) & Sound Engine | 4 Task | `[ ] Belum Mulai` |
| **Epic 6** | Kontroler HP, Pratinjau Kartu, & Modal Rampas 9 | 4 Task | `[ ] Belum Mulai` |
| **Epic 7** | Pengujian Aturan, Edge Cases, & Simulasi Multi-Pemain | 3 Task | `[ ] Belum Mulai` |
| **TOTAL** | **Seluruh Lingkup MVP Nine Lives: Edisi Indonesia** | **24 Task** | **`[ ] Menunggu Persetujuan`** |

---

## Epic 1: Konfigurasi Tema Putih & Colorful + Master Data 91 Kartu

- [ ] **TASK-1.1 — Definisi Token Tema Putih & Colorful (`GameThemeConfig`)**
  - **Deskripsi:** Menyusun konfigurasi warna latar putih bersih (`#FFFFFF` / `#F8FAFC`), permukaan kartu putih dengan *soft shadow*, teks kontras tinggi (`#0F172A`), pil status warna-warni pastel, dan spektrum warna kartu untuk dipakai bersama di Game Catalog, Layar TV, dan Layar HP.
  - **Kriteria Selesai:** Seluruh token warna terdefinisi rapi dan siap dipakai komponen katalog serta lobi QR tanpa hardcoded color yang berantakan.

- [ ] **TASK-1.2 — Penyusunan Master Data 91 Kartu & Label Bahasa Indonesia**
  - **Deskripsi:** Mendaftarkan seluruh 29 varian kartu dengan jumlah tepat **91 kartu** (`-2` sampai `+8`, `SET KE 0` 4x, `SET KE 9` 4x), nilai modifikasi, efek khusus (`PUTAR BALIK`, `LEWATI`, `RAMPAS 9`, `SET KE 0`, `SET KE 9`), serta palet warna asli masing-masing kartu.
  - **Kriteria Selesai:** Validasi otomatis memastikan total kartu berjumlah tepat 91 dengan rincian 43 kartu biasa, 17 *Rampas 9*, 13 *Lewati*, 10 *Putar Balik*, dan 8 kartu pengubah total.

- [ ] **TASK-1.3 — Konten Statis Panduan Aturan Permainan Bahasa Indonesia**
  - **Deskripsi:** Menyiapkan struktur konten panduan aturan resmi berbahasa Indonesia (Tujuan, Persiapan, Giliran, Aturan Meledak & Rampas Poin, Penjelasan Kartu Khusus, Akhir Permainan) untuk modal aturan di TV dan *bottom sheet* di HP.
  - **Kriteria Selesai:** Teks aturan lengkap tersedia dalam komponen modal yang dapat diakses dari katalog, lobi, maupun saat permainan berlangsung.

---

## Epic 2: Game Engine & State Machine (Server-Authoritative)

- [ ] **TASK-2.1 — Logika Inisialisasi Room, Pengocokan, & Pembagian Awal**
  - **Deskripsi:** Membuat fungsi setup permainan untuk 2–8 pemain: mengocok 91 kartu, membagikan 4 kartu tertutup ke tangan tiap pemain, 4 kartu terbuka ke *Tumpukan Poin* tiap pemain, serta menempatkan sisanya ke *Draw Pile* dengan pencatat posisi kartu (`Kartu ke-X dari Y`).
  - **Kriteria Selesai:** Rasio kartu terbagi dan sisa *Draw Pile* akurat untuk simulasi 2 hingga 8 pemain (termasuk opsi *Quick Deck* untuk 2 pemain).

- [ ] **TASK-2.2 — Kalkulator Nilai Meja & Resolver Efek Kartu Khusus**
  - **Deskripsi:** Mengimplementasikan perhitungan total nilai saat kartu dimainkan (`+` / `-` / `SET KE 0` / `SET KE 9`), pembalikan arah giliran (`PUTAR BALIK`), pelompatan giliran (`LEWATI`), dan aktivasi status `Siaga Rampas 9` (`RAMPAS 9`).
  - **Kriteria Selesai:** Semua kombinasi kartu menghasilkan total nilai dan urutan pemain berikutnya yang sesuai aturan resmi.

- [ ] **TASK-2.3 — Logika Meledak (*Bust > 9*) & Mekanisme Rampas Poin**
  - **Deskripsi:** Mengimplementasikan deteksi `total > 9`, transfer maksimal 4 kartu poin dari pemain yang meledak + seluruh *Discard Pile* ke pemain sebelumnya, atau transisi ke fase pemilihan target (`SUPER_STEAL_SELECT`) untuk merampas hingga 9 kartu poin dari lawan pilihan.
  - **Kriteria Selesai:** Perpindahan kartu poin dan *Discard Pile* berjalan akurat tanpa error meski stok kartu poin korban kurang dari 4 atau 9, serta reset total meja ke `0` dengan pemain yang meledak sebagai pembuka babak baru.

- [ ] **TASK-2.4 — Deteksi Akhir Permainan & Penentuan Pemenang**
  - **Deskripsi:** Mengatur perilaku saat *Draw Pile* mencapai `0` kartu (berhenti menarik kartu baru), mengakhiri sesi saat ada pemain meledak atau kartu tangan habis, dan menghitung pemenang berdasarkan jumlah kartu terbanyak di *Tumpukan Poin*.
  - **Kriteria Selesai:** Permainan otomatis berakhir pada kondisi yang tepat dan menampilkan klasemen akhir beserta status seri jika skor tertinggi sama.

---

## Epic 3: Sistem Room, QR Code, & Sinkronisasi Real-Time

- [ ] **TASK-3.1 — Manajemen Room & Pembuatan Kode Room Unik**
  - **Deskripsi:** Membuat endpoint/handler pembuatan room baru yang mengikat preset tema `nine-lives`, menghasilkan kode room unik (contoh: `9L-482`), dan menyimpan state room di server.
  - **Kriteria Selesai:** Host dapat membuat room dari halaman katalog dan langsung diarahkan ke layar lobi TV.

- [ ] **TASK-3.2 — Kanal Sinkronisasi Real-Time TV & HP**
  - **Deskripsi:** Menghubungkan layar TV dan HP pemain melalui komunikasi real-time dengan pemisahan payload publik (untuk TV) dan payload privat (kartu tangan khusus masing-masing HP pemain).
  - **Kriteria Selesai:** Setiap aksi buang kartu di HP langsung memperbarui tampilan TV dalam waktu kurang dari 100ms tanpa membocorkan kartu tangan pemain lain.

- [ ] **TASK-3.3 — Sistem Pemulihan Koneksi (*Reconnection Token*)**
  - **Deskripsi:** Menyimpan token sesi pemain di browser HP agar pemain yang layar ponselnya terkunci atau ter-refresh otomatis masuk kembali ke kursi dan pegangan kartunya.
  - **Kriteria Selesai:** Refresh halaman HP di tengah permainan tidak menghilangkan kartu tangan maupun skor pemain.

---

## Epic 4: UI Game Catalog & Halaman Scan-to-Join HP (Tema Putih & Colorful)

- [ ] **TASK-4.1 — Komponen Kartu Katalog Seragam (*Uniform Catalog Card*)**
  - **Deskripsi:** Membangun kartu katalog game dengan cover 16:9 berlatar putih bersih, pola titik warna-warni, ilustrasi 3 kartu kipas (`-2`, `+4`, `SET KE 9`) + lencana `BATAS: 9`, pil metadata pastel, serta tombol `Mainkan di TV` dan `Cara Main`.
  - **Kriteria Selesai:** Tampilan kartu katalog proporsional, responsif, dan seragam dengan standar kartu katalog platform.

- [ ] **TASK-4.2 — Layar Lobi TV dengan Bingkai QR Pelangi `0–9`**
  - **Deskripsi:** Membangun tampilan lobi TV berlatar putih cerah dengan QR Code otomatis mengarah ke `/play/[roomCode]`, bingkai gradasi spektrum kartu `0–9`, kode room besar, dan daftar *player pods* yang muncul secara real-time.
  - **Kriteria Selesai:** Pemindaian QR dari kamera HP langsung membuka halaman gabung bertema putih & colorful untuk room tersebut.

- [ ] **TASK-4.3 — Layar Bergabung & Ruang Tunggu HP (`/play/[roomCode]`)**
  - **Deskripsi:** Membangun antarmuka mobile 1 layar penuh tanpa *scroll* dengan input nama panggilan, pemilih 6 warna kartu solid (mengunci warna yang sudah dipakai pemain lain), tombol akses aturan kilat 30 detik, dan layar tunggu 4 kartu tertutup dengan tombol `MULAI PERMAINAN` untuk Host.
  - **Kriteria Selesai:** Pemain baru dapat bergabung kurang dari 10 detik setelah scan QR dan melihat warna pilihannya muncul di TV.

---

## Epic 5: Layar Utama TV (Mode Ketegangan Opsi B) & Sound Engine

- [ ] **TASK-5.1 — Meteran Total Meja Dinamis (`-2` s/d `9` & Animasi Meledak)**
  - **Deskripsi:** Membangun komponen meteran angka raksasa di tengah layar TV putih bersih dengan perubahan cincin warna otomatis (Hijau Aman, Kuning Waspada, Oranye Kritis, Merah Ujung Tanduk di angka `9`, dan layar kilat ledakan saat `> 9`).
  - **Kriteria Selesai:** Transisi angka dan warna bahaya terlihat jelas dari jarak 3–4 meter tanpa mengurangi keterbacaan.

- [ ] **TASK-5.2 — Pelacak Posisi Kartu, Sisa *Draw Pile*, & *Discard Pile* (Opsi B)**
  - **Deskripsi:** Menampilkan sisa kartu di *Draw Pile*, penghitung posisi urutan (`Kartu ke-X dari Y`), kartu teratas di *Discard Pile*, serta pil `Potensi Jarahan: X Kartu` tanpa menampilkan daftar kartu yang sudah keluar.
  - **Kriteria Selesai:** Penghitung posisi kartu bertambah akurat setiap kali pemain menarik kartu dari *Draw Pile*.

- [ ] **TASK-5.3 — Tata Letak Melingkar *Player Pods* & Indikator Arah Putaran**
  - **Deskripsi:** Menampilkan posisi pemain melingkar di TV lengkap dengan jumlah kartu tangan (`x4`), angka besar *Tumpukan Poin*, cincin panah arah putaran (`↻` / `↺`), dan pil peringatan `SIAGA RAMPAS 9`.
  - **Kriteria Selesai:** Arah panah putaran dan sorotan giliran aktif selalu sinkron saat efek `PUTAR BALIK` maupun `LEWATI` dimainkan.

- [ ] **TASK-5.4 — *TV Sound Engine* & Kontrol Audio**
  - **Deskripsi:** Mengintegrasikan efek suara di layar TV (suara kartu, putar balik, lewati, set 0/9, detak jantung pada total 8 dan 9, suara ledakan, dan fanfare kemenangan) beserta tombol *Mute/Unmute*.
  - **Kriteria Selesai:** Efek suara berbunyi sinkron dengan momen permainan dan dapat dibisukan kapan saja dari layar TV.

---

## Epic 6: Kontroler HP, Pratinjau Kartu, & Modal Rampas 9

- [ ] **TASK-6.1 — Mini-HUD Status Meja & Banner Giliran di HP**
  - **Deskripsi:** Menampilkan bar status atas di layar HP (Total Meja saat ini, Skor Pribadi, tombol Aturan) serta banner status giliran yang berubah warna dan bergetar (*haptic*) saat giliran pemain tiba.
  - **Kriteria Selesai:** Pemain selalu mengetahui total angka meja terkini dan kapan gilirannya tanpa harus terus menoleh ke TV.

- [ ] **TASK-6.2 — Komponen 4 Kartu Tangan *Rendered Colorful UI***
  - **Deskripsi:** Membangun tampilan 4 kartu di tangan pemain dengan bingkai putih bersih, isi warna cerah sesuai master data 91 kartu, angka besar, dan badge efek Bahasa Indonesia.
  - **Kriteria Selesai:** Seluruh 29 varian kartu ter-render tajam, responsif di layar HP kecil maupun besar, dan mudah dibedakan.

- [ ] **TASK-6.3 — Interaksi Konfirmasi 2-Langkah (*Tap to Preview*)**
  - **Deskripsi:** Menerapkan pratinjau kalkulasi hasil sebelum kartu dibuang (*"Total menjadi X — Aman"* atau *"⚠️ Kamu akan meledak!"*) beserta tombol konfirmasi `"BUANG KARTU INI"`.
  - **Kriteria Selesai:** Pemain tidak bisa tidak sengaja membuang kartu hanya karena satu sentuhan tak disengaja.

- [ ] **TASK-6.4 — Modal Pemilihan Target *RAMPAS 9* & Layar Hasil Akhir**
  - **Deskripsi:** Membangun modal pemilihan lawan pada HP pemilik kartu *Rampas 9* ketika pemain berikutnya meledak (dengan *countdown* 10 detik otomatis memilih skor tertinggi jika waktu habis) serta layar ringkasan skor akhir.
  - **Kriteria Selesai:** Alur pemilihan target *Rampas 9* berjalan lancar dan langsung memindahkan hingga 9 kartu poin ke pemenang rampasan.

---

## Epic 7: Pengujian Aturan, Edge Cases, & Simulasi Multi-Pemain

- [ ] **TASK-7.1 — Pengujian Unit Mesin Permainan & Edge Cases**
  - **Deskripsi:** Menguji skenario total negatif (`-1`, `-2`), korban dengan poin `< 4` atau `< 9`, kartu `LEWATI` dan `PUTAR BALIK` pada 2 pemain, serta akhir permainan saat *Draw Pile* habis.
  - **Kriteria Selesai:** Seluruh skenario ekstrem berjalan tanpa bug perhitungan maupun kebuntuan giliran.

- [ ] **TASK-7.2 — Simulasi Sesi 2 hingga 8 Pemain (TV + Multi-HP)**
  - **Deskripsi:** Melakukan uji coba alur lengkap mulai dari halaman katalog, scan QR di beberapa perangkat HP, permainan penuh hingga habis 91 kartu, hingga tombol *Main Lagi*.
  - **Kriteria Selesai:** Tidak ada *memory leak*, *desync* tampilan antara TV dan HP, maupun teks terpotong di layar HP/TV.

- [ ] **TASK-7.3 — Poles Akhir UI Putih & Colorful (*Visual QA*)**
  - **Deskripsi:** Memastikan konsistensi kontras teks, jarak antar elemen, animasi transisi kartu, dan keterbacaan di layar TV ukuran besar.
  - **Kriteria Selesai:** Seluruh tampilan memenuhi standar tema putih cerah & colorful yang telah disepakati.
