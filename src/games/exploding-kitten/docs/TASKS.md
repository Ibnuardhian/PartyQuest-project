# exploding-kitten: tasklist per fase

Game kartu baru PartyQuest, HP saja (tanpa TV di rilis pertama). Sumber kebutuhan: PRD v1.2. Sumber aturan: [RESEARCH_REPORT.md](RESEARCH_REPORT.md). Nama dan tampilan publik buatan sendiri: [DESIGN.md](DESIGN.md).

Cara kerja: tiap fase selesai kalau semua buktinya lulus, sudah direview subagent `reviewer`, dan user setuju. Tes dan build jalan di Docker. Commit dan push hanya atas izin user.

## Daftar kartu (acuan engine)

Kolom: O Original, PP Party Pack, Im Imploding, St Streaking, Ba Barking, Zo Zombie, GE Good vs Evil, RfD Recipes for Disaster (isi kotak; tiap resep memakai sebagian). "-" berarti tidak ada.

| Kartu acuan | Nama tampil | Fungsi | O | PP | Im | St | Ba | Zo | GE | RfD |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Exploding Kitten | Petasan | Gugur kecuali diselamatkan | 4 | 9 | - | 1 | - | 4 | 4 | 6 |
| Defuse | Siram | Selamat; petasan diselipkan lagi secara rahasia; giliran selesai | 6 | 10 | - | - | - | - | 6 | 8 |
| Nope | Eits! | Batalkan aksi; bisa dibalas Eits | 5 | 9 | - | - | - | 5 | 5 | 8 |
| Attack (2x) | Lempar Giliran | Akhiri giliran; pemain berikutnya 2 giliran (menumpuk: sisa + 2) | 4 | 5 | - | - | - | 2 | 2 | 6 |
| Skip | Lewat | Akhiri satu giliran tanpa tarik | 4 | 10 | - | - | - | 3 | - | 5 |
| Favor | Minta Jatah | Target memberi 1 kartu pilihannya | 4 | 6 | - | - | - | 3 | 4 | - |
| Shuffle | Kocok | Acak tumpukan tarik | 4 | 6 | - | - | - | 2 | 2 | 5 |
| See the Future (3x) | Intip 3 | Lihat 3 kartu teratas | 5 | 6 | - | - | - | 4 | - | 6 |
| Targeted Attack (2x) | Lempar Terarah | Attack ke target pilihan | - | 5 | 3 | - | - | - | 2 | 4 |
| Alter the Future (3x) | Susun 3 | Lihat dan susun ulang 3 kartu teratas | - | 6 | 4 | - | - | - | - | 3 |
| Draw from the Bottom | Ambil Bawah | Akhiri giliran dengan tarik kartu terbawah | - | 7 | 4 | - | - | - | - | 3 |
| Cat Cards | Kembang Api (5 jenis) | Tanpa efek; dipakai untuk kombo | 20 | 35 | - | - | - | 16 | 16 | 16 |
| Feral Cat | Kembang Api Liar | Pengganti kartu kembang api saja dalam kombo | - | 6 | 4 | - | - | - | 4 | 6 |
| Imploding Kitten | rilis 2 | Tarikan kedua gugur, tidak bisa diselamatkan | - | - | 1 | - | - | - | - | 4 |
| Reverse | rilis 2 | Balik arah dan akhiri giliran | - | - | 4 | - | - | - | - | 5 |
| Streaking Kitten | rilis 2 | Boleh menyimpan 1 petasan di tangan | - | - | - | 1 | - | - | - | 1 |
| Super Skip | rilis 2 | Akhiri semua giliran terutang | - | - | - | 1 | 1 | 2 | - | 2 |
| See the Future (5x) | rilis 2 | Lihat 5 kartu teratas | - | - | - | 1 | - | - | - | 3 |
| Alter the Future (5x) | rilis 2 | Susun ulang 5 kartu teratas | - | - | - | 1 | - | - | - | - |
| Swap Top and Bottom | rilis 2 | Tukar kartu teratas dan terbawah | - | - | - | 3 | - | - | - | 3 |
| Garbage Collection | rilis 2 | Tiap pemain memasukkan 1 kartu, lalu kocok | - | - | - | 1 | - | - | - | 2 |
| Catomic Bomb | rilis 2 | Semua petasan dipindah ke atas tumpukan | - | - | - | 1 | - | - | - | 1 |
| Mark | rilis 2 | 1 kartu target terlihat pemain lain | - | - | - | 3 | - | - | - | 4 |
| Curse of the Cat Butt | rilis 2 | Target bermain tanpa melihat tangannya | - | - | - | 2 | - | - | - | - |
| Barking Kitten | rilis 3 | Pasangannya memaksa pemegang lain Defuse atau gugur | - | - | - | - | 2 | - | - | 2 |
| Alter the Future (3x) NOW | rilis 3 | Susun 3, boleh di luar giliran | - | - | - | - | 2 | - | - | 2 |
| Bury | rilis 3 | Tarik lalu selipkan lagi secara rahasia | - | - | - | - | 2 | - | - | 4 |
| Personal Attack (3x) | rilis 3 | Ambil 3 giliran sendiri | - | - | - | - | 4 | - | - | 4 |
| Share the Future (3x) | rilis 3 | Susun 3 lalu tunjukkan ke pemain berikutnya | - | - | - | - | 2 | - | - | 4 |
| I'll Take That | rilis 3 | Tarikan target berikutnya diserahkan kepada pemasang | - | - | - | - | 4 | - | - | 4 |
| Potluck | rilis 3 | Tiap pemain menaruh 1 kartu di atas tumpukan | - | - | - | - | 2 | - | - | - |
| Tower of Power | rilis 3 | Simpanan kartu yang dicuri lebih dulu | - | - | - | - | 1 | - | - | - |
| Zombie Kitten | rilis 3 | Selamat, dan hidupkan 1 pemain yang gugur | - | - | - | - | - | 5 | - | - |
| Attack of the Dead | rilis 3 | 3 giliran per pemain gugur | - | - | - | - | - | 3 | - | - |
| Feed the Dead (NOW) | rilis 3 | Pemain hidup memberi kartu ke yang gugur | - | - | - | - | - | 2 | - | - |
| Clone | rilis 3 | Menyalin kartu teratas tumpukan buang | - | - | - | - | - | 3 | - | - |
| Grave Robber | rilis 3 | Tiap pemain gugur memasukkan 1 kartu pilihannya ke tumpukan tarik, lalu kocok | - | - | - | - | - | 1 | - | - |
| Dig Deeper | rilis 3 | Tolak kartu teratas, wajib ambil berikutnya | - | - | - | - | - | 4 | - | - |
| Clairvoyance (NOW) | rilis 3 | Lihat tempat petasan diselipkan | - | - | - | - | - | 2 | - | - |
| Armageddon | Adu Jimat | Duel Godcat lawan Devilcat | - | - | - | - | - | - | 3 | - |
| Raising Heck | Gali Bawah | Ambil kartu terbawah, simpan atau taruh di atas | - | - | - | - | - | - | 2 | - |
| Reveal the Future (3x) | Buka 3 | 3 kartu teratas diperlihatkan ke semua | - | - | - | - | - | - | 3 | - |
| Godcat | Jimat Emas | Kartu apa pun kecuali Nope; kembali ke alas | - | - | - | - | - | - | 1 | - |
| Devilcat | Jimat Gosong | Pemegangnya harus Defuse atau gugur | - | - | - | - | - | - | 1 | - |
| **Total** | | | **56** | **120** | **20** | **15** | **20** | **61** | **55** | **121** |

