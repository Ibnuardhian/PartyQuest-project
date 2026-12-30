# 03 — Tampilan TV/HP dan Desain Suara

Sumber: PRD §5 (arsitektur antarmuka, dua tahap: fungsional dulu lalu polish), disalin apa adanya dengan catatan adaptasi di kotak kutipan. Suara tidak ada di PRD sebagai spesifikasi rinci (hanya "Audio & VO Dispatcher" di §2); bagian audio di bawah disusun dari reuse Nine Lives yang nyata (lihat `README.md` §3).

## 1. Tahap fungsional (prioritas utama — playable core)

**Layar TV (16:9 shared board):**
- Grid responsif semua pemain sekaligus: `2×2` untuk 2–4 pemain, `3×2` untuk 5–6 pemain, `4×2` untuk 7–8 pemain, `4×3` untuk 9–12 pemain.
- Tiap kotak pemain: nama, total skor, status (`ACTIVE`/`STAY`/`BUST`), daftar kartu angka terbuka (face-up), daftar Negative Modifier aktif, kalkulasi skor ronde sementara.
- Header: nomor ronde, target skor, badge `BRUTAL MODE` (jika aktif), sisa kartu deck, Last Action Banner (log aksi terakhir).

**Layar HP (100dvh pure controller):**
- Header status: nama pemain, status giliran, skor saat ini (`Total / Target`).
- Satu baris per pemain (menggantikan "Personal Mini-Card Strip" di PRD, 24 Desember 2026): nama, status, skor berjalan, kartu; baris sendiri ditandai titik hijau di depan nama dan memuat peringatan The Zero atau Lucky 13. Saat TV tersambung hanya baris sendiri yang tampil. Status STAY dan BUST tampil sebagai stempel di tengah kartu; giliran ditandai sorotan kotak. Mulai 4 pemain baris disusun dua kolom, mulai 7 pemain tiga kolom; memilih sasaran dilakukan di modal: ketuk baris pemain, lalu kartunya. Bonus Flip 7 di Brutal Mode tanpa modal: tombol bawah "+15 untuk diri sendiri" berubah menjadi "-15 ke <nama>" saat lawan diketuk (di meja, atau di daftar lawan saat TV tersambung), dan ketuk lagi membatalkan. Kartu Action yang sedang dipakai dan Negative Modifier yang belum punya target tampil (garis putus-putus) di baris pemegangnya; kartu Action yang sudah dipakai terbang ke tumpukan buangan.
- Zona aksi utama:
  - Tombol HIT dan STAY menempel di bawah layar (STAY terkunci bila memegang The Zero atau belum punya kartu angka; bila memegang The Zero, HIT juga terkunci karena berjalan otomatis, dengan banner "The Zero: HIT berjalan otomatis.").
  - Daftar tombol pemilih pemain target saat kartu Action/Negative Modifier aktif.
  - Pemilih kartu spesifik milik target untuk Steal/Swap/Discard (semuanya menawarkan kartu angka dan Negative Modifier; label `[RISIKO BUST]` bila kartu angka itu kembar dengan kartu milik penerimanya).
  - Pilihan `+15 Poin Sendiri` vs `-15 Poin Lawan` saat memicu Flip 7 di Brutal Mode.

> **Adaptasi:** kode room platform 6 karakter (bukan "4-digit" seperti disebut PRD §2). TV mengikuti pola `publicView` Werewolf/Nine Lives; apakah TV wajib atau opsional masih `[F1]` di `README.md` §5. Grid pemain, Last Action Banner, dan picker target dibangun baru (tidak ada komponen platform generik untuk ini); kerangka layar (shell TV/HP, pairing, tombol tersier Aturan/Ulang Game/Bubarkan Room) meniru `src/games/nine-lives/ui/{tv-stage,tv-lobby,online-game}.tsx`.

## 2. Tahap polish UI (fase paling akhir)

