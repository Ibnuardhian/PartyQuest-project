# 02 — Aturan Permainan & Master Data 91 Kartu

Sumber: PRD §2–4, §9–10 (`source/PRD_Nine_Lives_Indonesia.md`). Isi aturan dan tabel kartu disalin apa adanya (sudah dicek: 91 kartu, 43 biasa + 17 Curi 9 + 13 Skip + 10 Reverse + 8 pengubah total). Bagian **0** di bawah menambahkan hal yang di PRD belum jelas; keputusan itu belum final sampai disetujui (lihat `README.md` §5).

## 0. Keputusan dan celah aturan (R1-R10)

| # | Celah di PRD | Keputusan atau usulan |
| --- | --- | --- |
| R1 | Penerima curian saat ada Reverse atau Skip. | **DIPUTUSKAN (K4):** pemain yang terakhir memainkan kartu (`lastPlayedByPlayerId`), bukan tetangga kursi. |
| R2 | Apakah kartu yang membuat meledak ikut dalam sapu bersih *Discard Pile*? | Ya, ikut (kartu masuk Discard Pile dulu, baru disapu). |
| R3 | Giliran pertama babak 1. | Pemain dengan kursi 1. Urutan kursi diacak ulang di setiap permainan (bukan urutan lobi), termasuk saat main lagi dari lobi, sehingga pemain pertama dan urutan giliran berubah tiap permainan (`randomSeatOrder` di engine, dipakai adapter saat `createRound`). |
| R4 | Batas waktu. | **DIPUTUSKAN (K3, diimplementasikan di engine):** bukan timer per giliran, tetapi jam catur. Tiap pemain punya total waktu (bawaan 3 menit, host dapat mengubah). Jam hanya berjalan di giliran pemain itu dan berhenti begitu ia selesai memainkan kartu. Waktu habis (**K6, diputuskan**): giliran pemain itu dimainkan otomatis seketika dengan kartu terendah yang tidak membuat meledak; jika semua kartunya meledak, kartu terendah ("terendah" menurut angka kartu; `SET KE 0` = 0, `SET KE 9` = 9; seri menurut id kartu). Pemain tetap di permainan. Memilih target Curi 9 punya timer 10 detik sendiri dan tidak mengurangi jam (K10, diputuskan). |
| R5 | PRD §10 menyuruh kartu tangan pemain yang dikeluarkan Host "dikocok ke Draw Pile", tetapi tidak menyebut Tumpukan Poinnya. | Tumpukan Poin pemain itu ikut dikocok ke Draw Pile; kursinya dihapus dari urutan giliran; sisa pemain minimal 2, kalau kurang permainan berakhir. |
| R6 | Mode Cepat 2 pemain. | **DITUNDA (K5):** tidak ada di MVP. |
| R7 | Skor seri sudah ada (Juara Bersama), tetapi poin per-ronde scoreboard room belum ada. | Pemenang +1 per orang (juara bersama masing-masing +1), lewat `OnlineGameServer.roundPoints`. |
| R8 | Total meja saat `SET KE 9` lalu pemain berikutnya menambah angka negatif/0. | Tidak ada aturan khusus: total dihitung biasa dari 9. |
| R9 | Pemain yang kartu tangannya habis saat Draw Pile kosong. | Permainan berakhir seketika (PRD §4.6); pemain lain tidak dapat giliran lagi. |
| R10 | Akhir permainan saat meledak tepat ketika Draw Pile habis. | Curian dijalankan dulu, lalu permainan berakhir (PRD §4.6 butir 2). |

---

## 1. Spesifikasi Lengkap 91 Kartu & Lokalisasi Bahasa Indonesia

Deck standar terdiri dari **tepat 91 kartu** (83 kartu angka `-2` hingga `+8` serta 8 kartu pengubah total `SET TO 0` dan `SET TO 9`). Seluruh kartu dirender secara programatik di atas permukaan kartu berbingkai putih bersih dengan isi warna cerah sesuai palet aslinya.

### 1.1 Master Data Komposisi 91 Kartu