## Fase 0: Riset dan desain (tanpa kode)

- [x] 0.1 Riset manifest, fungsi, setup, dan rule semua pack dengan sumber dan status.
- [x] 0.2 Daftar kartu gabungan di atas, totalnya cocok per pack.
- [x] 0.3 Usul nama dan identitas ([DESIGN.md](DESIGN.md)).
- [x] 0.4 K1-K10 diputuskan, lihat [RESEARCH_REPORT.md](RESEARCH_REPORT.md).

**STOP: user menyetujui laporan, manifest, dan keputusan sebelum Fase 1.**

Fase 1-6 di bawah adalah untuk Rilis 1: Original 2-5, Party Pack 2-10, dan Good vs Evil 2-5.

## Fase 1: Kartu dan engine inti (murni, tanpa React/DB)

- [x] 1.1 `cards.ts` (registry: id, nama tampil, jumlah per profil dan pembagian paw, timing, target, bisa di-Eits, zona asal/tujuan) dan `rules.ts`. Bukti: tes total 56, 120, dan 55, pool 44/67/111.
- [x] 1.2 Setup per jumlah pemain (Original: sisa Siram masuk maksimal 2; Party Pack: semua sisa di pool masuk; Good vs Evil: sisa masuk maksimal 2, Jimat Emas dan Jimat Gosong mulai di alas) dan kocok Fisher-Yates dengan `crypto.randomInt`. Bukti: tes ukuran tumpukan 2-10 pemain dan konservasi kartu.
- [x] 1.3 Giliran, tarik, gugur, selamat, posisi selip (N kartu = N+1 celah), pemenang. Bukti: tes tiap transisi dan aksi tidak sah.
- [x] 1.4 Efek semua kartu aksi Rilis 1; tumpukan serang (sisa giliran + 2) dan Lewat mengurangi satu. Bukti: tes setelah selamat dan setelah gugur.
- [x] 1.5 Good vs Evil: Adu Jimat (dua jimat tertutup, lawan boleh menukar), Jimat Emas sebagai kartu apa pun kecuali Eits lalu kembali ke alas, Jimat Gosong (Siram atau gugur), Gali Bawah, Buka 3. Bukti: tes tiap jalur, termasuk Adu Jimat saat menanggung giliran serang.