- Proporsi kartu poker `5:7` dan overlapping stack: kartu dasar TV `104×146px` (2–4 pemain), `80×112px` (5–12 pemain), overlap horizontal 38% (maksimal 7 slot kartu angka).
- Visual state meja: rotasi kartu paling kiri 90° untuk status STAY, animasi flip tertutup (face-down) untuk BUST, tucked badge modifier (`52×36px`) di sudut kanan atas kotak pemain.
- Ergonomi mobile: zona ibu jari `12%` header / `26%` mini-card strip / `62%` action zone, animasi transisi kartu, integrasi SFX/VO Bahasa Indonesia, audit visual selaras tema cerah PartyQuest.

### 2b. Wajah kartu (panduan pengguna, 24 Desember 2026; mengikuti referensi Flip7.docx)

Satu komponen `ui/card-face.tsx` (`CardFace`, `CardBack`) dengan gaya di `ui/card-face.css`, dipakai TV dan HP.

- Token: krem `#FFF2D5`/`#F5EBD0`, navy `#1D3576`, emas `#F2C94C`. Angka memakai Barlow Condensed ExtraBold (`public/fonts/`, lisensi OFL).
- Angka biasa: satu warna per angka mengikuti dek cetak, dipakai pada angka, ikon, dan strip sudut (1 abu kecokelatan `#8C8272`, 2 hijau zaitun `#A9B81C`, 3 merah muda tua `#D6336C`, 4 teal `#16A3B5`, 5 hijau `#249A48`, 6 ungu `#8B3FA6`, 7 bata `#C9705F`, 8 hijau muda `#74B32E`, 9 oranye `#EC7A1C`, 10 merah `#D62F2B`, 11 biru `#3560BC`, 12 abu biru `#66708A`, 13 cokelat `#8A5A2B`). Tingkat risiko tetap terbaca dari jumlah garis ikon (1-4 satu, 5-9 dua, 10-13 tiga).
- The Zero dan Lucky 13: krem, bingkai emas, angka bergaris pelangi (ikon gembok / bintang). Unlucky 7: abu-abu penuh.
- Modifier: merah `#EE5B49`, teks krem berbingkai navy; `÷2` bergaris diagonal.
- Action: warna solid per aksi, pita krem, satu ikon (Swap lime, Just One More cyan, Steal oranye, Discard lavender, Flip Four kuning).
- Ukuran: hero 140×196, TV 104×146 / 80×112, mini HP 44×62. Kartu tertutup: navy dengan monogram F7.
- State: STAY memutar kartu paling kiri 90°; BUST membalik kartu angka dan memberi stempel; Brutal Mode menambah bingkai papan TV bergaris navy/coral.
- Jika kotak TV terlalu sempit untuk 7 kartu, jarak antar kartu menyusut di bawah 38% supaya tidak meluber.

- Deskripsi kartu (`cardDescription`, `ui/card-face.tsx`) muncul saat hover, ketuk, atau fokus keyboard lewat satu bubble (`ui/card-tips.ts`). Teksnya harus sesuai `rules.ts` dan engine. Kartu di dalam tombol pilihan hanya menampilkannya saat hover/fokus, karena ketukan langsung memilih.

### 2c. Halaman setup sebagai landing page (24 Desember 2026, brief pengguna)

`/games/flip-7-vengeance` adalah landing page retro arcade dengan palet tetap krem/navy (tidak mengikuti tema terang/gelap situs): hero, panel buat/gabung room, inti permainan, kartu aksi, galeri contoh kartu, cara main, ajakan, footer. Teks dan contoh kartu ada di `ui/landing-content.ts` (harus sesuai `rules.ts`), gaya di `ui/landing.css`. Link toko belum ada, jadi "GET THE GAME" tampil sebagai placeholder.

### 2d. Kartu bergerak, BUST, dan waktu yang sama di semua layar (24 Desember 2026)

