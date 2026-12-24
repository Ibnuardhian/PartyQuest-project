# Rencana: redesign halaman setup Undercover, Werewolf, Nine Lives

Status: **rencana saja, belum dieksekusi**. Dibuat 24 Desember 2026 di branch `UI/UX`. Sumber brief: `partyquest_3_games_landing_page_prompts.txt` (lampiran pengguna).

## 0. Sebelum mulai

- `UI/UX` sudah di-rebase ke `main` (`3e67cd5`) pada 24 Desember 2026, jadi Flip 7 dan workflow agent (graphify, pstack) sudah ada di branch ini.
- `graphify update .`, restart container `web`, hapus `.next`.

## 1. Tujuan bersama

- Urutan halaman mengikuti landing page Flip 7 (permintaan pengguna, 24 Desember 2026). Ini menggantikan saran brief "jangan jadi halaman marketing panjang".
- Form room ada di bagian kedua, dan tombol nav "MAIN ONLINE" melompat ke sana dengan satu ketukan. Di HP, form tidak di layar pertama karena hero mendahuluinya, sama seperti Flip 7.
- Yang disamakan hanya urutan dan pola interaksi. Palet, motif, dan tipografi tiap game tetap miliknya.
- Hanya halaman setup. Tidak menyentuh engine, API, adapter, lobi, layar permainan, atau TV.
- CSS dibatasi ke kelas setup tiap game. Tanpa dependensi baru.
- Kerangka bersama (nav dengan menu HP, footer, kartu yang bisa dibalik) diekstrak dari Flip 7 ke `src/components/landing/`, tanpa mengubah tampilan Flip 7. Empat halaman memakainya.

## 1b. Urutan bagian

| # | Flip 7 (acuan) | Nine Lives | Werewolf | Undercover |
|---|---|---|---|---|
| 1 | Nav: merek, tautan bagian, Katalog, MAIN ONLINE | sama | sama | sama, tombol "MAIN" |
| 2 | Hero: judul, teks, dua tombol, stiker, visual | judul "Hitung sampai 9", angka 9 besar | "Desa ini menyimpan rahasia", bulan dan siluet desa | "Seberapa jago kamu menyamar?", kartu kata tertutup |
| 3 | Buat/gabung room + TV | form, fakta, TV | form, fakta, TV, pintu ONUW | tab Pass-and-Play dan Online Room |
| 4 | Inti permainan, 3 langkah | Mainkan, Jaga total, Curi poin | Malam, Diskusi, Voting | Lihat kata, Beri petunjuk, Voting |
| 5 | Panel gelap aksi | REVERSE, SKIP, SET KE 0/9, CURI 9 + meter "Ilustrasi" | narator suara dan layar malam yang sama gelap | momen voting dan tebakan Mr. White |
| 6 | Galeri kartu dibalik | contoh kartu | ringkasan 3 kubu + dialog 25 role yang ada | kartu peran: Civilian, Undercover, Mr. White (tanpa kata) |
| 7 | Cara main bernomor | `QUICK_RULES` | `QUICK_RULES` | `QUICK_RULES` + aturan lengkap |
| 8 | Ajakan penutup | ke form dan aturan | ke form dan aturan | ke form dan aturan |
| 9 | Footer | sama | sama | sama |

Ketiga game tidak punya placeholder "GET THE GAME", karena tidak ada produk toko yang disebut brief.

## 2. Audit warna (dari kode, tanpa hex baru)

