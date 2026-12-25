# Riset ekspansi Exploding Kittens: Imploding, Streaking, Barking

Tanggal riset: 2026-12-25. Semua aturan di bawah diparafrasekan.

## Ringkasan

| Ekspansi | Klaim PRD | Jumlah hasil penjumlahan sendiri | Aksesori (bukan kartu) | Status jumlah |
|---|---|---|---|---|
| Imploding Kittens | 20 kartu | 20 | Cone of Shame | VERIFIED |
| Streaking Kittens | 15 kartu, termasuk 1 Exploding Kitten tambahan | 15, termasuk 1 Exploding Kitten | tidak ada | VERIFIED |
| Barking Kittens | 20 kartu + Cat Crown | 20 | Tower of Power Crown | VERIFIED |

Arti status:
- VERIFIED: sumber resmi (penerbit atau distributor) dan total cocok.
- PRELIMINARY: kesimpulan dari aturan umum atau sumber yang tidak eksplisit.
- CONFLICT: sumber resmi atau bagian dokumen saling berbeda.
- UNVERIFIED: tidak ditemukan jawabannya di sumber yang dibaca.

Kolom "Nope": aturan dasar resmi [S5] menyatakan Nope membatalkan aksi apa pun kecuali Exploding Kitten dan Defuse. Tanda "Ya (dasar)" berarti kesimpulan dari aturan itu, bukan pernyataan khusus di lembar ekspansi (PRELIMINARY).

## 1. Imploding Kittens

### Manifest

| Kartu | Jml | Fungsi | Waktu | Nope | Status |
|---|---|---|---|---|---|
| Imploding Kitten | 1 | Saat pertama ditarik (tertutup), disisipkan kembali ke Draw Pile dalam posisi terbuka, di tempat rahasia pilihan penarik. Saat ditarik dalam posisi terbuka, penarik langsung tersingkir. | Saat ditarik | Tidak (eksplisit); Defuse juga tidak berlaku | VERIFIED |
| Reverse | 4 | Membalik arah giliran dan mengakhiri giliran tanpa menarik. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Draw from the Bottom | 4 | Mengakhiri giliran dengan menarik kartu paling bawah. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Feral Cat | 4 | Kartu Cat liar: menggantikan Cat Card mana pun dalam kombo. Tidak bisa menggantikan kartu aksi. | Giliran sendiri (sebagai bagian kombo) | Kombonya bisa (dasar) | VERIFIED |
| Alter the Future (3x) | 4 | Melihat dan menyusun ulang 3 kartu teratas secara rahasia; giliran berlanjut. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Targeted Attack (2x) | 3 | Mengakhiri giliran tanpa menarik; pemain mana pun yang dipilih (boleh diri sendiri) mengambil 2 giliran. | Giliran sendiri | Ya (dasar) | VERIFIED |

Total: 1 + 4 + 4 + 4 + 4 + 3 = **20**.

### Setup [S1 hlm. 1, S2 hlm. 1]

1. Sisihkan Imploding Kitten, semua Exploding Kitten, dan semua Defuse dari deck.
2. Bagikan 1 Defuse per pemain. Sisa Defuse dikembalikan ke deck (lihat konflik C1).
3. Campur 19 kartu ekspansi lainnya ke deck dasar. Lembar aturan mengizinkan memakai sebagian kartu ekspansi saja.
4. Bagikan 7 kartu per pemain (tangan awal 8).
5. Masukkan Imploding Kitten dan Exploding Kitten secukupnya sehingga total "Kitten" = jumlah pemain - 1. Sisa Exploding Kitten dikeluarkan.
- 2 pemain: tepat 1 Exploding Kitten dan 1 Imploding Kitten; yang mati pertama kalah.
- Imploding Kitten memungkinkan permainan 6 pemain [S2 hlm. 2].
- Varian cepat: buang acak sekitar sepertiga deck sebelum Kitten dimasukkan.

### Kasus tepi

