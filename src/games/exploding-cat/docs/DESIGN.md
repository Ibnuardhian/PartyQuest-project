# Desain tampilan (usul Fase 0)

Judul, folder, branch, kunci game, dan URL: Exploding Cat (`exploding-cat`), nama sementara untuk tahap pengembangan. Judul, teks, ikon, dan suara dibuat sendiri; logo dan teks rulebook penerbit tidak dipakai. Pengecualian sementara: muka kartu memakai art acuan pihak ketiga di `public/cards/exploding-cat/` (nama file = jenis kartu, 5:7), wajib diganti gambar buatan sendiri sebelum rilis (lihat README di folder itu). Ganti nama sebelum rilis publik lebih mudah daripada sesudahnya, karena kunci game tersimpan di database.

## Identitas

- Judul: **Exploding Cat**.
- Tema: gudang petasan dengan seekor kucing buatan sendiri yang meledak. Yang kena Exploding Cat tersingkir.
- Gaya "Bold & Modern" (arahan user 2026-12-26, menggantikan gaya komik): tegas, bersih, percaya diri, playful. Tidak ada panel komik, balon kata, halftone atau pola titik, bayangan offset keras, atau ilustrasi komik. Tanpa gradien atau glow yang tidak berfungsi, tanpa badge eyebrow dekoratif.
- Aksen dipakai hemat: satu siluet kucing geometris (`clip-path`) di hero landing dan di banner katalog. Tanpa meniru karakter kucing atau cap telapak penerbit.
- Bentuk: border 1px, radius 10-20px, bayangan lembut (`--ek-shadow-sm`, `--ek-shadow`).
- Font (self-host, woff2 latin, OFL di `public/fonts/`): Space Grotesk 600/700 untuk judul (`--ek-display`), Inter 500-700 untuk isi, tombol, dan label (`--ek-sans`). Nama family diberi awalan "EC" supaya tidak bocor ke game lain. Angka hitungan, timer, dan statistik tabular.
- Terang adalah default; gelap punya token sendiri (bukan inversi) dan mengikuti setelan tema situs (`<html data-theme>`, atau setelan sistem bila atribut tidak ada). Blok token gelap ditulis dua kali di `ui/exploding-cat.css`; ubah keduanya bersama.
- Banner katalog tetap merah datar `#B51F2B` di kedua tema (judul teks putih, ikon game di kanan atas), badan kartunya mengikuti tema. Lockup di landing bertukar `logo.svg` / `logo-dark.svg` sesuai tema. Lockup dan ikon (`public/icons/exploding-cat/`) masih memakai `#A91D27`.
- Lobby dan halaman gabung: struktur dan posisi tetap; hanya warna, font, permukaan, border, dan state.

## Meja