- Deck (sisa kartu) dan tumpukan buangan terlihat di HP dan TV. Kartu terbang tertutup dari deck ke baris penerima; antar baris untuk Steal dan Swap; ke buangan untuk Discard dan Unlucky 7. HP di samping TV tidak menampilkan baris lain, jadi kartu dari atau ke pemain lain masuk dan keluar lewat tepi atas.
- Selama kartu di udara, layar menampilkan meja sebelumnya; tombol dan pilihan menunggu sampai layar menyusul.
- BUST: kartu terbang lalu terbuka di baris, kartu kembarnya disorot ("Angka n kembar!") selama 1,5 detik, baris menutup dengan stempel BUST dan suara, baru skor turun. Sama untuk BUST dari Flip Four, Just One More, Steal, Swap, dan BUST yang mengakhiri ronde. Dengan `prefers-reduced-motion` urutannya tetap, tanpa terbang dan balik.
- Setiap kejadian punya waktu mulai bersama 300 ms ke depan (`startAt`); tiap layar mengoreksi jamnya dengan `serverNow`. Layar yang baru tahu lebih dari 250 ms setelahnya memutar dari saat itu; yang terlambat lebih dari 2 detik setelah selesai langsung menampilkan meja.
- Lobi memuat suara dan font lebih dulu.
- Durasi ada di `motion.ts` (dipakai server untuk HIT otomatis dan oleh layar); urutan gambar di `ui/staging.ts`.

## 3. Desain suara (disusun dari reuse nyata, bukan dari PRD)

PRD menyebut "Audio & VO Dispatcher ... reuse penuh" tetapi tidak merinci event suara seperti PRD Nine Lives aslinya pernah lakukan. Karena Flip 7 tidak punya giliran malam bernarasi (beda dari Werewolf), kebutuhannya adalah **SFX pendek**, bukan narator TTS. Pola yang ditiru: `src/games/nine-lives/ui/sfx.ts` (satu `SfxEngine` per game, baca `sfx-pack.json` miliknya, fallback sintesis Web Audio saat berkas MP3 belum ada) dan `src/games/nine-lives/ui/table-sounds.ts` (pemetaan perubahan state publik → daftar `Cue` bersuara, dimainkan di "meja" (TV atau HP Host tanpa TV), kecuali draw dan bust yang berbunyi di semua layar).

| Event Flip 7 | SFX | Sumber berkas |
| --- | --- | --- |
| Setiap kartu yang keluar dari deck (HIT, tarikan Action/Modifier, Flip Four) | `draw` | `public/audio/flip-7-vengeance/sfx/draw.mp3` (sebelumnya disalin dari `card-draw.mp3` Nine Lives; sudah diganti dengan audio asli) |
| Kartu Action/Modifier dipasang ke meja | `play` | `public/audio/flip-7-vengeance/sfx/play.mp3` (sebelumnya disalin dari `card-play.mp3` Nine Lives; sudah diganti dengan audio asli) |
| STAY | `stay` | `public/audio/flip-7-vengeance/sfx/stay.mp3` |
| BUST | `bust` | `public/audio/flip-7-vengeance/sfx/bust.mp3` |
| Flip 7 / menang ronde | `flip7` | `public/audio/flip-7-vengeance/sfx/flip7.mp3` |
| Unlucky 7 (bersihkan baris) | `unlucky7` | `public/audio/flip-7-vengeance/sfx/unlucky7.mp3` |
| Steal / Swap selesai | `steal-swap` | `public/audio/flip-7-vengeance/sfx/steal-swap.mp3` |
| Giliran pemain / pilih target | `turn` | `public/audio/flip-7-vengeance/sfx/turn.mp3` |
| Brutal Strike (`-15` ke lawan) | `brutal-strike` | `public/audio/flip-7-vengeance/sfx/brutal-strike.mp3` |

Semua sembilan file di atas sudah digenerate dengan ElevenLabs Sound Effects lewat `sfx-pack.json` khusus Flip 7 (`src/games/flip-7-vengeance/sfx/sfx-pack.json`) dan skrip generator sendiri (`scripts/generate-flip-7-vengeance-sfx.mjs` → `npm run sfx:generate:flip7`, meniru pola `scripts/generate-nine-lives-sfx.mjs`, tidak dipanggil lintas game — setiap game tetap *self-contained* dengan skrip dan `package.json` key sendiri). `ui/sfx.ts` memutarnya; `ui/table-sounds.ts` membunyikan kartu saat bergerak (`moveCues`) dan perubahan meja (`soundsFor`). Tidak ada VO/narator diperlukan untuk Flip 7.