## Fase 2: Reaksi, kombo, timeout

- [ ] 2.1 Jendela "Eits" dengan deadline server, berantai, hanya untuk kartu yang boleh. Bukti: tes rantai dan deadline.
- [ ] 2.2 Kombo kembar 2, kembar 3, dan 5 judul berbeda (ambil 1 kartu dari tumpukan buang) di semua profil. Bukti: tes valid dan tidak valid.
- [ ] 2.3 Timeout per state: giliran habis = tarik biasa, reaksi = lewat, pilih target = batal dan kartu kembali, pilihan wajib = acak yang sah, susun = urutan tetap, petasan saat memegang Siram mengikuti K8 (bukan "lewat"). Tidak pernah membuang kartu dari tangan. Bukti: tes per state.

## Fase 3: Online Room

- [ ] 3.1 `server/online.ts` (`OnlineGameServer`: settings, intent, view per pemain, `advance`, `usesPresence`). Bukti: view tidak memuat tangan lawan atau urutan tumpukan.
- [ ] 3.2 Aksi aman diulang (`actionId`, versi state). Bukti: tes double tap dan dua reaksi bersamaan.
- [ ] 3.3 Kunci game disepakati, migration, daftar di `online-registry.ts` dan `registry.ts` (`comingSoon: true`), ikon. Bukti: `npm run db:migrate` dan `site-icons.test.ts`.
- [ ] 3.4 Bot yang hanya memakai informasi publik dan tangannya sendiri. Bukti: autoplay 2, 5, 10 pemain, termasuk Good vs Evil.
- [ ] 3.5 Bench `/dev` (`AdapterBench`) dan log permainan publik tanpa rahasia. Bukti: satu ronde selesai dengan bot, tes isi log.

## Fase 4: Antarmuka HP

- [ ] 4.1 Setup dan lobby; posisi dan urutan mengikuti lobby yang ada. Bukti: screenshot berdampingan.
- [ ] 4.2 Tangan kipas (dari Nine Lives) dengan deskripsi kartu saat diketuk.
- [ ] 4.3 Pemilih target (dari Flip 7) sesuai K5.
- [ ] 4.4 Overlay reaksi, pemilih celah selip, intip/susun, panel log.
- [ ] 4.5 Tema, kartu tipografi dan ikon SVG, `prefers-reduced-motion`, SFX sendiri.

Bukti Fase 4: satu ronde penuh di browser dengan dua pemain.

## Fase 5: QA

- [ ] 5.1 Kebocoran tangan/tumpukan, aksi ganda, konflik versi, reconnect.
- [ ] 5.2 Lebar 320, 360, 390, 430 px; modal dengan keyboard terbuka; tangan penuh.
- [ ] 5.3 Kontras, fokus keyboard, target sentuh 44 px.
- [ ] 5.4 `vitest`, `typecheck`, `lint`, `build` lulus.

## Fase 6: Rilis

- [ ] 6.1 Landing dan kartu katalog; cabut `comingSoon` setelah user setuju.
- [ ] 6.2 Perbarui `AGENTS.md`, `README.md`, `STATUS.md`.
- [ ] 6.3 Review akhir, PR ke `main`. User yang merge.

## Rilis berikutnya

Rilis 2: Imploding dan Streaking. Rilis 3: Barking dan Zombie Kittens. Recipes for Disaster dan TV sesudahnya. Masing-masing dimulai dengan desain dan keputusan konfliknya sendiri.