- Tumpukan tarik dan buang sama besar (ukuran kartu, 5:7). Semua ukuran kartu 5:7.
- Navbar: judul, satu baris teks edisi dan paket ("Party Pack: Imploding + Streaking"), lalu menu hamburger.
- Di desktop meja ada di kolom tengah dari tiga kolom: Godcat/Devilcat (tegak) dan kartu bertanda di kanan, sehingga posisi meja tidak pernah bergeser; semuanya ada di satu permukaan meja (mulai 768px, maksimal 1200px, radius 22px) yang mengambil semua tinggi sisa. Pemberitahuan serangan menempati jalur tetap di dalam meja, di atas gauge risiko (HP, desktop, dan TV). Di TV: giliran di kotak lebar paling atas, lalu tiga kolom: daftar pemain, meja (kotak Attack dan gauge, tumpukan tarik, buangan, Godcat/Devilcat di bawahnya), dan kejadian terakhir. Pemain gugur tertulis "Exploded" atau "Imploded" (di Zombie tetap "Gugur" dengan jumlah kartunya).
- Tombol dan item nama pemain: kotak bersudut `--ek-radius` (4px) dengan isian penuh (`--ek-fill`), tanpa garis tipis. Satu merah (`--ek-primary`) untuk judul, tumpukan dan punggung kartu, tombol utama, bar waktu di sheet, dan garis terpilih. Waktu giliran dan jendela Nope: bar warna teks, lalu oranye, lalu merah dengan angka di kotak merah (`timerState`). Ikon tombol berwarna tetap per aksi. Batal selalu paling kanan.
- Desktop (mulai 1024px, kecuali di bingkai HP `/dev`): pemain jadi daftar vertikal di kiri (panah giliran menunjuk turun atau naik), meja di tengah, dan tangan selebar layar di bawah dengan kartu 104px (miring paling banyak 2,5 derajat). Pemain yang sedang jalan: garis merah dan latar `soft`.
- Jendela Nope: dialog kecil melayang di atas meja (maksimal 680px) dengan bayangan tipis; meja tidak bergeser, tangan tetap terang dan bisa dimainkan.
- Punggung kartu: `deck` dengan bingkai `surface`; punggung Godcat emas dengan ikon (beda bentuk, bukan hanya warna).
- Di HP meja berasio tetap 3:2 (maksimal 360px) dan isinya mengikuti lebar meja (unit `cqw`). Mulai 768px tumpukan ada di panel 380-420px di tengah permukaan meja, dengan kartu 84-90px.
- Kartu tumpukan tarik tanpa tulisan, hanya ikon, jadi posisi ikon tidak pernah bergeser. Keterangan di bawahnya "Tarik Kartu" untuk pemain yang boleh menarik, "Tarik" untuk yang lain. Abu-abu (`--ek-strong`) hanya saat jeda 5 detik Zombie.
- Selipkan: gambar tumpukan berisi satu garis per kartu, dengan tinggi 112px sampai 260px mengikuti jumlahnya.
- Kotak centang "Nope untukku saja" ada di samping tombol lipat kartu, bisa diubah kapan saja. Disimpan per HP; bila aktif, jendela yang bukan tentang pemain itu tidak memunculkan pertanyaan dan menjawab "Tidak" sesudah 1 detik. Dialog Nope tidak pernah bisa di-scroll.
- Kocok: enam punggung kartu di atas tumpukan tarik terbelah dua lalu menyatu, dua kali dalam 1,6 detik, bersama suara `sfx/shuffle.mp3` (potongan 1,6 detik dari rekaman kiriman pemilik, ujungnya dipudarkan). Reduced motion: hanya suara dan baris log.
- "Bury" di HP: kartu 56px dengan nama di sampingnya, supaya tumpukan dan tombol tetap terlihat.
- Pemberitahuan serangan (`AttackBanner`): api SVG + CSS dengan angka giliran yang terutang, mulai dari 1, tiga tingkat (`--ec-out` / `--ec-in`); judul 15px di meja, lebih tenang bila yang diserang orang lain.
- Area tangan di bawah tembus pandang; hanya bagian tengah halaman yang bergulir, jadi meja tidak lewat di belakang kartu.
- Pop-up pemenang di tengah layar dengan suara kemenangan (`sfx/win.m4a`, sekali per ronde, mengikuti tombol suara).
- Hasil Armageddon adalah lapisan di atas layar yang bisa ditembus ketukan (4,5 detik); sheet di bawahnya dipendekkan supaya timernya tetap terlihat.
- Reduced motion: api diam, kartu tidak bergerak, muka kartu langsung terbuka; informasinya sama.

Paket Streaking: "Streaking Kitten" tampil sebagai **Streaking Cat**, kartu lain memakai nama cetakan (termasuk Catomic Bomb dan Curse of the Cat Butt). Kartu bertanda diberi label teks "Tanda" dan daftar "Kartu bertanda" di bawah meja. Tangan yang terkutuk tampil sebagai punggung kartu dalam kisi (ketuk untuk memilih, lalu tombol). Lihat atau atur 5 kartu tampil sebagai daftar tegak bernomor; 3 kartu tetap satu baris. Nama kartu tertulis di bawah gambar di sheet intip, kartu dari dasar, dan di bawah tumpukan buang.

## Token