| Kasus | Aturan | Status |
|---|---|---|
| Imploding Kitten terbuka di puncak deck, lalu Shuffle | Kocok di bawah meja agar pemain tidak tahu apakah kartu itu tetap di atas. | VERIFIED |
| Reverse dengan 2 pemain | Berlaku seperti Skip. | VERIFIED |
| Reverse saat terkena Attack | Arah tetap berbalik, tetapi hanya 1 dari giliran yang terutang yang selesai. | VERIFIED |
| Korban Attack memainkan kartu Attack apa pun | Giliran yang belum diambil pindah ke target berikutnya, ditambah 2. Contoh: langsung dibalas = 4; dibalas setelah 1 giliran selesai = 3. | VERIFIED |
| Feral Cat | Tidak bisa dipakai sebagai Shuffle, Attack, atau kartu non-Cat lain. | VERIFIED |
| Kartu Imploding Kitten setelah membunuh | EN: diletakkan terbuka di depan pemain yang mati. ES: masuk discard pile. | CONFLICT (C2) |

Cone of Shame adalah aksesori penanda arah giliran, tanpa efek pada state permainan.

## 2. Streaking Kittens

### Manifest (versi Oktober 2023 [S3 hlm. 2])

| Kartu | Jml | Fungsi | Waktu | Nope | Status |
|---|---|---|---|---|---|
| Streaking Kitten | 1 | Selama ada di tangan, pemiliknya boleh menyimpan 1 Exploding Kitten secara rahasia tanpa meledak. | Pasif | Tidak relevan (tidak "dimainkan") | VERIFIED |
| Exploding Kitten (tambahan) | 1 | Exploding Kitten biasa. | Saat ditarik | Tidak | VERIFIED |
| Super Skip | 1 | Mengakhiri semua giliran terutang tanpa menarik. | Giliran sendiri | Ya (dasar) | VERIFIED |
| See the Future (5x) | 1 | Melihat 5 kartu teratas tanpa mengubah urutan. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Alter the Future (5x) | 1 | Melihat dan menyusun ulang 5 kartu teratas; giliran berlanjut. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Swap Top and Bottom | 3 | Menukar kartu teratas dan terbawah tanpa dilihat. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Garbage Collection | 1 | Setiap pemain yang punya kartu (termasuk yang memainkan) memasukkan 1 kartu pilihan secara rahasia ke Draw Pile, lalu deck dikocok. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Catomic Bomb | 1 | Semua Exploding Kitten dikeluarkan dan diperlihatkan, deck dikocok, lalu Kitten ditaruh tertutup di puncak. Giliran berakhir tanpa menarik. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Mark | 3 | Satu kartu acak milik target diputar menghadap pemain lain sampai dimainkan atau dicuri. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Curse of the Cat Butt | 2 | Target meletakkan tangannya tertutup dan teracak; tidak boleh melihat sampai berhasil menarik kartu tanpa meledak. | Giliran sendiri | Ya (dasar) | VERIFIED |

Total: 1 + 1 + 1 + 1 + 1 + 3 + 1 + 1 + 3 + 2 = **15**.

Catatan: lembar aturan tidak menulis "hanya pada giliran sendiri" per kartu; timing "giliran sendiri" mengikuti aturan dasar.

### Setup [S3 hlm. 1]

1. Sisihkan Exploding Kitten dan Defuse dari deck dasar, serta Exploding Kitten dari ekspansi.
2. 1 Defuse per pemain. Hanya 2 Defuse sisa yang masuk deck bersama 14 kartu ekspansi lainnya (lihat C1).
3. Bagikan 7 kartu per pemain (tangan awal 8).
4. Masukkan Kitten sehingga totalnya **sama dengan jumlah pemain** (1 lebih banyak daripada normal).
5. Bersama Imploding: total Imploding + Exploding = jumlah pemain.
- Varian cepat: buang acak sekitar sepertiga deck sebelum Kitten dimasukkan.

### Kasus tepi [S3 hlm. 2]

Streaking Kitten dan Exploding Kitten di tangan:
- Jika Streaking Kitten keluar dari tangan dengan alasan apa pun, Exploding Kitten yang disimpan meledak (Defuse atau mati).
- Pemain yang mencuri atau menerima Exploding Kitten dari tangan orang lain meledak.
- Jika pemilik terpaksa memainkan Exploding Kitten ke discard, ia meledak.
- Exploding Kitten yang disimpan boleh dipilih sebagai setoran Garbage Collection.
- Imploding Kitten tidak bisa disimpan di tangan.

Catomic Bomb: Imploding Kitten tidak ikut dikeluarkan.

Mark: kartu yang dicuri kehilangan tandanya.

