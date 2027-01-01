# 02 — Aturan Resmi & Komposisi Deck 108 Kartu

Sumber: PRD §3 (deck) dan §4 (skor/mode), disalin apa adanya. Celah dan keputusan tambahan ada di `README.md` §5 (F1–F5); baris itu dirujuk di sini sebagai `[Fx]`.

## 1. Komposisi deck resmi (108 kartu)

| Kategori | Kartu | Jumlah | Aturan & Efek Spesifik |
| :--- | :--- | :---: | :--- |
| Kartu Angka | `0` (The Zero) | 1 | Skor dasar ronde otomatis terkunci menjadi `0` selama kartu ini di baris pemain (kecuali mencapai Lucky 7). Mengunci tombol STAY; HIT berjalan otomatis di setiap gilirannya (§2 butir 7). |
| Kartu Angka | `1`–`6` | 21 | Jumlah kartu mengikuti nilai angkanya (`1`=1 … `6`=6). |
| Kartu Angka | `7` (6 normal + 1 Unlucky 7) | 7 | **Unlucky 7** (1x): saat diterima, langsung membuang semua kartu Angka lain dan Negative Modifier di baris pemilik, menyisakan hanya kartu `7` ini (tidak memicu Bust). |
| Kartu Angka | `8`–`12` | 50 | Jumlah kartu mengikuti nilai angkanya (`8`=8 … `12`=12). |
| Kartu Angka | `13` (12 normal + 1 Lucky 13) | 13 | **Lucky 13** (1x): mengizinkan pemilik memegang hingga dua kartu `13` tanpa Bust (keduanya dihitung poin dan progres Lucky 7). Kartu `13` ke-3 baru menyebabkan Bust. |
| Negative Modifier | `-2`, `-4`, `-6`, `-8`, `-10`, `÷2` | 6 | Masing-masing 1x. Tidak dihitung kartu angka. Wajib langsung dipasang ke target valid (otomatis ke diri sendiri jika tidak ada target lain). |
| Action Card | Just One More | 2 | Memaksa target (belum Bust, termasuk yang sudah Stay) menarik 1 kartu lagi lalu otomatis STAY (kecuali memicu Bust atau Lucky 7; juga saat memegang atau menarik The Zero, yang membuat skor rondenya terkunci 0). |
| Action Card | Flip Four | 2 | Memaksa target menarik hingga 4 kartu berturut-turut. Kartu Action/Modifier yang muncul di tengah tarikan ditahan di deferred queue dan dieksekusi berurutan setelah tarikan ke-4 selesai (batal jika target Bust atau Lucky 7). |
| Action Card | Swap | 2 | Menukar 1 kartu terbuka (Angka atau Negative Modifier) milik satu pemain dengan 1 kartu terbuka milik pemain lain (belum Bust, termasuk Stay). Angka boleh ditukar dengan modifier. |
| Action Card | Steal | 2 | Mengambil 1 kartu terbuka (Angka atau Negative Modifier) milik lawan yang belum Bust (termasuk Stay) ke baris kartu sendiri. |
| Action Card | Discard | 2 | Membuang 1 kartu terbuka (Angka atau Negative Modifier) milik target yang belum Bust (termasuk Stay atau diri sendiri) ke Discard Pile. |
| **TOTAL DECK** | | **108** | Draw Pile habis di tengah ronde → Discard Pile dikocok ulang otomatis jadi Draw Pile baru (berlaku juga di tengah Flip Four, `[F4]`). Deck tidak dikocok ulang di awal ronde: kartu di baris pemain dan kartu aksi yang sudah dipakai masuk Discard Pile. Pengocokan memakai Fisher-Yates di atas PCG32 yang diberi benih CSPRNG di server (`pcg.ts`). |

## 2. Aturan resolusi & edge case (PRD §3.2)