| Peran | Undercover | Werewolf | Nine Lives |
|---|---|---|---|
| Primary | `#8b0000` (`--green` tema, tombol utama) | `#38bdf8` (`--game-accent`) | `#7C3AED` (`theme.ts` accent) |
| Secondary | `#1b263b` (tab mode, tombol aturan) | `#0ea5e9` (`--ww-accent-solid`) | `#2563EB` (`rainbow[1]`) |
| Tertiary | `#e11d48` (`--game-accent`, aksen katalog) | `#1e293b` (garis, tombol sekunder) | `#F59E0B` (`rainbow[3]`) |
| Latar | `#0a0a0a` | `#020617` (malam `#000`) | `#F8FAFC` |
| Permukaan | `#d8d0c4` / `#e5e0d8` | `#0B1224` | `#FFFFFF` |
| Teks | `#e5e0d8`, di kartu `#282522` | `#94a3b8` | `#0F172A` |
| Teks redup | `#aca69d` | `#64748b` | `#475569` |
| Garis | `#34312e`, kartu `#514a40` | `#1e293b` | `#E2E8F0` |
| Fokus | `#8b0000` | `#0ea5e9` | `--game-accent` (dari `game-ui.css`) |

Sumber: `ui/undercover.css`, `ui/werewolf.css`, `nine-lives/theme.ts`, `ui/nine-lives.css`. Pemetaan secondary dan tertiary Nine Lives adalah penilaian, karena tema tidak punya token bernama itu. Verifikasi ulang nilai fokus Nine Lives saat eksekusi.

## 3. Benturan brief dengan produk (ikuti produk)

- Brief Undercover menyebut petunjuk "bergiliran". Aturan sekarang: lisan, dan di Online Room satu jendela waktu tanpa giliran. Teks harus mengikuti aturan.
- Undercover punya Pass-and-Play selain Online Room. Keduanya dipertahankan.
- Nine Lives memakai nama aksi Indonesia (SET KE 0/9, CURI 9), bukan "SET TO", "STEAL 9".
- Judul yang sudah mapan dipertahankan: "Seberapa jago kamu menyamar?", "Desa ini menyimpan rahasia.", "Hitung sampai 9, jangan sampai meledak!".
- Jangan menyalin gaya atau palet Flip 7.

## 4. Per game

Urutan pengerjaan: kerangka bersama, lalu Nine Lives, Werewolf, Undercover. Satu langkah satu commit. Isi bagian tiap game ada di tabel 1b.

### 4.1 Nine Lives: meja kartu taktis
- File: `ui/nine-lives-setup.tsx`, `ui/nine-lives.css` (bagian setup).
- Angka 9 besar sebagai jangkar, dengan meter batas statis berlabel "Ilustrasi" memakai warna `TOTAL_ZONES`.
- Urutan aturan visual dari `QUICK_RULES`, fakta (2–8, 15–20 menit, 91 kartu), catatan timer dan warna pemain, TV opsional.
- Cek: buat dan gabung room, dialog aturan, tombol TV.

### 4.2 Werewolf: desa di bawah bulan
- File: `ui/werewolf-setup.tsx`, `ui/werewolf.css` (hanya `.ww-setup*`), mungkin `ui/role-flip-grid.tsx`.
- Bulan, siluet atap dan pepohonan dari SVG/CSS, warna turunan dari token di atas.
- Ringkasan tiga kubu (Warga, Jahat, Netral) dengan jumlah dari `roles.ts`, lalu tombol ke dialog 25 role yang sudah ada.
- Alur siang/malam dan narator secara ringkas. Mode ONUW dan TV tetap ada.
- **Privasi:** layar malam tidak disentuh sama sekali. Buktikan dengan diff bahwa tidak ada selektor di luar setup yang berubah.
- Cek: buat dan gabung room, dialog role, ONUW, TV.

### 4.3 Undercover: identitas rahasia
- File: `ui/undercover-setup.tsx`, `ui/undercover.css` (bagian setup).
- Tetap noir sesuai `UI_STYLE_GUIDE.md`, dibuat lebih ramah: kartu kata tertutup, gelembung petunjuk, momen voting. Tanpa kata atau peran asli.
- Perbaiki garis hijau `#84ad94` (`.round-line` dari `globals.css`) yang bocor ke tema noir, lewat override di tema.
- Cek: Pass-and-Play sampai layar buka kata, tab Online Room, `?mode=online`, pilih kategori, toggle Mr. White, dialog aturan.

## 5. Cara eksekusi (orkestrator)

