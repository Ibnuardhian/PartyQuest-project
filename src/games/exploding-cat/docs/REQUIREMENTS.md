# Kebutuhan produk (leburan PRD v1.2)

Sumber: PRD, TASKS, REVIEW_FINDINGS, RESEARCH_FIRST, dan CHANGELOG v1.2 (25 Desember 2026). Manifest dan rule kartu ada di `research/`, keputusan di [RESEARCH_REPORT.md](RESEARCH_REPORT.md), tugas di [TASKS.md](TASKS.md), identitas di [DESIGN.md](DESIGN.md). Kalau berbeda, keputusan user di berkas-berkas itu yang berlaku.

## Produk

- Web app PartyQuest (Next.js, Docker, PostgreSQL). Rilis pertama HP saja: controller dan tampilan meja di HP, tanpa TV.
- UI, aturan, dan deskripsi efek berbahasa Indonesia; nama kartu aksi berbahasa Inggris.
- Profil deck berdiri sendiri, kapasitas mengikuti profil (bukan satu angka global). Grup 7-10 pemain memakai Party Pack; jangan menggandakan rasio kartu profil lain.
- Recipes for Disaster adalah profil mandiri dengan pemilih resep, bukan overlay. "All-In" adalah preset custom yang harus lolos validasi kompatibilitas.
- Expansion berupa toggle modular; banner kapasitas berubah mengikuti pilihan.
- Manifest produksi menyimpan edisi, bahasa, versi, URL, halaman, jumlah, peran setup, timing, zona, dan tanggal verifikasi. Pack berstatus CONFLICT atau UNVERIFIED tidak dibangun.
- Art menyusul; rilis pertama memakai tipografi dan ikon vektor/CSS.

## Engine

- Server-authoritative: urutan tumpukan, tangan, dan validasi hanya di server.
- Fisher-Yates dengan `crypto.randomInt` untuk deal dan Shuffle.
- Setiap aksi punya `actionId` dan versi room; transisi atomik; double tap, retry, dan aksi bersamaan tidak menggandakan efek.
- Kombo kembar 2: tangan korban diacak di server, lalu pencuri memilih satu kartu tertutup (fase `pick`; habis waktu atau offline = posisi acak). Pencuri hanya tahu jumlah kartu dan posisi Godcat (punggungnya berbeda). Korban setiap pengambilan (kembar 2, kembar 3, Favor) diberi tahu sendiri kartu mana yang hilang dan siapa yang mengambil; log publik tidak menyebutnya.
- State minimum: lobby, dealing, turn, target, pilih kartu, jendela Nope, draw, exploding decision, imploding decision, Armageddon, dead, revived, game over. Tiap state punya timeout, aksi sah/tidak sah, retry, disconnect, dan reconnect.
- Waktu dari server: `issuedAt`, `deadlineAt`, nomor urut event; klien hanya menghitung mundur. Tanpa buffer latensi tetap.
- Picker selip: N kartu = N+1 celah. Imploding, Devilcat, dan Barking punya alur sendiri, bukan alur Defuse.
- Timeout tidak pernah membuang kartu dari tangan (kecuali K8). Semua timeout dicatat di log.
- House rule ditandai dan punya tes sendiri.

## Paket Imploding

Toggle `imploding` di lobby (default mati; setelan lama tanpa kunci ini berarti mati), bukan edisi baru. Aturan dan sumber: `research/expansions.md` §1.

- Edisi: Original (maksimum naik dari 5 ke 6) dan Party Pack (tetap 10; dukungan resminya PRELIMINARY). Good vs Evil ditolak server dan toggle-nya terkunci.
- Setup: 1 Defuse per pemain, tidak ada Defuse lain di tumpukan (K6). 19 kartu aksi dan kucing masuk seluruhnya, juga di pool Party Pack mana pun. Exploding Cat + Imploding Cat = pemain - 1; 2 pemain memakai satu dari masing-masing.
- Imploding Cat: tarikan tertutup masuk fase `reinsert` (tanpa Defuse, tanpa Nope), diselipkan terbuka di posisi rahasia, mengakhiri satu giliran; waktu habis = posisi acak. Tarikan terbuka (dari atas atau bawah) langsung gugur, giliran terutangnya hangus, dan kartunya berada di depan pemain yang gugur (konflik C2: versi Inggris).
- Publik hanya tahu `implodingFaceUp` (ada di tumpukan dalam keadaan terbuka) dan `implodingOnTop`. Shuffle dapat membawanya ke atas; saat itu terlihat lagi.
- Reverse: membalik `direction` dan mengakhiri satu giliran; di bawah Attack hanya satu giliran terutang yang selesai; dengan 2 pemain sama seperti Skip; di-Nope berarti arah tidak berubah.
- Meteran: 100% bila Imploding Cat terbuka di atas; bila terbuka di bawah, Exploding Cat dibagi (kartu - 1); bila tertutup, Exploding Cat dibagi jumlah kartu.