Curse of the Cat Butt:
- Kartu yang dimainkan selama terkutuk diambil acak; yang tidak bisa dimainkan (misalnya Cat tunggal) hangus.
- Menarik Exploding Kitten (tanpa Streaking) tidak membebaskan; pemain terus memainkan kartu secara buta sampai keluar Defuse. Kartu non-Defuse hangus tanpa efek.
- Memainkan Exploding Kitten secara buta membuat pemain meledak dan harus di-Defuse secara buta. Jika itu terjadi saat sedang mencari Defuse, kedua Kitten harus di-Defuse.
- Favor yang dimainkan sendiri: kartu yang diterima boleh dilihat sebelum dicampur.
- Mark: kartu bertanda tetap terlihat berbeda arah.
- Three of a Kind: pemain terkutuk mencari kartu yang diminta, lalu mengacak lagi.
- Garbage Collection: pilih tanpa melihat, lalu boleh melihat kartu yang disetor (agar bisa Defuse jika ternyata Streaking Kitten).

### Perbedaan antar revisi

| Hal | Versi 2022 [S4] | Versi Oktober 2023 [S3] |
|---|---|---|
| Istilah efek kutukan | "Blind" | "Cursed" |
| Batas 2 Defuse tambahan | Hanya 2-3 pemain | Semua jumlah pemain |
| Meledak karena mencuri/menerima Kitten | Penerima tetap harus menyelesaikan gilirannya setelah Defuse | Kalimat itu tidak ada |
| Kombo 5 kartu | Streaking/Exploding Kitten tidak boleh dipakai atau diambil dari discard | Tidak disebut |

Usul: jadikan versi Oktober 2023 sebagai acuan, dan putuskan secara eksplisit dua baris terakhir.

## 3. Barking Kittens

### Manifest [S6 hlm. 2]

| Kartu | Jml | Fungsi | Waktu | Nope | Status |
|---|---|---|---|---|---|
| Barking Kitten | 2 | Dimainkan terbuka untuk mencari pasangannya. Jika pemain lain memegang pasangannya, ia harus Defuse atau meledak. Jika tidak ada, kartu tetap di depan pemain; siapa pun yang kelak memainkan pasangannya menjadikan pemain itu target. Memegang keduanya: mainkan bersama dan pilih target. | Giliran sendiri; giliran tidak berakhir | Tidak (eksplisit) | VERIFIED |
| Alter the Future (3x) Now | 2 | Melihat dan menyusun ulang 3 kartu teratas tanpa mengubah giliran. | Kapan saja, tetapi tidak di tengah aksi lain | Ya (dasar) | VERIFIED |
| Bury | 2 | Menarik kartu, melihatnya, lalu menyisipkannya kembali di tempat rahasia; giliran berakhir. Dilarang jika ada I'll Take That di depan Anda. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Personal Attack (3x) | 4 | Pemain menjalani 3 giliran berturut-turut (termasuk giliran berjalan). | Giliran sendiri | Ya (dasar) | VERIFIED |
| Share the Future (3x) | 2 | Melihat dan menyusun ulang 3 kartu teratas, memperlihatkannya kepada pemain berikutnya, lalu giliran berlanjut. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Tower of Power | 1 | Pemain memakai mahkota dan memasukkan Stash tanpa melihat. Selama Stash ada, pencurian terhadapnya mengambil acak dari Stash, bukan tangan. | Giliran sendiri | Ya (dasar) | VERIFIED |
| I'll Take That | 4 | Ditaruh di depan lawan; kartu berikutnya yang ia tarik dilihat secara rahasia dan diserahkan kepada pemasang, lalu kartu ini dibuang. | Giliran sendiri (efek tertunda) | Ya (dasar) | VERIFIED |
| Super Skip | 1 | Mengakhiri semua giliran terutang tanpa menarik. | Giliran sendiri | Ya (dasar) | VERIFIED |
| Potluck | 2 | Mulai dari pemain yang memainkan, mengikuti arah giliran, setiap pemain yang punya kartu menaruh 1 kartu pilihan tertutup di puncak Draw Pile. | Giliran sendiri | Ya (dasar) | VERIFIED |

Total: 2 + 2 + 2 + 4 + 2 + 1 + 4 + 1 + 2 = **20**.