| Token `--ek-*` | Terang | Gelap | Pakai |
| --- | --- | --- | --- |
| `bg` | `#F7F1E8` | `#171316` | latar halaman |
| `surface` | `#FFFFFF` | `#221C20` | kartu, sheet, form |
| `control` | `#F1E9DC` | `#2E262B` | tab, hover, disabled |
| `text` | `#272126` | `#F6EFE8` | teks, fokus, state terpilih |
| `muted` | `#6B605D` | `#BCAFAA` | teks sekunder |
| `primary` / `hover` | `#B51F2B` / `#981A24` | `#C22B37` / `#CC3340` | isian tombol utama, teks putih |
| `accent` | `#B51F2B` | `#FF8F80` | merah sebagai teks atau garis |
| `border` | `#E3D9CB` | `#40353B` | border dekoratif |
| `strong` | `#897C77` | `#8D7E84` | batas kontrol (minimal 3:1) |
| `soft` | `#FBE3DF` | `#46232A` | error, kartu Exploding Cat |
| `ok` / `warn` | `#1D6B3F` / `#855200` | `#83D4A4` / `#F0B45C` | status |
| `deck` | `#78131D` | `#6E1C27` | tumpukan tarik saat tidak bisa diambil |
| `flame` / `gold` | `#E94C32` / `#E9A43B` | sama | dekorasi dan penanda, tidak pernah teks kecil di atas terang |

Nama pemain selalu tebal dan memakai warna kursinya (`--ek-p1` sampai `--ek-p10`, `ui/player-name.tsx`; titik warna di daftar pemain dan pilihan sasaran), di status, baris Nope, toast, log, dan duel. Tiap warna minimal 4.5:1 di `bg`, `surface`, `control`, `soft`, terang dan gelap (`ui/player-colors.test.ts`). Tombol dan `aria-label` tetap teks polos.

Tombol tutup (X) semua sheet, termasuk "Cara Bermain", merah: putih di `primary`.

Kontras (WCAG), terang lalu gelap, urutan latar `bg` / `surface` / `control`:

| Pasangan | Terang | Gelap |
| --- | --- | --- |
| `text` | 14,04 / 15,77 / 13,09 | 16,15 / 14,69 / 12,90 |
| `muted` | 5,41 / 6,08 / 5,04 | 8,63 / 7,85 / 6,90 |
| `accent` | 5,85 / 6,57 / 5,45 | 8,32 / 7,56 / 6,65 |
| `ok` | 5,80 / 6,51 / 5,40 | 10,44 / 9,50 / 8,34 |
| `warn` | 5,84 / 6,55 / 5,44 | 9,98 / 9,07 / 7,97 |
| `strong` (non-teks) | 3,59 / 4,03 / 3,34 | 4,78 / 4,34 / 3,82 |
| putih di `primary` / `hover` | 6,57 / 8,37 | 5,68 / 5,10 |
| `text` di `soft` | 12,88 | 12,01 |

Keputusan user (2026-12-25): kartu aksi memakai nama acuannya (Defuse, Nope, Attack, dan seterusnya); nama buatan sendiri hanya untuk Exploding Cat. Kartu kucing memakai nama acuannya (Tacocat, Cattermelon, Hairy Potato Cat, Beard Cat, Rainbow-Ralphing Cat, Feral Cat), begitu juga Godcat dan Devilcat; gambar finalnya akan buatan sendiri, dan urusan lisensi nama ditangani user sebelum rilis publik. Nama tampil tiap kartu Rilis 1 ada di kolom "Nama tampil" pada [TASKS.md](TASKS.md). Kartu aksi rilis berikutnya juga berbahasa Inggris (Catomic Bomb menjadi Atomic Bomb, Curse of the Cat Butt menjadi Curse). Kartu karakter rilis berikutnya diberi nama saat desain rilis itu.

Paket Imploding: Imploding Kitten tampil sebagai **Imploding Cat** (usul 2026-12-26, mengikuti pola nama Exploding Cat; belum disetujui user). Ikon sendiri (di alas, daftar, dan sheet): kepala kucing kecil dengan panah yang runtuh ke dalam dari empat sudut. Reverse memakai nama acuannya (ikon dua panah berbalik). Saat Imploding Cat terbuka di paling atas, tumpukan tarik menampilkan muka kartunya dengan nama di bawahnya (bukan hanya warna).
