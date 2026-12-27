# exploding-cat: tasklist per fase

Game kartu baru PartyQuest, HP saja (tanpa TV di rilis pertama). Sumber kebutuhan: PRD v1.2. Sumber aturan: [RESEARCH_REPORT.md](RESEARCH_REPORT.md). Nama dan tampilan publik buatan sendiri: [DESIGN.md](DESIGN.md).

Cara kerja: tiap fase selesai kalau semua buktinya lulus, sudah direview subagent `reviewer`, dan user setuju. Tes dan build jalan di Docker. Commit dan push hanya atas izin user.

## Daftar kartu (acuan engine)

Kolom: O Original, PP Party Pack, Im Imploding, St Streaking, Ba Barking, Zo Zombie, GE Good vs Evil, RfD Recipes for Disaster (isi kotak; tiap resep memakai sebagian). "-" berarti tidak ada.

| Kartu acuan | Nama tampil | Fungsi | O | PP | Im | St | Ba | Zo | GE | RfD |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Exploding Cat | Exploding Cat | Gugur kecuali diselamatkan | 4 | 9 | - | 1 | - | 4 | 4 | 6 |
| Defuse | Defuse | Selamat; Exploding Cat diselipkan lagi secara rahasia; giliran selesai | 6 | 10 | - | - | - | - | 6 | 8 |
| Nope | Nope | Batalkan aksi; bisa dibalas Nope | 5 | 9 | - | - | - | 5 | 5 | 8 |
| Attack (2x) | Attack (2x) | Akhiri giliran; pemain berikutnya 2 giliran (menumpuk: sisa + 2) | 4 | 5 | - | - | - | 2 | 2 | 6 |
| Skip | Skip | Akhiri satu giliran tanpa tarik | 4 | 10 | - | - | - | 3 | - | 5 |
| Favor | Favor | Target memberi 1 kartu pilihannya | 4 | 6 | - | - | - | 3 | 4 | - |
| Shuffle | Shuffle | Acak tumpukan tarik | 4 | 6 | - | - | - | 2 | 2 | 5 |
| See the Future (3x) | See the Future (3x) | Lihat 3 kartu teratas | 5 | 6 | - | - | - | 4 | - | 6 |
| Targeted Attack (2x) | Targeted Attack (2x) | Attack ke target pilihan | - | 5 | 3 | - | - | - | 2 | 4 |
| Alter the Future (3x) | Alter the Future (3x) | Lihat dan susun ulang 3 kartu teratas | - | 6 | 4 | - | - | - | - | 3 |
| Draw from the Bottom | Draw from the Bottom | Akhiri giliran dengan tarik kartu terbawah | - | 7 | 4 | - | - | - | - | 3 |
| Cat Cards | Tacocat, Cattermelon, Hairy Potato Cat, Beard Cat, Rainbow-Ralphing Cat, Zombie Cat (hanya RfD) | Tanpa efek; dipakai untuk kombo | 20 | 35 | - | - | - | 16 | 16 | 16 |
| Feral Cat | Feral Cat | Pengganti kartu kucing saja dalam kombo | - | 6 | 4 | - | - | - | 4 | 6 |
| Imploding Kitten | Imploding Cat (usul) | Tarikan kedua gugur, tidak bisa diselamatkan | - | - | 1 | - | - | - | - | 4 |
| Reverse | Reverse | Balik arah dan akhiri giliran | - | - | 4 | - | - | - | - | 5 |
| Streaking Kitten | belum diberi nama (rilis 2) | Boleh menyimpan 1 Exploding Cat di tangan | - | - | - | 1 | - | - | - | 1 |
| Super Skip | Super Skip | Akhiri semua giliran terutang | - | - | - | 1 | 1 | 2 | - | 2 |
| See the Future (5x) | See the Future (5x) | Lihat 5 kartu teratas | - | - | - | 1 | - | - | - | 3 |
| Alter the Future (5x) | Alter the Future (5x) | Susun ulang 5 kartu teratas | - | - | - | 1 | - | - | - | - |
| Swap Top and Bottom | Swap Top and Bottom | Tukar kartu teratas dan terbawah | - | - | - | 3 | - | - | - | 3 |
| Garbage Collection | Garbage Collection | Tiap pemain memasukkan 1 kartu, lalu kocok | - | - | - | 1 | - | - | - | 2 |
| Catomic Bomb | Atomic Bomb | Semua Exploding Cat dipindah ke atas tumpukan | - | - | - | 1 | - | - | - | 1 |
| Mark | Mark | 1 kartu target terlihat pemain lain | - | - | - | 3 | - | - | - | 4 |
| Curse of the Cat Butt | Curse | Target bermain tanpa melihat tangannya | - | - | - | 2 | - | - | - | - |
| Barking Kitten | belum diberi nama (rilis 3) | Pasangannya memaksa pemegang lain Defuse atau gugur | - | - | - | - | 2 | - | - | 2 |
| Alter the Future (3x) NOW | Alter the Future (3x) NOW | Susun 3, boleh di luar giliran | - | - | - | - | 2 | - | - | 2 |
| Bury | Bury | Tarik lalu selipkan lagi secara rahasia | - | - | - | - | 2 | - | - | 4 |
| Personal Attack (3x) | Personal Attack (3x) | Ambil 3 giliran sendiri | - | - | - | - | 4 | - | - | 4 |
| Share the Future (3x) | Share the Future (3x) | Susun 3 lalu tunjukkan ke pemain berikutnya | - | - | - | - | 2 | - | - | 4 |
| I'll Take That | I'll Take That | Tarikan target berikutnya diserahkan kepada pemasang | - | - | - | - | 4 | - | - | 4 |
| Potluck | Potluck | Tiap pemain menaruh 1 kartu di atas tumpukan | - | - | - | - | 2 | - | - | - |
| Tower of Power | Tower of Power | Simpanan kartu yang dicuri lebih dulu | - | - | - | - | 1 | - | - | - |
| Zombie Kitten | belum diberi nama (rilis 3) | Selamat, dan hidupkan 1 pemain yang gugur | - | - | - | - | - | 5 | - | - |
| Attack of the Dead | Attack of the Dead | 3 giliran per pemain gugur | - | - | - | - | - | 3 | - | - |
| Feed the Dead (NOW) | Feed the Dead (NOW) | Pemain hidup memberi kartu ke yang gugur | - | - | - | - | - | 2 | - | - |
| Clone | Clone | Menyalin kartu teratas tumpukan buang | - | - | - | - | - | 3 | - | - |
| Grave Robber | Grave Robber | Tiap pemain gugur memasukkan 1 kartu pilihannya ke tumpukan tarik, lalu kocok | - | - | - | - | - | 1 | - | - |
| Dig Deeper | Dig Deeper | Tolak kartu teratas, wajib ambil berikutnya | - | - | - | - | - | 4 | - | - |
| Clairvoyance (NOW) | Clairvoyance (NOW) | Lihat tempat Exploding Cat diselipkan | - | - | - | - | - | 2 | - | - |
| Armageddon | Armageddon | Duel Godcat lawan Devilcat | - | - | - | - | - | - | 3 | - |
| Raising Heck | Raising Heck | Ambil kartu terbawah, simpan atau taruh di atas | - | - | - | - | - | - | 2 | - |
| Reveal the Future (3x) | Reveal the Future (3x) | 3 kartu teratas diperlihatkan ke semua | - | - | - | - | - | - | 3 | - |
| Godcat | Godcat | Kartu apa pun kecuali Nope; kembali ke alas | - | - | - | - | - | - | 1 | - |
| Devilcat | Devilcat | Pemegangnya harus Defuse atau gugur | - | - | - | - | - | - | 1 | - |
| **Total** | | | **56** | **120** | **20** | **15** | **20** | **61** | **55** | **121** |