### Setup [S6 hlm. 1]

1. Sisihkan 4 Exploding Kitten, 6 Defuse, dan kartu Tower of Power.
2. 1 Defuse per pemain; semua Defuse sisa dikocok kembali ke deck (lihat C1).
3. Campur 19 kartu ekspansi lainnya ke deck.
4. Ambil 6 kartu sebagai Stash dan taruh mahkota di atasnya.
5. Masukkan kartu Tower of Power ke deck, kocok (jadi tidak mungkin berada di Stash).
6. Bagikan 7 kartu per pemain (tangan awal 8).
7. Masukkan Exploding Kitten sebanyak jumlah pemain - 1.
- Varian cepat: buang acak sekitar sepertiga deck sebelum Kitten dan Tower of Power dimasukkan.

### Kasus tepi [S6 hlm. 2]

| Kasus | Aturan | Status |
|---|---|---|
| Barking Kitten terbuka di depan pemain | Bukan bagian tangan dan tidak bisa dimainkan ulang. | VERIFIED |
| Kedua Barking Kitten terpakai | Dibuang di akhir giliran. | VERIFIED |
| Kartu Stash | Tidak pernah bisa dipindahkan ke tangan pemilik; melindungi dari Favor, pair, triple, dan bentuk pencurian lain. Mahkota dipakai sampai permainan selesai. | VERIFIED |
| I'll Take That | Tidak boleh dipasang pada pemain yang sudah punya satu. Jika yang diserahkan adalah Exploding Kitten, penerima harus Defuse atau meledak; giliran penarik dianggap selesai. | VERIFIED |
| Bury pada Imploding Kitten | Orientasi (terbuka/tertutup) saat ditarik dipertahankan saat disisipkan kembali. | VERIFIED |
| Defuse saat punya beberapa giliran | Hanya 1 giliran yang selesai; sisanya tetap harus dijalani. | VERIFIED |
| Attack di atas Attack | Target menerima sisa giliran ditambah jumlah pada kartu Attack yang baru. | VERIFIED |
| Bury menarik Exploding Kitten | Teks tidak menyatakan secara tegas bahwa tidak meledak; hanya tersirat dari tips pada kartu. | PRELIMINARY |

Bersama Streaking (pemain terkutuk; lembar Barking masih memakai istilah "blind"):
- Barking Kitten dimainkan seperti biasa. Pemegang pasangan yang terkutuk harus memainkan kartu secara buta sampai keluar Defuse.
- Barking Kitten yang terbuka di depan pemain tetap terlihat.
- Setelah resolusi, kedua pemain boleh melihat tangan baru untuk memeriksa Exploding Kitten tanpa Streaking Kitten yang harus di-Defuse.
- Kartu Stash baru terkena kutukan setelah masuk ke tangan pemain yang terkutuk.
- I'll Take That pada pemain terkutuk: ia boleh melihat kartu yang ditarik sebelum menyerahkan, dan kutukannya lepas. Menerima kartu lewat I'll Take That saat terkutuk mengikuti aturan Favor.
- Potluck: pilih tanpa melihat, lalu boleh melihat kartu yang disetor.

## 4. Kompatibilitas

| Kombinasi | Aturan | Status |
|---|---|---|
| Semua ekspansi | Butuh game dasar; halaman resmi Barking menyebut Original, Party Pack, 2-Player, NSFW, Cat Burglar, atau Zombie Kittens [S7]. Versi bahasa lain tidak kompatibel dengan versi Inggris [S7]. | VERIFIED (Barking), PRELIMINARY (dua lainnya) |
| Imploding + Streaking | Total Imploding + Exploding = jumlah pemain; Streaking tidak bisa menyimpan Imploding; Catomic tidak mengeluarkan Imploding. | VERIFIED |
| Imploding + Barking | Aturan orientasi untuk Bury. | VERIFIED |
| Streaking + Barking | Aturan "blind" di atas. | VERIFIED |
| Jumlah Kitten: Streaking + Barking (atau ketiganya) | Barking menulis pemain - 1, Streaking menulis sama dengan pemain. Lembar Barking hanya meminta semua instruksi setup ekspansi diikuti. Kesimpulan: aturan Streaking (= pemain) yang berlaku. | PRELIMINARY |
| Jumlah pemain | Stok Kitten: 4 (dasar) + 1 (Streaking) + 1 (Imploding). Imploding diperlukan untuk 6 pemain; dengan Streaking, 6 pemain memakai keenam Kitten. | PRELIMINARY |