| No | Jenis Kartu | Nilai Modifikasi | Efek Khusus | Jumlah | Warna Dasar Kartu | Kode Hex UI | Label Render UI (Bahasa Indonesia) |
| :---: | :--- | :---: | :--- | :---: | :--- | :--- | :--- |
| 1 | **KARTU -2** | `-2` | Tanpa efek tambahan | **4** | Ungu | `#7C3AED` | `-2` • *Kurangi 2* |
| 2 | **KARTU -1** | `-1` | Tanpa efek tambahan | **4** | Ungu | `#8B5CF6` | `-1` • *Kurangi 1* |
| 3 | **KARTU +0 (Reverse)** | `+0` | Reverse | **4** | Ungu / Biru | `#6366F1` ke `#3B82F6` | `+0` • **REVERSE** |
| 4 | **KARTU +0 (Super Steal)** | `+0` | Super Steal | **5** | Ungu / Biru | `#6366F1` ke `#3B82F6` | `+0` • **CURI 9** |
| 5 | **KARTU +0 (Biasa)** | `+0` | Tanpa efek tambahan | **2** | Ungu / Biru | `#6366F1` ke `#3B82F6` | `+0` • *Tahan Angka* |
| 6 | **KARTU +1 (Reverse)** | `+1` | Reverse | **3** | Biru | `#2563EB` | `+1` • **REVERSE** |
| 7 | **KARTU +1 (Skip)** | `+1` | Skip | **4** | Biru | `#2563EB` | `+1` • **SKIP** |
| 8 | **KARTU +1 (Super Steal)** | `+1` | Super Steal | **4** | Biru | `#2563EB` | `+1` • **CURI 9** |
| 9 | **KARTU +1 (Biasa)** | `+1` | Tanpa efek tambahan | **6** | Biru | `#2563EB` | `+1` • *Tambah 1* |
| 10 | **KARTU +2 (Reverse)** | `+2` | Reverse | **1** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • **REVERSE** |
| 11 | **KARTU +2 (Skip)** | `+2` | Skip | **3** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • **SKIP** |
| 12 | **KARTU +2 (Super Steal)** | `+2` | Super Steal | **4** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • **CURI 9** |
| 13 | **KARTU +2 (Biasa)** | `+2` | Tanpa efek tambahan | **4** | Biru / Hijau | `#0284C7` ke `#10B981` | `+2` • *Tambah 2* |
| 14 | **KARTU +3 (Reverse)** | `+3` | Reverse | **1** | Hijau | `#16A34A` | `+3` • **REVERSE** |
| 15 | **KARTU +3 (Skip)** | `+3` | Skip | **4** | Hijau | `#16A34A` | `+3` • **SKIP** |
| 16 | **KARTU +3 (Super Steal)** | `+3` | Super Steal | **1** | Hijau | `#16A34A` | `+3` • **CURI 9** |
| 17 | **KARTU +3 (Biasa)** | `+3` | Tanpa efek tambahan | **6** | Hijau | `#16A34A` | `+3` • *Tambah 3* |
| 18 | **KARTU +4 (Reverse)** | `+4` | Reverse | **1** | Kuning / Hijau | `#EAB308` ke `#22C55E` | `+4` • **REVERSE** |
| 19 | **KARTU +4 (Super Steal)** | `+4` | Super Steal | **1** | Kuning / Hijau | `#EAB308` ke `#22C55E` | `+4` • **CURI 9** |
| 20 | **KARTU +4 (Biasa)** | `+4` | Tanpa efek tambahan | **6** | Kuning / Hijau | `#EAB308` ke `#22C55E` | `+4` • *Tambah 4* |
| 21 | **KARTU +5 (Skip)** | `+5` | Skip | **1** | Oranye | `#F97316` | `+5` • **SKIP** |
| 22 | **KARTU +5 (Super Steal)** | `+5` | Super Steal | **1** | Oranye | `#F97316` | `+5` • **CURI 9** |
| 23 | **KARTU +5 (Biasa)** | `+5` | Tanpa efek tambahan | **5** | Oranye | `#F97316` | `+5` • *Tambah 5* |
| 24 | **KARTU +6 (Skip)** | `+6` | Skip | **1** | Merah Oranye | `#EA580C` | `+6` • **SKIP** |
| 25 | **KARTU +6 (Biasa)** | `+6` | Tanpa efek tambahan | **3** | Merah Oranye | `#EA580C` | `+6` • *Tambah 6* |
| 26 | **KARTU +7 (Biasa)** | `+7` | Tanpa efek tambahan | **3** | Merah Muda | `#EC4899` | `+7` • *Tambah 7* |
| 27 | **KARTU +8 (Super Steal)** | `+8` | Super Steal | **1** | Pink Ungu | `#D946EF` | `+8` • **CURI 9** |
| 28 | **NEW TOTAL: SET TO 0** | `= 0` | Reset Total ke 0 | **4** | Ungu | `#6D28D9` | **SET KE 0** • *Reset Total Jadi 0* |
| 29 | **NEW TOTAL: SET TO 9** | `= 9` | Set Total ke 9 | **4** | Ungu | `#581C87` | **SET KE 9** • *Langsung Jadi 9!* |
| — | **TOTAL KESELURUHAN** | — | — | **91** | — | — | — |