## Fase 0: Riset dan desain (tanpa kode)

- [x] 0.1 Riset manifest, fungsi, setup, dan rule semua pack dengan sumber dan status.
- [x] 0.2 Daftar kartu gabungan di atas, totalnya cocok per pack.
- [x] 0.3 Usul nama dan identitas ([DESIGN.md](DESIGN.md)).
- [x] 0.4 K1-K10 diputuskan, lihat [RESEARCH_REPORT.md](RESEARCH_REPORT.md).

**STOP: user menyetujui laporan, manifest, dan keputusan sebelum Fase 1.**

Fase 1-6 di bawah adalah untuk Rilis 1: Original 2-5, Party Pack 2-10, dan Good vs Evil 2-5.

## Fase 1: Kartu dan engine inti (murni, tanpa React/DB)

- [x] 1.1 `cards.ts` (registry: id, nama tampil, jumlah per profil dan pembagian paw, timing, target, bisa di-Nope, zona asal/tujuan) dan `rules.ts`. Bukti: tes total 56, 120, dan 55, pool 44/67/111.
- [x] 1.2 Setup per jumlah pemain (Original: sisa Defuse masuk maksimal 2; Party Pack: semua sisa di pool masuk; Good vs Evil: sisa masuk maksimal 2, Godcat dan Devilcat mulai di alas) dan kocok Fisher-Yates dengan `crypto.randomInt`. Bukti: tes ukuran tumpukan 2-10 pemain dan konservasi kartu.
- [x] 1.3 Giliran, tarik, gugur, selamat, posisi selip (N kartu = N+1 celah), pemenang. Bukti: tes tiap transisi dan aksi tidak sah.
- [x] 1.4 Efek semua kartu aksi Rilis 1; tumpukan serang (sisa giliran + 2) dan Skip mengurangi satu. Bukti: tes setelah selamat dan setelah gugur.
- [x] 1.5 Good vs Evil: Armageddon (dua jimat tertutup, lawan boleh menukar), Godcat sebagai kartu apa pun kecuali Nope lalu kembali ke alas, Devilcat (Defuse atau gugur), Raising Heck, Reveal the Future (3x). Bukti: tes tiap jalur, termasuk Armageddon saat menanggung giliran serang.