Dek dasar yang dipakai di sini diasumsikan 4 Exploding Kitten dan 6 Defuse, sesuai lembar ekspansi.

## 5. Konflik dan hal yang belum terjawab

### CONFLICT

- **C1. Defuse sisa saat setup.** Imploding EN 2023: langkah 2 mengembalikan semua sisa, tetapi kotak catatan di lembar yang sama hanya 2. Imploding ES: batas 2 hanya untuk 3 pemain. Streaking 2023: hanya 2; Streaking 2022: batas 2 hanya untuk 2-3 pemain. Barking: semua sisa dikembalikan. Perlu satu keputusan produk, terutama untuk gabungan ekspansi.
- **C2. Lokasi Imploding Kitten setelah membunuh.** EN: di depan pemain; ES: discard pile.

### UNVERIFIED (tidak diatur di sumber yang dibaca)

- U1. Imploding Kitten yang diambil lewat I'll Take That (terbuka atau tertutup): siapa yang menyisipkan atau tersingkir.
- U2. Potluck: apakah giliran berlanjut, dan bagaimana jika pemain terakhir menaruh Exploding Kitten simpanan (hanya tersirat bahwa itu mungkin).
- U3. Nasib Stash dan mahkota jika Tower of Power di-Nope, atau jika pemakainya mati.
- U4. Garbage Collection: urutan atau keserentakan pemilihan kartu.
- U5. Nasib Barking Kitten terbuka jika pemiliknya mati sebelum pasangannya dimainkan.
- U6. Meledak akibat Barking Kitten saat pemain terkena Attack: apakah giliran lain ikut terpengaruh.
- Field guide komprehensif daring resmi tidak bisa dibuka (HTTP 403/429), begitu juga halaman how-to-play Imploding dan Streaking (HTTP 526). Ruling tambahan di sana belum diperiksa.

## Sumber

| ID | Sumber | Jenis | Bagian |
|---|---|---|---|
| S1 | Aturan Imploding Kittens EN, LONS-202310-79: https://officialgamerules.org/wp-content/uploads/2025/02/Imploding-Kittens-Expansion-Rulebook.pdf | Salinan PDF resmi di host pihak ketiga (cross-check) | hlm. 1 setup, hlm. 2 field guide |
| S2 | Aturan Imploding Kittens ES, EKG-1EXP 01AUG2022 v3: https://cdn.svc.asmodee.net/production-asmodeees/uploads/2023/06/EKG-1EXP_Instructions_01AUG2022_ES_v3.pdf | Resmi (distributor Asmodee) | hlm. 1 setup, hlm. 2 field guide; jumlah kartu sama dengan S1 |
| S3 | Aturan Streaking Kittens, LONS-202310-77: https://cdn.shopify.com/s/files/1/0345/9180/1483/files/EKG-2EXP_Instructions_3OCT2023-R2.pdf?v=1698873331 | Resmi | hlm. 1 setup, hlm. 2 field guide |
| S4 | Aturan Streaking Kittens, 2022: https://ek-instructions.s3.amazonaws.com/streaking-kittens/streaking-kittens-rules.pdf | Resmi (revisi lama) | hlm. 1-2 |
| S5 | Aturan dasar edisi NSFW, 01FEB2024: https://cdn.shopify.com/s/files/1/0345/9180/1483/files/EKG-NSFW_Instructions_01FEB2024_Web.pdf?v=1751904284 | Resmi | field guide, kartu Nope |
| S6 | Aturan Barking Kittens, EKG-3EXP 23FEB23: https://cdn.shopify.com/s/files/1/0345/9180/1483/files/EKG-3EXP_Instructions_23FEB23_Web_1.pdf?v=1759766219 | Resmi | hlm. 1 setup, hlm. 2 field guide |
| S7 | Halaman produk Barking Kittens: https://www.explodingkittens.com/products/barking-kittens-expansion-pack | Resmi | isi kotak dan kompatibilitas |

Jumlah per kartu pada S1, S3, S4, dan S6 sudah diperiksa secara visual pada halaman PDF. Penguatan resmi untuk Imploding berasal dari S2.