1. **Eksekusi instan.** Semua kartu Action dan Negative Modifier wajib langsung dieksekusi saat ditarik. Satu-satunya penundaan adalah antrean FIFO (deferred queue) selama resolusi Flip Four.
2. **Pemain Stay tetap bisa diserang.** Pemain STAY belum keluar ronde; tetap valid jadi target Negative Modifier, Just One More, Flip Four, Swap, Steal, dan Discard hingga ronde berakhir. Hanya pemain BUST yang keluar ronde.
3. **Validasi Bust pada Steal & Swap.** Jika pemain menerima kartu angka lewat Steal/Swap yang angkanya sudah dimiliki di barisnya (dan bukan Unlucky 7 atau terlindungi Lucky 13), penerima langsung BUST. Negative Modifier yang dipindahkan menempel di daftar modifier penerima dan tidak pernah membuat BUST; bila penerimanya sudah STAY, ia tetap STAY dan modifier itu dihitung di akhir ronde (Standard: skor ronde minimal 0; Brutal: boleh minus). Pemain yang hanya memegang modifier tetap sah jadi target Steal/Swap (keputusan pengguna, 24 Desember 2026, menggantikan "kartu angka" di PRD §3).
4. **Kondisi akhir ronde.** Ronde berakhir seketika bila salah satu pemain mengumpulkan 7 kartu angka (Lucky 7), atau seluruh pemain di meja sudah STAY atau BUST.
5. `[F5]` **Interaksi Just One More dengan Action lain.** Action yang ditarik akibat Just One More dieksekusi penuh dulu (termasuk Flip Four 4 tarikan bila itu yang keluar); status target baru menjadi STAY setelah seluruh proses selesai, kecuali Bust/Lucky 7 terjadi di tengahnya. The Zero tidak lagi membebaskan dari STAY ini (keputusan 24 Desember 2026, menggantikan kalimat PRD): pemainnya terkunci di skor 0, kecuali kartu itu menjadi angka ke-7 (Lucky 7). STAY ini tetap dipaksakan pada barisan tanpa kartu angka (larangan memilih STAY tanpa kartu tidak berlaku): Modifier yang ditarik menempel di area pemain tanpa membuat Bust, dan Action tanpa target sah (mis. Swap/Steal/Discard di awal ronde) dibuang, lalu pemain tetap STAY.

6. **Barisan tanpa kartu angka** (keputusan pengguna, 24 Desember 2026). STAY tidak bisa dipilih, dan HIT berjalan otomatis sekitar 1,2 detik setelah giliran mulai (menunggu animasi, termasuk tampilan BUST, selesai). Berlaku setiap kali barisan kosong dari kartu angka, termasuk setelah dicuri atau dibuang. Aturan pemain offline juga memakai HIT dalam keadaan ini.

7. **Pemegang The Zero** (keputusan pengguna, 24 Desember 2026). HIT berjalan otomatis dengan jeda yang sama seperti butir 6, di setiap giliran sampai pemain BUST atau mencapai Lucky 7, juga bila The Zero diterima lewat Steal atau Swap. Tidak berjalan selama ada pilihan target atau kartu yang tertunda. Di HP, tombol HIT dan STAY terkunci pada giliran ini.

## 3. Skor & mode permainan (PRD §4)

Target kemenangan default **200 poin** (host memilih `150`/`200`/`250` di lobi). Pemenang ditentukan di akhir ronde saat minimal satu pemain mencapai atau melampaui target. Jika lebih dari satu pemain melewati target di ronde yang sama, pemain dengan total skor tertinggi menang (`[F2]` Sudden Death 1 ronde biasa jika seri, skor ronde itu saja yang menentukan).

| Aspek Aturan | Standard Mode (Default) | Brutal Mode (Toggle Lobi) |
| :--- | :--- | :--- |
| Urutan hitung skor ronde | `(Sum Angka) → ÷2 (round down, hanya bila memegang kartu `÷2`) → − Modifier Minus → +15 (Lucky 7)` | Sama |
| Batas bawah skor ronde | Minimal `0` (skor ronde tidak pernah minus) | Tanpa batas bawah (boleh minus, mengurangi Total Score) |
| Target Negative Modifier | Hanya pemain Active/Stay (belum Bust) | Semua pemain, termasuk yang sudah BUST (membuat skor rondenya minus) |
| Bonus Lucky 7 (7 kartu) | Otomatis `+15` untuk diri sendiri | Pilih: `+15` untuk diri sendiri **atau** `-15` ke 1 lawan |
| Interaksi The Zero | Skor dasar ronde `0` (kecuali Lucky 7) | Skor dasar ronde `0`, tetapi tetap dikurangi Negative Modifier yang menempel |

Kartu angka dihitung penuh (keputusan pengguna, 24 Desember 2026, menggantikan langkah `÷2` di PRD §4; `source/PRD.md` tetap seperti aslinya). Jumlah angka hanya dibagi dua oleh kartu modifier `÷2`, selalu sebelum pengurangan, apa pun urutan kartunya dipasang. Contoh: satu kartu `12` bernilai 12, atau 6 dengan `÷2`.

## 4. Giliran pertama ronde

`[F3]` Tidak disebut PRD. Diputuskan: pemenang poin terbanyak di ronde sebelumnya mulai duluan di ronde berikutnya; ronde pertama game dimulai acak.