## Fase 2: Reaksi, kombo, timeout

- [x] 2.1 Jendela "Nope" dengan deadline server, berantai, hanya untuk kartu yang boleh. Bukti: tes rantai dan deadline.
- [x] 2.2 Kombo kembar 2, kembar 3, dan 5 judul berbeda (ambil 1 kartu dari tumpukan buang) di semua profil. Bukti: tes valid dan tidak valid.
- [x] 2.3 Timeout per state: giliran habis = tarik biasa, reaksi = lewat, pilih target = batal dan kartu kembali, pilihan wajib = acak yang sah, susun = urutan tetap, Exploding Cat saat memegang Defuse mengikuti K8 (bukan "lewat"). Tidak pernah membuang kartu dari tangan. Bukti: tes per state.

## Fase 3: Online Room

- [x] 3.1 `server/online.ts` (`OnlineGameServer`: settings, intent, view per pemain, `advance`, `usesPresence`). Bukti: view tidak memuat tangan lawan atau urutan tumpukan.
- [x] 3.2 Aksi aman diulang (`actionId`, versi state). Bukti: tes double tap dan dua reaksi bersamaan.
- [x] 3.3 Kunci game disepakati, migration, daftar di `online-registry.ts` dan `registry.ts` (`comingSoon: true`), ikon. Bukti: `npm run db:migrate` dan `site-icons.test.ts`.
- [x] 3.4 Bot yang hanya memakai informasi publik dan tangannya sendiri. Bukti: autoplay 2, 5, 10 pemain, termasuk Good vs Evil.
- [x] 3.5 Bench `/dev` (`AdapterBench`) dan log permainan publik tanpa rahasia. Bukti: satu ronde selesai dengan bot, tes isi log.

## Fase 4: Antarmuka HP

- [x] 4.1 Setup dan lobby; posisi dan urutan mengikuti lobby yang ada. Bukti: screenshot berdampingan.
- [x] 4.2 Tangan kipas (dari Nine Lives) dengan deskripsi kartu saat diketuk.
- [x] 4.3 Pemilih target (dari Flip 7) sesuai K5.
- [x] 4.4 Overlay reaksi, pemilih celah selip, intip/susun, panel log.
- [x] 4.5 Tema, kartu tipografi dan ikon SVG, `prefers-reduced-motion`, SFX sendiri.

Bukti Fase 4: satu ronde penuh di browser dengan dua pemain.

## Fase 5: QA

- [x] 5.1 Kebocoran tangan/tumpukan, aksi ganda, konflik versi, reconnect. Bukti: `server/online.test.ts` (adapter; belum diuji di HP dan PostgreSQL sungguhan).
- [x] 5.2 Lebar 320, 360, 390, 430 px; modal dengan keyboard terbuka; tangan penuh.
- [x] 5.3 Kontras, fokus keyboard, target sentuh 44 px.
- [x] 5.4 `vitest`, `typecheck`, `lint`, `build` lulus.

## Fase 6: Rilis

- [x] 6.1 Landing dan kartu katalog; cabut `comingSoon` setelah user setuju. Bukti: `ui/setup.test.tsx`; landing (320 dan 1264 px) dan kartu katalog dicek di browser.
- [x] 6.2 Perbarui `AGENTS.md`, `README.md`, `STATUS.md`.
- [ ] 6.3 Review akhir, PR ke `main`. User yang merge.