### 1.2 Rekapitulasi Distribusi Efek
- **Kartu Biasa (Angka Murni `-2` s/d `+7`):** `4 + 4 + 2 + 6 + 4 + 6 + 6 + 5 + 3 + 3` = **43 Kartu**
- **Kartu dengan Efek `CURI 9` (*Super Steal*):** `5 + 4 + 4 + 1 + 1 + 1 + 1` = **17 Kartu**
- **Kartu dengan Efek `SKIP` (*Skip*):** `4 + 3 + 4 + 1 + 1` = **13 Kartu**
- **Kartu dengan Efek `REVERSE` (*Reverse*):** `4 + 3 + 1 + 1 + 1` = **10 Kartu**
- **Kartu Pengubah Total (`SET KE 0` & `SET KE 9`):** `4 + 4` = **8 Kartu**
- **Total Keseluruhan:** `43 + 17 + 13 + 10 + 8` = **91 Kartu**

---

## 2. Aturan Permainan Resmi (Teks Bahasa Indonesia untuk In-App Rules)

Konten pada bagian ini ditulis siap pakai untuk ditampilkan di menu **"Cara Bermain"** pada layar TV maupun tab panduan di HP pemain.

### 2.1 Tujuan Permainan
Kumpulkan **kartu terbanyak** di **Tumpukan Poin** (*Score Pile*) hingga akhir permainan! Hindari membuat total nilai di meja melebihi angka **9** (**MELEDAK!**), dan paksa lawanmu meledak agar kamu bisa mencuri kartu poin mereka.

### 2.2 Persiapan (*Setup*)
1. Sistem mengocok seluruh **91 kartu**.
2. Setiap pemain menerima **4 kartu tertutup** di layar HP masing-masing (rahasia).
3. Setiap pemain juga mendapatkan **4 kartu terbuka** di depan mereka di layar TV sebagai **Tumpukan Poin Awal**.
4. Sisa kartu diletakkan tertutup di tengah meja sebagai **Tumpukan Tarik** (*Draw Pile*).
5. Total nilai meja dimulai dari angka **0**.

### 2.3 Alur Giliran Bermain
Permainan dimulai searah jarum jam dari pemain pertama. Pada setiap giliran:
1. **Buang 1 Kartu:** Pilih dan mainkan 1 kartu dari tanganmu ke **Tumpukan Buangan** (*Discard Pile*).
2. **Hitung Total Nilai:** Total nilai di meja otomatis berubah sesuai nilai atau efek kartu yang kamu mainkan.
3. **Cek Kondisi Meledak (> 9):**
   - Jika total nilai meja **masih kurang dari atau sama dengan 9**, kamu **AMAN!** Kamu otomatis menarik 1 kartu baru dari *Tumpukan Tarik* (agar kartu di tangan tetap 4), lalu giliran berpindah ke pemain berikutnya.
   - Jika total nilai meja **melebihi 9 (10 ke atas)**, kamu **MELEDAK!**

### 2.4 Aturan Meledak (*Bust*) & Curi Poin
Jika seorang pemain **MELEDAK** (total nilai meja menjadi 10 atau lebih):
1. **Pencurian Poin Standar:** Pemain yang bermain **tepat sebelum** pemain yang meledak berhak mencuri **4 kartu** dari *Tumpukan Poin* pemain yang meledak (jika kartu poin korban kurang dari 4, ambil semua yang tersisa).
2. **Sapu Bersih Tumpukan Buangan:** Pemain yang mencuri juga mengambil **seluruh kartu** yang ada di *Tumpukan Buangan* dan menambahkannya ke *Tumpukan Poin*-nya sendiri.
3. **Mulai Babak Baru:** Total nilai meja di-reset kembali ke **0**, pemain yang baru saja meledak tetap menarik 1 kartu pengganti (jika *Tumpukan Tarik* masih ada), dan **pemain yang meledak menjadi pemain pertama** yang memulai babak baru.

### 2.5 Penjelasan Kartu Khusus
- **REVERSE (*Reverse*):** Menambahkan nilai angka kartu ke total meja, lalu **membalik arah putaran giliran** (searah jarum jam berbalik menjadi berlawanan jarum jam, dan sebaliknya). Giliran berikutnya baru dibuka setelah 2,3 detik (`REVERSE_HOLD_MS`), agar efek dan suara REVERSE selesai dulu; selama jeda itu tidak ada yang bisa membuang kartu, dan jam serta aturan offline 45 detik belum berjalan. SKIP tidak diberi jeda.
- **SKIP (*Skip*):** Menambahkan nilai angka kartu ke total meja, lalu **melewati giliran 1 pemain berikutnya**. *(Dalam permainan 2 pemain, giliran langsung kembali kepadamu).*
- **SET KE 0 (*New Total: Set to 0*):** Mengabaikan angka sebelumnya dan langsung mengubah total nilai meja menjadi **0**.
- **SET KE 9 (*New Total: Set to 9*):** Mengabaikan angka sebelumnya dan langsung mengubah total nilai meja menjadi **9**. Pemain berikutnya berada dalam posisi kritis!
- **CURI 9 (*Super Steal*):** Menambahkan nilai angka kartu ke total meja dan mengaktifkan status **Siaga Curi 9**. Jika pemain tepat setelahmu langsung **MELEDAK**, kamu berhak mencuri hingga **9 kartu** dari *Tumpukan Poin* **siapa saja** (bebas pilih 1 lawan di layar HP-mu, bukan hanya dari pemain yang meledak!) ditambah seluruh *Tumpukan Buangan*. *(Jika pemain setelahmu selamat/tidak meledak, efek Siaga Curi 9 hangus).*