Per game, berurutan (bukan paralel, supaya tidak bentrok):
1. `graphify update .`
2. Subagent `implementer` dengan brief dari bagian 4.
3. Sesi utama memeriksa di browser: 360px dan 1280px, fokus keyboard, `prefers-reduced-motion`, tanpa overflow.
4. `test-runner`: Vitest, typecheck, lint, build produksi.
5. Subagent `reviewer`.
6. Commit setelah disetujui pengguna, tanpa co-author. Push hanya jika diminta.

Terakhir: perbarui `UI_STYLE_GUIDE.md`, `AGENTS.md`, `STATUS.md`.

## 6. Selesai jika

- Semua alur yang dicek di bagian 4 jalan.
- Urutan bagian sesuai tabel 1b, dan "MAIN ONLINE" membawa ke form dengan satu ketukan.
- Tidak ada overflow di 360px, fokus keyboard terlihat, `prefers-reduced-motion` dihormati.
- Tidak ada hex baru di luar turunan opasitas/shade token.
- Tes, typecheck, lint, dan build lulus.
- Laporan akhir memuat warna dan sumbernya, arah visual, file berubah, alur yang diuji, dan hal yang belum bisa diverifikasi.

## 7. Logo Flip 7 (dipilih: A "Sudut Terlipat")

Konsep ada di `docs/logo-flip7/` (`concepts.png`, SVG per konsep, `build.py`): A "Sudut Terlipat" (**dipilih pengguna, 24 Desember 2026**), B "Tujuh Kembar", C "Tebasan". Belum dipasang ke aplikasi. Lipatan sudutnya hampir hilang di 16px, jadi perlu potongan ukuran kecil.

Paket yang dikerjakan saat eksekusi: warna dari palet Flip 7, lockup, potongan ukuran kecil, set ikon di `public/icons/flip-7-vengeance/` (menggantikan ikon yang sekarang memakai `<text>`), lalu nav dan hero landing page serta kartu katalog. Ini logo buatan sendiri, bukan logo resmi Flip 7, dan belum dicek merek dagangnya.

## 8. Revisi UI (24 Desember 2026, belum dieksekusi)

Permintaan pengguna. Dikerjakan **sebelum** redesign halaman setup tiga game di atas.

### 8.1 Semua game: halaman gabung room bertema

Diperiksa di 376px: Werewolf dan Undercover sudah punya kartu bertema. **Nine Lives dan Flip 7 tidak punya gaya `.lj-*` sama sekali** (kartu, input, dan tombol polos). Kode `room-lobby.tsx` sudah memasang `themeClass`, jadi yang kurang hanya CSS per tema. Tambahkan `.lj-*` di tema Nine Lives dan Flip 7, lalu cek lobi anggota untuk keempat game.

### 8.2 Flip 7