## Rilis 2a: paket Imploding

- [x] Toggle lobby, setup, Imploding Cat, Reverse, arah giliran, meteran, bot, log, aturan, skenario `/dev`. Bukti: `engine/imploding.test.ts`, `engine/conservation.test.ts`, `server/online.test.ts`, `bot.test.ts`, `dev/scenarios.test.ts`.
- [ ] Cek di browser (320 px, kedua tema) dan satu ronde di HP.
- [ ] Review subagent `reviewer`; user menyetujui nama "Imploding Cat".

## Rilis 2b: paket Streaking

- [x] Toggle lobby, setup, sembilan kartu, Cat tersimpan, kutukan, Garbage Collection, bot, log, aturan, skenario `/dev`. Bukti: `engine/streaking.test.ts`, `engine/conservation.test.ts`, `server/online.test.ts`, `bot.test.ts`, `dev/scenarios.test.ts`.
- [ ] Cek di browser (320 px, desktop, kedua tema) dan satu ronde di HP.
- [ ] Review subagent `reviewer`.

## Rilis 4: Recipes for Disaster (menunggu cek visual dan review)

- [x] Edisi `recipes` + 11 resep, setup, pemilih resep di lobi, baris edisi di navbar, teks aturan, bot, skenario `/dev` Black Hole. Bukti: `recipes.test.ts`, `engine/conservation.test.ts` dan `bot.test.ts` (tiap resep dan jumlah pemain).
- [x] Kartu Zombie Cat (`cat-zombie`) menggantikan pengganti Hairy Potato di resep.
- [x] "Buat sendiri": editor dek di lobi, validasi server, ringkasan baca saja, bot, skenario `/dev`. Bukti: `recipes.test.ts` dan dek acak di `engine/conservation.test.ts` serta `bot.test.ts` (2-5 pemain).
- [ ] Cek di browser (390 px dan desktop, terang/gelap) dan satu ronde di HP.
- [ ] Review subagent `reviewer`.

## Rilis berikutnya

Rilis 2: Imploding dan Streaking (selesai). Rilis 3: Barking (selesai, lihat REQUIREMENTS) dan Zombie Kittens. Recipes for Disaster dan TV sesudahnya. Masing-masing dimulai dengan desain dan keputusan konfliknya sendiri.

## Rilis 5: layar TV (menunggu cek di TV dan HP asli)

Keputusan user (27 Des 2026): saat TV terhubung, HP hanya kontroler (tangan, tombol tarik, dan keputusan).

- [x] `publicView` tanpa kartu tangan, halaman pairing dan TV, ruang tunggu bersama, HP mode kontroler, TV di `/dev`. Bukti: tes "the TV" di `server/online.test.ts`, pairing dan meja dicek di browser.
- [ ] Satu ronde di TV dan HP asli.

## Rencana rilis 3b: Zombie Kittens (menunggu cek visual dan review)

Keputusan user (27 Des 2026):
- Zombie **hanya** toggle ekspansi `zombie` (22 kartu, 9 jenis) untuk game dasar (Original dan Party Pack), 2-5 pemain. Tidak ada edisi tersendiri.
- Boleh digabung dengan Imploding, Streaking, dan Barking; tidak pernah dengan Good vs Evil.
- Pemain gugur tetap tampil di daftar pemain, berwarna abu-abu.
- Aggro Kittens dan Creepy Kittens ditunda sampai ada lembar aturan resmi.

Jumlah kartu dan setup: `research/zombie-expansions.md` §2-3. Aturan per kartu juga dicek ke lembar resmi
(lembar mandiri, jumlah kartunya tidak dipakai): https://ek-instructions.s3.amazonaws.com/ek-zombie-kittens/zombie-kittens-rules.pdf

- [x] 1. Aturan: kartu, setup, status gugur, hidup lagi (`cards.ts`, `rules.ts`, `engine/`). Bukti: tes aturan dan jumlah kartu tetap untuk 2-5 pemain.
- [x] 2. Server dan bot: yang boleh dilihat dan dilakukan pemain gugur (`contract.ts`, `server/online.ts`, `bot.ts`). Bukti: tes kebocoran informasi, game bot selesai tanpa macet.
- [x] 3. Tampilan (cek ukuran HP dan review belum): layar pemain gugur, pilih pemain yang dihidupkan, toggle di lobi, teks aturan, skenario `/dev`. Bukti: typecheck, lint, build, cek ukuran HP, review.