### 2.6 Akhir Permainan & Penentuan Pemenang
1. Ketika **Tumpukan Tarik (*Draw Pile*) habis (0 kartu)**, pemain tidak lagi menarik kartu baru setelah membuang kartu.
2. Permainan terus berlanjut dalam fase menegangkan hingga salah satu kondisi tercapai:
   - Ada pemain yang **MELEDAK** (proses curi poin tetap dijalankan terlebih dahulu sebelum skor dihitung), **ATAU**
   - Seorang pemain berhasil **menghabiskan kartu terakhir** di tangannya dengan aman.
3. **Pemenang:** Pemain dengan **jumlah kartu terbanyak** di *Tumpukan Poin* dinyatakan sebagai pemenang!


## 3. Model data dan alur giliran (disalin dari PRD §9)

### 3.1 Skema Entitas Data Utama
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

### 3.2 Alur Validasi & Transisi Giliran
1. **Validasi Giliran:** Server memverifikasi bahwa aksi buang kartu berasal dari pemain yang sedang mendapat giliran dan fase permainan berstatus `PLAYING`.
2. **Kalkulasi Total Baru:**
   - Kartu `SET_TO_0` mengubah total langsung menjadi `0`.
   - Kartu `SET_TO_9` mengubah total langsung menjadi `9`.
   - Kartu lainnya menjumlahkan `currentTotal + card.value`.
3. **Evaluasi *Bust* (`newTotal > 9`):**
   - **Jika Aman (`newTotal <= 9`):** Kartu masuk ke *Discard Pile*, pemain menarik 1 kartu dari *Draw Pile* (jika masih ada), status `activeSuperStealByPlayerId` diperbarui, efek `REVERSE` atau `SKIP` diterapkan, lalu cek apakah *Draw Pile* dan tangan pemain sudah habis (`GAME_OVER`) atau lanjut ke giliran berikutnya.
   - **Jika Meledak (`newTotal > 9`):** Kartu masuk ke *Discard Pile*, pemain yang meledak tetap menarik 1 kartu pengganti (jika *Draw Pile* masih ada). Jika `activeSuperStealByPlayerId` aktif (dan bukan pemain yang meledak sendiri), masuk ke fase `SUPER_STEAL_SELECT` (maks. 10 detik) untuk mencuri hingga 9 kartu poin target pilihan + seluruh *Discard Pile*. Jika tidak aktif, pemain sebelum yang meledak otomatis mencuri hingga 4 kartu poin korban + seluruh *Discard Pile*. Setelah itu total di-reset ke `0`, cek akhir permainan jika *Draw Pile* habis, atau mulai babak baru dari pemain yang baru saja meledak.


---

## 4. Edge case (PRD §10)

| Skenario Khusus | Aturan & Perilaku Sistem |
| :--- | :--- |
| **Total menjadi negatif (`-1` atau `-2`)** | Diperbolehkan secara matematis (misal total `0` dimainkan `-2` menjadi `-2`). Pemain tetap aman karena kondisi meledak hanya jika total melebihi `9`. |
| **Tumpukan Poin korban `< 4` (atau `< 9`)** | Sistem mengambil seluruh sisa kartu poin yang dimiliki korban tanpa menyebabkan error nilai negatif. |
| **Kartu `SKIP` (*Skip*) pada 2 Pemain** | Melewati lawan sehingga giliran langsung kembali ke pemain yang baru membuang kartu *Skip*. |
| **Kartu `REVERSE` (*Reverse*) pada 2 Pemain** | Indikator arah di TV berbalik, dan giliran berpindah ke lawan seperti biasa (bukan *Skip*). |
| **Pemain Terputus / *Disconnect* di Tengah Game** | Kursi pemain ditandai *Menghubungkan Ulang* di TV. Jika dalam 45 detik tidak kembali, Host dapat mengeluarkan pemain (kartu tangannya dikembalikan & dikocok ke *Draw Pile*). |
| **Skor Seri di Akhir Permainan (*Tie-Breaker*)** | Jika dua pemain atau lebih memiliki jumlah kartu *Tumpukan Poin* tertinggi yang sama, sistem menampilkan status **Juara Bersama**. |