| # | Permintaan | Keadaan sekarang | Rencana |
|---|---|---|---|
| F1 | Gaya komik landing page masuk ke lobi dan dalam game | `.f7v-theme` masih merah dengan Georgia | Pindahkan token landing (krem, navy, kuning, Barlow, garis tebal, bayangan offset) ke `.f7v-theme`; pakai di gabung, lobi, HP, TV |
| F2 | "Tarik Kartu" jadi "HIT", berdampingan dengan STAY | Dua tombol bertumpuk | Dua kolom HIT kiri, STAY kanan; teks banner dan aturan ikut "HIT" |
| F3 | 4 baris padahal 3 pemain | Strip "Kartu Kamu" + daftar pemain yang memuat diri sendiri | Hapus strip; satu baris per pemain, baris sendiri disorot dengan badge "KAMU". Peringatan Zero/Lucky 13 pindah ke baris itu |
| F4 | Skor realtime sebelum BUST | Hanya "Total"; skor ronde hanya untuk diri sendiri | Tiap baris: angka besar = total + skor ronde berjalan (`liveRoundScore`), kecil: "+n ronde ini". Saat BUST angka turun kembali ke total sebelumnya dengan hitung mundur. HP dan TV |
| F5 | Pilih target tanpa tombol terpisah | Daftar tombol di atas daftar pemain | Ketuk langsung baris pemain (yang tidak sah diredupkan). Memilih kartu: ketuk kartunya di baris, lalu popup konfirmasi berisi kartu besar, peringatan RISIKO BUST, Batal/Ya. Berlaku untuk Steal, Swap, Discard, Modifier, Just One More, Flip Four, bonus -15 |
| F6 | Animasi ambil kartu dengan arah | Tidak ada | Tumpukan deck terlihat di HP dan TV; kartu terbang dari deck ke baris penerima, dan antar baris untuk Steal/Swap/Discard. `flyCard` milik Nine Lives dipindah ke komponen bersama. Engine menambah catatan publik per kartu yang dibagikan, karena `lastAction` tidak mencatat tarikan yang langsung jadi Action/Modifier atau isi Flip Four (sekalian menutup suara `draw` yang hilang) |
| F7 | HIT tidak perlu scroll | Tombol di bawah daftar | Bar aksi menempel di bawah layar (hormati safe area); daftar pemain yang menggulung. Cek 360×640 dengan 8 pemain |
| F8 | Suara nyala/mati tidak jelas, tombol kurang rapi | Tiga label teks berbeda bentuk | Satu baris header: ikon speaker (tercoret saat mati) dengan teks "Suara", tombol Aturan, menu Host. Cukup dua keadaan; audio dibuka otomatis pada ketukan pertama |
| F9 | Kartu kosong: HIT otomatis | Pemain harus menekan HIT | `advance()` di server: kalau giliran pemain tanpa kartu angka, HIT setelah jeda ±1,2 detik (pakai `actorSince` yang sudah ada). STAY ditolak saat belum ada kartu. Aturan offline ikut HIT |
| F10 | Saat BUST, kartu yang ditarik harus terlihat dulu | Barisan langsung tertutup dan diberi stempel BUST; kartu kembarnya tidak pernah tampil di baris | Urutan: kartu terbang dari deck lalu terbuka di baris, kartu kembarnya disorot, tahan ±1,5 detik, semua kartu menutup, stempel BUST dan suara `bust`, baru skor turun (F4). Berlaku di HP dan TV, juga untuk BUST dari Flip Four dan Just One More (butuh catatan kartu dari F6, karena `lastAction` tidak membawa kartunya). Tetap diputar saat BUST itu mengakhiri ronde; HIT otomatis (F9) menunggu sampai selesai. Dengan `prefers-reduced-motion`: tampilkan kartu terbuka lalu ganti langsung, tanpa animasi |
| F11 | Font game senada dengan logo, tanpa serif | Judul dan kode room di gabung, lobi, HP, dan TV memakai Georgia (serif) | Judul, angka, kode room, dan tombol memakai Barlow Condensed 800 (senada dengan huruf logo), teks biasa memakai sans-serif yang sudah ada. Tidak ada serif di layar Flip 7 mana pun; override kelas platform `.lj-title`, `.lj-code`, `.lb-code`, `.lb-bar-code`, `.room-code` di `.f7v-theme`. Game lain tidak diubah |

Urutan kerja Flip 7: logo, F1, F11 dan 8.1, lalu F3, F7, F2, F8, F4, lalu F5, terakhir F6, lalu F10 dan F9 (menyentuh engine, perlu tes aturan dan privasi).

### 8.3 Perlu keputusan

1. **F3 saat TV tersambung.** Saran: HP hanya menampilkan baris sendiri plus HIT/STAY (seperti Nine Lives); tanpa TV tampil semua pemain dengan baris sendiri disorot.
2. **F9, arti "kartu 0".** Saran: tidak ada kartu angka, termasuk setelah semua kartunya dicuri atau dibuang, bukan hanya di awal ronde.

### 8.4 Cek selesai

HP 360×640 dan 376×780, desktop 1280, TV 1920×1080; 2, 3, dan 8 pemain; dengan dan tanpa TV; `prefers-reduced-motion`; fokus keyboard; Vitest, typecheck, lint, build; review independen.