## Bot

Ditambah host untuk mengisi slot atau tes sendiri. Hanya memakai informasi publik (jumlah kartu, status, riwayat, kartu terlihat); tidak membaca tangan, tumpukan, atau siapa yang memegang Defuse. PRD menyarankan level (Casual, Strategic) dengan probabilitas yang bisa diuji.

Nama bot: ilmuwan A-Z ("Bot Arrhenius" sampai "Bot Zeeman"). Bot membaca log publik untuk mencurigai Exploding Cat yang baru diselipkan di atas atau dasar tumpukan (sampai ada tarikan atau Shuffle), menghindarinya, memilih tempat selip dengan sengaja (tidak di kartu yang akan ditariknya sendiri), memasang jebakan dengan Alter the Future bila bisa lolos, dan menahan Defuse.

## UI HP

- Tangan kipas yang selalu muat di layar (tanpa gulir samping), dua baris mulai 12 kartu, tiap kartu punya ikon di pojok dan nama hanya tampil bila tidak tertutup; bisa disembunyikan: terangkat penuh saat dipilih, disorot, atau difokus; deskripsi saat diketuk; tidak menutupi tombol, timer, atau info giliran.
- Kartu dimainkan dengan menyeretnya ke zona lepas di atas tangan atau ketuk dua kali (gerakan batal bila keadaan meja berubah di tengahnya); seret di dalam tangan mengubah urutan (hanya tampilan). Kartu baru masuk di posisi acak.
- Meteran bahaya di dekat tumpukan: hanya persentase (Exploding Cat di tumpukan tarik dibagi jumlah kartu, dari informasi publik) sebagai gauge setengah lingkaran di kiri tumpukan, di atas jumlah kartu. Tumpukan tarik tidak memuat angka, jadi Imploding Cat yang terbuka di atas tampil sebagai kartu biasa.
- Daftar pemain hanya memuat yang masih hidup, dengan panah arah giliran di kirinya; yang gugur tetap disebut di log dan layar akhir.
- Curi (kembar 2): pencuri mengetuk satu punggung kartu; yang lain melihatnya memilih. Korban diberi tahu kartu yang diambil dan oleh siapa (nama disembunyikan bila tangan disembunyikan).
- Utang lebih dari satu giliran tampil sebagai api dengan angka tarikan (tingkat 2-3, 4-5, 6+).
- Selip Exploding Cat: tombol Paling atas, Tengah, Paling bawah, Acak, stepper minus/plus, lalu "Selipkan".
- Modal intip/susun juga menampilkan tangan sendiri (baca saja).
- Armageddon dianimasikan untuk semua: pelaku mengatur dua kartu terbuka, yang lain melihat kartu tertutup berpindah, lalu tukar atau tidak dan keduanya dibuka.
- Pemain diberi tahu kartu yang baru diterimanya (tarik, Favor, curi, ambil dari buang); hanya dia yang melihat.
- Pemilih target seperti Flip 7, bisa diganti sebelum konfirmasi.
- Modal hanya untuk pilihan: sasaran atau kartu, selip Defuse, intip/susun (30 detik; draf tidak di-commit saat habis waktu), log permainan ringkas. Nope (3/5/7 detik) adalah satu tombol di halaman, bukan modal.
- Log publik tidak memuat tangan, hasil intip privat, atau posisi kartu.
- Lobby: posisi, urutan, lebar, alignment, dan breakpoint mengikuti lobby Nine Lives, Werewolf, dan Flip 7; hanya skin, font, border, ikon, dan micro-interaction yang berubah. Tanpa sticky footer atau tombol melayang baru.

## Visual

Gaya "Bold & Modern", terang secara default dengan mode gelap yang mengikuti tema situs; token, font, dan kontras ada di [DESIGN.md](DESIGN.md). Kartu aksi memakai satu aksen warna; microcopy boleh jenaka, instruksi aturan literal.

## QA dan penerimaan

- Target sentuh 44 px, kontras teruji, fokus keyboard, state tidak hanya lewat warna, `prefers-reduced-motion`.
- Lebar 320, 360, 390, 430 px, termasuk keyboard terbuka dan modal panjang.
- Kebocoran informasi, urutan event, aksi ganda, Nope bersamaan, reconnect, konflik versi.
- Edge case rilis berikutnya ada di `research/` (Dig Deeper, Share the Future, Stash, Barking pair, Catomic Bomb, Raising Heck, Godcat, Devilcat, Zombie revive).
- Parity lobby dibuktikan dengan perbandingan nyata, bukan klaim.
- Integrasi katalog/landing dikerjakan paling akhir.
