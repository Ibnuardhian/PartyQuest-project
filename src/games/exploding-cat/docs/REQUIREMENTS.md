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

Tangan kosong: bila pemain yang giliran tidak memegang kartu, kartu ditarik otomatis setelah 1,5 detik (`AUTO_DRAW_MS`), tanpa klik. Jeda itu memberi pemain lain kesempatan memainkan kartu NOW dan berlaku lagi di tiap giliran yang masih terutang; jeda 5 detik Zombie tetap berlaku lebih dulu. Selama hasil "See the Future" masih terbuka jedanya 8 detik (`AUTO_DRAW_PEEK_MS`). Tidak berlaku bila pemain itu dan pemain lain sama-sama punya Barking Kitten terbuka, karena Kitten itu masih bisa dimainkan.

## Paket Imploding

Toggle `imploding` di lobby (default mati; setelan lama tanpa kunci ini berarti mati), bukan edisi baru. Aturan dan sumber: `research/expansions.md` §1.

- Edisi: Original (maksimum naik dari 5 ke 6) dan Party Pack (tetap 10; dukungan resminya PRELIMINARY). Good vs Evil ditolak server dan toggle-nya tidak ditampilkan.
- Setup: 1 Defuse per pemain; sisanya masuk tumpukan seperti edisi dasarnya (Original paling banyak 2, Party Pack semua; keputusan user 27 Des, mengganti K6). 19 kartu aksi dan kucing masuk seluruhnya, juga di pool Party Pack mana pun. Exploding Cat + Imploding Cat = pemain - 1; 2 pemain memakai satu dari masing-masing.
- Imploding Cat: tarikan tertutup masuk fase `reinsert` (tanpa Defuse, tanpa Nope), diselipkan terbuka di posisi rahasia, mengakhiri satu giliran; waktu habis = posisi acak. Tarikan terbuka (dari atas atau bawah) langsung gugur, giliran terutangnya hangus, dan kartunya berada di depan pemain yang gugur (konflik C2: versi Inggris).
- Publik hanya tahu `implodingFaceUp` (ada di tumpukan dalam keadaan terbuka) dan `implodingOnTop`. Shuffle dapat membawanya ke atas; saat itu terlihat lagi.
- Reverse: membalik `direction` dan mengakhiri satu giliran; di bawah Attack hanya satu giliran terutang yang selesai; dengan 2 pemain sama seperti Skip; di-Nope berarti arah tidak berubah.
- Meteran: 100% bila Imploding Cat terbuka di atas; bila terbuka di bawah, Exploding Cat dibagi (kartu - 1); bila tertutup, Exploding Cat dibagi jumlah kartu.

## Paket Streaking

Toggle `streaking` di lobby (default mati), untuk Original dan Party Pack, boleh bersama Imploding; Good vs Evil ditolak server. Aturan: `research/expansions.md` §2 (revisi Oktober 2023).

- Isi 15 kartu; "Streaking Kitten" tampil sebagai **Streaking Cat**, nama lain sesuai cetakan.
- Setup: 1 Defuse per pemain dan 2 Defuse sisa masuk tumpukan (bila stoknya kurang, seadanya). Exploding + Imploding = jumlah pemain.

Bacaan aturan yang dipilih untuk versi digital:

1. Cat yang ditarik pemegang Streaking Cat disimpan otomatis (pilihan "simpan atau jinakkan" akan membocorkan rahasia). Log dan meja hanya melihat tarikan biasa.
2. Cat yang meledak dari tangan tidak mengakhiri giliran siapa pun; giliran yang sedang berjalan berlanjut. Kalau korbannya pemain yang sedang giliran dan gugur, giliran pindah.
3. Penerima Cat dari tangan lain selalu meledak (hanya ada satu Streaking Cat, jadi ia tidak mungkin memegangnya juga).
4. Hanya Cat yang menggugurkan yang keluar dari permainan. Cat lain milik pemain itu dikocok kembali ke tumpukan, supaya tumpukan tidak pernah habis selagi masih ada pemain. Kombo 5 boleh mengambil Streaking Cat.
5. Meteran dihitung sama di semua layar dari fakta publik: Cat yang disembunyikan di tangan dianggap masih di tumpukan, juga di HP pemegangnya.
6. Catomic Bomb mengakhiri satu giliran (seperti Skip). Jumlah Cat yang dipindah diumumkan.
7. Garbage Collection: semua memilih bersamaan dalam satu timer giliran; habis waktu atau semua yang belum memilih offline = acak.
8. Terkutuk: hanya kartu tertutup lewat posisi acak (`x0`...), tanpa kombo. Kartu yang tidak bisa dimainkan hangus. Di jendela Nope boleh menebak (salah = hangus). Saat menarik Cat, buka satu per satu; waktu habis = sistem membuka acak sampai Defuse. Sasaran yang tidak dipilih sampai habis waktu = kartunya hangus. Selama terkutuk tidak ada notifikasi kartu yang diterima (hilangnya notifikasi akan membocorkan kartu mana yang pergi), jadi "lihat dulu sebelum dicampur" dari lembar aturan tidak dipakai; tangan benar-benar dikocok. Kartu yang diberikan atau dicuri darinya tidak diberitahukan (kecuali diminta lewat kembar 3, atau setoran Garbage).
9. Mark hanya memilih kartu yang belum bertanda; pemilik yang terkutuk melihat posisinya saja. Tanda hilang saat kartu keluar dari tangan.

## Bot

Ditambah host untuk mengisi slot atau tes sendiri. Hanya memakai informasi publik (jumlah kartu, status, riwayat, kartu terlihat); tidak membaca tangan, tumpukan, atau siapa yang memegang Defuse. PRD menyarankan level (Casual, Strategic) dengan probabilitas yang bisa diuji.

Nama bot: ilmuwan A-Z ("Bot Arrhenius" sampai "Bot Zeeman"). Bot membaca log publik untuk mencurigai Exploding Cat yang baru diselipkan di atas atau dasar tumpukan (sampai ada tarikan atau Shuffle), menghindarinya, memilih tempat selip dengan sengaja (tidak di kartu yang akan ditariknya sendiri), memasang jebakan dengan Alter the Future bila bisa lolos, dan menahan Defuse. Bot mengincar pemegang Godcat dengan kombo 2 (3 dari 4 kali), hanya dari kejadian publik: Armageddon menyebut pemegangnya, lalu curian berikutnya diikuti. Zombie Kittens: 1 dari 4 bot per ronde (acak, bisa saja tidak ada) berani pura-pura mati, yaitu menyerah walau bisa menjinakkan supaya dihidupkan lagi; sekali saja, dan hanya selama minimal 2 pemain lain masih hidup.

## UI HP

- Waktu giliran bisa "Tanpa batas (pemula)": giliran dan semua keputusan tidak habis waktu dan hitung mundurnya disembunyikan. Jendela Nope tetap berwaktu, dan pemain offline tetap digantikan setelah 45 detik. Akibatnya pemain yang diam tetapi halamannya terbuka ditunggu terus, dan dengan hanya dua pemain manusia pengajuan kembali ke lobi butuh persetujuannya.
- Tangan kipas yang selalu muat di layar (tanpa gulir samping), dua baris mulai 12 kartu, tiap kartu punya ikon di pojok dan nama hanya tampil bila tidak tertutup; bisa disembunyikan: terangkat penuh saat dipilih, disorot, atau difokus; deskripsi saat diketuk; tidak menutupi tombol, timer, atau info giliran.
- Kartu dimainkan dengan menyeretnya ke zona lepas di atas tangan atau ketuk dua kali (gerakan batal bila keadaan meja berubah di tengahnya); kartu di tangan tidak bisa digeser atau diurutkan sendiri: tangan selalu tersusun otomatis, termasuk kartu yang baru masuk.
- Meteran bahaya di dekat tumpukan: persentase dengan tiga tingkat, "Santai" (hijau), "Deg-degan" (mulai 25%), "Gawat" (mulai 50%) (Exploding Cat di tumpukan tarik dibagi jumlah kartu, dari informasi publik) sebagai gauge setengah lingkaran di kiri tumpukan, di atas jumlah kartu. Tumpukan tarik tidak memuat angka, jadi Imploding Cat yang terbuka di atas tampil sebagai kartu biasa.
- Daftar pemain hanya memuat yang masih hidup, dengan panah arah giliran di kirinya; yang gugur tetap disebut di log dan layar akhir.
- Kartu teratas tumpukan buang (yang barusan dimainkan) bisa diketuk semua pemain: muncul tooltip kecil berisi penjelasan singkat; ketuk lagi atau ketuk tempat lain untuk menutup.
- Punggung kartu dan tumpukan tarik memakai logo Exploding Cat; punggung Godcat berbingkai emas. Barisan kartu tertutup rata tengah.
- Curi (kembar 2): pencuri mengetuk satu punggung kartu; yang lain melihatnya memilih. Korban diberi tahu kartu yang diambil dan oleh siapa (nama disembunyikan bila tangan disembunyikan).
- Giliran yang terutang karena serangan tampil sebagai api berangka (tingkat 1-3, 4-5, 6+).
- Selip Exploding Cat: slider tegak dengan gambar tumpukan (seluruh gambar bisa diseret; halaman dikunci selama sheet terbuka), lalu "Selipkan".
- Modal intip/susun juga menampilkan tangan sendiri (baca saja).
- Suara ledakan diputar sekali di setiap HP saat seorang pemain gugur (ikut tombol bisu; tidak diulang setelah muat ulang).
- "Kembali ke lobi" hanya untuk host, di dalam menu navbar.
- Selama giliran yang terutang berasal dari serangan (termasuk yang terakhir), pemberitahuan dengan api dan angka menyebut siapa diserang, kartunya, sisa giliran, dan penyerangnya. Menggantikan api kecil di sudut meja.
- Skip atau Reverse yang masih menyisakan giliran dicatat di log (`owes`) dan baris status.
- Modal intip/susun: kartu bernomor dalam tiga kolom (lima kartu jadi dua baris), sisa waktu di pojok kanan atas. Saat menyusun, kartu bisa diseret, dan tombol di tiap celah menukar dua kartu bersebelahan.
- Navbar: satu baris teks di bawah judul berisi edisi dan ekspansi, misalnya "Party Pack: Imploding + Streaking".
- Armageddon dianimasikan untuk semua: pelaku mengatur dua kartu terbuka, yang lain melihat kartu tertutup berpindah, lalu tukar atau tidak dan keduanya dibuka.
- Pemain diberi tahu kartu yang baru diterimanya (tarik, Favor, curi, ambil dari buang); hanya dia yang melihat, dan namanya disebut juga saat tangan disembunyikan.
- "Reveal the Future" tampil sekali sebagai notifikasi bernomor (atas dulu) di semua HP, 4 detik ditambah 1 detik per kartu tambahan, bisa ditutup. Sisa kartu yang belum ditarik tetap jadi pengetahuan publik (dipakai bot).
- Kombo 3 kembar dan 5 berbeda hanya memakai kartu kucing (Feral Cat dan Godcat sebagai pengganti); kembar 2 boleh kartu apa saja.
- Kembali ke lobi: host mengajukan (konfirmasi dua langkah), pemain manusia menjawab (yang gugur ikut, bot tidak). Lolos bila lebih dari separuh setuju: ronde berakhir tanpa pemenang dan poin. Batal oleh 1 penolakan (sampai 4 pemain manusia) atau 2 penolakan (5 atau lebih), atau lewat 30 detik; host menunggu 20 detik. Host satu-satunya manusia: langsung berakhir setelah konfirmasi.
- Pemilih target seperti Flip 7, bisa diganti sebelum konfirmasi.
- Modal hanya untuk pilihan: sasaran atau kartu, selip Defuse, intip/susun (30 detik; draf tidak di-commit saat habis waktu), log permainan ringkas. Nope (2/3/5/7/10 detik, bawaan 5) ada di halaman, bukan modal: tombol "Nope!" (bila punya) dan "Tidak". Hanya pemegang Nope (atau pemain terkutuk yang masih punya kartu), selain pemilik aksi atau Nope terakhir, yang mendapat tombol. Bila semua pemegang sudah menjawab "Tidak", aksi langsung berjalan; bila tidak ada pemegang, jendela berjalan sampai habis. Nope baru membuat pemegang ditanya lagi. Jawaban disimpan rahasia karena menunjukkan siapa pemegang Nope (diterima: jendela yang selesai cepat menandakan ada pemegang yang menolak, dan lalu lintas jaringan memperlihatkan bahwa ada yang menjawab, tanpa nama). Jawaban yang terlambat sampai di server masih diterima 1,5 detik setelah jendela habis.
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

## Pemberitahuan kartu yang mengarah ke pemain

Kartu yang mengarah ke seorang pemain (Attack, Targeted Attack, Favor, pair, triple, Mark, Curse) memunculkan pop-up "Kamu terkena [kartu]" di layar pemain itu selama jendela Nope, dengan tombol Nope bila bisa. Sesudah Attack, Mark, atau Curse berlaku, muncul notifikasi 6 detik yang tidak menutupi tombol. Pemain lain hanya melihat baris status.

- Good vs Evil: di bawah meja tampil Godcat dan Devilcat berdampingan, kartu utuh yang direbahkan dengan kepala saling berhadapan, dengan namanya. Yang tidak ada di alas jadi kotak abu-abu tanpa nama (pemegangnya tidak disebut). Di desktop (mulai 1024px) keduanya tegak di kanan meja.
- Exploding Cat punya 13 gambar (dipilih dari id kartu). Pemain yang menariknya, atau gugur karenanya, melihat gambar kartunya.

## Paket Barking

Toggle lobi `barking` (default mati), untuk Original atau Party Pack, boleh digabung Imploding dan Streaking. Isi 20 kartu (`BARKING_PACK`). Sumber: `research/expansions.md` §3.

- Setup: 6 kartu Stash disisihkan sebelum Tower of Power dikocok masuk. Semua Defuse sisa masuk tumpukan (dengan Streaking tetap dua). Jumlah Cat tidak berubah.
- Barking Kitten tidak bisa di-Nope dan tidak mengakhiri giliran. Pasangan di tangan atau di depan pemain lain: pemain itu harus Defuse atau gugur, dua kartu dibuang. Pasangan masih di tumpukan atau Stash: kartu menunggu terbuka. Punya keduanya: pilih sasaran.
- Personal Attack: tiga giliran termasuk yang berjalan; di bawah Attack ditambahkan.
- Bury: kartu teratas dilihat lalu diselipkan; Exploding Cat tidak meledak, Imploding Cat mempertahankan sisi terbuka/tertutup.
- I'll Take That: berlaku untuk tarikan apa pun berikutnya. Exploding Cat harus dijinakkan pemasang (kecuali Streaking Cat menyimpannya).
  - Hanya sebagian bot memperhitungkan kartu ini (1 dari 2, diundi per bot per ronde). Bot yang tahu: menarik Exploding Cat saat ia sendiri yang dijebak; tidak memasang jebakan setelah menyelipkan Cat atau mengubur kartu sampai dek dikocok (atau, bila hanya ada satu Cat, sampai Cat itu keluar), atau pada pemain yang tarikannya bisa kena Cat yang ia tahu atau curigai; bila pemain berikutnya yang dijebak, menaruh Cat lebih dalam (dua kartu bila hanya tinggal berdua) supaya tidak kembali; tidak memakai Catomic Bomb ke jebakannya sendiri; dan bila pemain yang sedang giliran dijebaknya, tidak meng-Nope kartu yang menjauhkan Cat (kartu yang merugikannya sendiri tetap bisa di-Nope). Bot lain bermain seolah tidak ada jebakan.
- Bot dan Alter the Future: bila memegang Skip (atau Super Skip tanpa Reverse, Attack, atau Targeted Attack), tidak punya Streaking Cat kosong, dan berutang 1 giliran, 1 dari 3 kali ia membiarkan Cat paling atas lalu Skip, supaya pemain berikutnya yang menariknya (bot yang tahu tidak melakukannya pada pemain yang ia jebak).
- Potluck: semua memilih sekaligus (satu jendela waktu), lalu ditumpuk mengikuti arah giliran dari pemainnya; giliran berlanjut.
- Tower of Power: Stash melindungi dari Favor, kembar 2, dan kembar 3 (ambil acak dari Stash); Mark tidak terhalang. Mahkota hanya sekali dipakai.
- Keputusan untuk kasus yang tidak diatur aturan resmi (26 Des 2026):
  - Pemilik Barking Kitten terbuka gugur: kartunya dibuang, pasangannya kemudian tidak berefek.
  - I'll Take That dan Imploding Cat: tidak diserahkan; penarik yang menanganinya dan I'll Take That dibuang.
  - Pemakai mahkota gugur: Stash keluar dari ronde.
  - Pemasang I'll Take That gugur: kartunya dibuang.
  - Tower of Power yang di-Nope hangus; Stash tetap tersimpan tanpa pemakai.

## Paket Zombie

Toggle `zombie` (default dan absen = mati), Original atau Party Pack, 2-5 pemain, boleh bersama paket lain. Lobi menawarkannya bersama toggle paket lain (maksimal 5 pemain). Sumber: `research/zombie-expansions.md` §2-3 (jumlah kartu dan setup) dan lembar resmi mandiri (aturan kartu).

- Setup: semua Defuse keluar, 1 Zombie Kitten per pemain, tidak ada cadangan (juga dengan Streaking atau Barking). 2 pemain: Attack of the Dead, Grave Robber, Feed the Dead, dan Super Skip milik paket ini keluar. Exploding Cat mengikuti hitungan yang sudah ada (Streaking tetap menambah satu). Varian pangkas dek tidak dipakai.
- Gugur: tangan disimpan, Cat terbuka di depan. Hidup lagi: perevive menyelipkan Cat-nya sendiri lalu kartu milik yang dihidupkan, satu per satu.
- Engine: `public.zombie`, fase `revive` (`revivePlayer`) dan `dig` (`digDeeper`), `danger.also` (antrean selip), `player.kittens`, `secret.buried`, `secret.sight` (hasil Clairvoyance per pemain).

Tafsiran (tidak diatur jelas di sumber):

- Kartu NOW (termasuk Alter the Future Now) hanya di antara aksi (fase `turn`), di luar giliran harus langsung menyebut sasaran.
- Clairvoyance berlaku dari penyelipan sampai tumpukan berubah (tarikan atau kocokan berikutnya).
- Clone tidak meniru Barking Kitten atau kartu yang tidak bisa dimainkan sendiri; meniru Nope hanya pada giliran sendiri. Clone + satu kartu kucing = pasangan.
- Zombie Kitten melawan Barking Kitten juga wajib menghidupkan; Barking dan Cat di tangan tetap tidak mengakhiri giliran.
- Hidup lagi sambil memegang Exploding Cat tanpa Streaking Cat (hilang selagi gugur): langsung gugur lagi, tanpa Zombie Kitten; Cat itu yang terbuka di depannya (aturan resmi).
- Bila Grave Robber membuat tumpukan bisa habis Cat-nya, Cat tak terlindung di tangan pemain gugur dikocok kembali.
- Gugur karena Barking: dua Barking Kitten di depannya. Barking Kitten terbuka milik pemain gugur menunggu; bila setelah hidup keduanya terbuka di dua pemain hidup, masing-masing boleh memainkan miliknya pada yang lain di gilirannya sendiri (aturan resmi; tidak bisa di-Nope).
- I'll Take That yang dipasang pemain gugur dibuang. Share the Future dibagikan ke kursi berikutnya walau gugur.
- Feed the Dead: pemilik Streaking Cat tidak boleh memberikan Exploding Cat; yang tidak punya kartu selain Cat tidak diminta. Pemain terkutuk yang menebak Cat-nya: kartu lain yang diambil acak, dan ia tidak diberi tahu kartu mana.
- Pemain gugur yang terkutuk: Feed the Dead yang dibuka buta memilih pemain gugur secara acak; tebakan salahnya tidak mengulang waktu giliran atau jendela Nope.
- Setelah Cat diselipkan, giliran berikutnya ditahan 5 detik (ada atau tidak pemegang Clairvoyance): tidak bisa menarik atau main kartu giliran; kartu NOW dan Nope tetap bisa. Daftar Cat untuk Clairvoyance mulai baru di tiap Defuse.
- Layar: pemain gugur tetap di daftar pemain (abu-abu, Cat di depannya, jumlah kartu) dan tidak bisa jadi sasaran selain Feed the Dead. Lembar berwaktu: pilih yang dihidupkan, Dig Deeper, setoran Feed the Dead / Grave Robber, selipkan berulang. Hasil Clairvoyance muncul sekali per penggunaan, tidak setelah muat ulang. Selama jeda 5 detik tarik dan kartu giliran mati di layar; kartu NOW dan Nope tetap aktif.
- Waktu habis: Zombie Kitten dipakai otomatis, pemain yang dihidupkan acak, Dig Deeper menyimpan kartu teratas.

## Recipes for Disaster

Edisi `recipes` ("Recipes for Disaster") dengan pemilih resep `recipe` di lobi (absen = Classic Mode; edisi lain tidak menyimpan kuncinya). Resep menentukan seluruh isinya: toggle paket (Imploding, Streaking, Barking, Zombie) ditolak server dan tidak ditampilkan. Tabel data: `recipes.ts`. Sumber semua angka: `research/recipes.md`.

- Sebelas resep: Classic Mode, Mind Games, Cat Fight, Black Hole, Eye for an Eye, Lightning Kittens, Meowsochist, Nope Sauce, Power Play, Sharing is Caring, Sticky Fingers. Yang CONFLICT (Card Hoarders, Attack of the Attacks, Danger Mode, The Purrrge) tidak dibuat, begitu juga "All-In". Selain resep, host bisa membuat dek sendiri (lihat "Buat sendiri").
- Jumlah pemain mengikuti resep (paling banyak 5). Black Hole, Power Play, dan Sharing is Caring 3-5 (kolom 2 pemain hanya ada di halaman lama).
- Setup: Cat dikeluarkan, tiap pemain dapat 1 Defuse, sisa Defuse dikocok ke dek **sebelum** kartu dibagikan (beda dengan edisi lain), lalu Cat dimasukkan. 5 pemain mendapat 5 kartu di Classic Mode, Black Hole, Nope Sauce, dan Sticky Fingers.
- Black Hole: tanpa Defuse, 2-4 Imploding Cat. Masing-masing diselipkan terbuka pada tarikan pertama dan menggugurkan bila ditarik terbuka. Publik tetap hanya tahu ada yang terbuka (`implodingFaceUp`) dan apakah yang teratas terbuka (`implodingOnTop`); meteran 0% atau 100%.
- Tanda paket di `public` (`imploding`, `streaking`, `barking`) diturunkan dari isi resep. Sharing is Caring punya Barking Kitten tanpa Tower of Power, jadi tidak ada Stash.

Tafsiran:

- "Zombie Cat" adalah kartu kucing sendiri (`cat-zombie`, beda dari Zombie Kitten), hanya ada di edisi ini. "Rainbow-Ralphing", "Beard", dan "Feral" memakai kartu yang sama namanya.
- Aturan versi digital yang sudah ada tetap berlaku: kombo 3 dan 5 hanya kartu kucing (lembar resep menyebut kartu apa pun), Cat yang ditarik pemegang Streaking Cat disimpan otomatis.
- Bot meminta lewat kembar 3 kartu pertama yang ada di dek resep: Zombie Kitten, Defuse, Nope, lalu Skip; kalau tidak ada satu pun, nama kartu kombo itu sendiri.

Resep tanpa kartu Nope (Mind Games, Eye for an Eye, Meowsochist, Sharing is Caring, Sticky Fingers): tidak ada jendela Nope. Aksi tetap ditahan 2 detik tetap (tanpa tambahan waktu 1,5 detik) supaya sasarannya sempat melihat "Kamu terkena", lalu berjalan. Selama itu tidak ada tombol Nope, dan pengaturan serta aturan Nope tidak ditampilkan.

### Buat sendiri

`recipe: "custom"` dengan `custom: { hand, defuse, spareDefuses, implodingCats, cards }` (2-5 pemain). Pilihan ini terisi dari resep yang sedang dipilih. Dek diubah menjadi `Recipe` biasa (`customRecipe` di `recipes.ts`), jadi setup, tanda paket, kartu yang bisa diminta, aturan, navbar ("Recipes for Disaster: Buat sendiri"), dan bot mengikutinya.

- Kartu dan jumlahnya sebatas isi kotak (`RECIPE_BOX`, 121 kartu); `cards` tidak memuat Exploding Cat, Imploding Cat, atau Defuse. 0 berarti tidak dipakai. Barking Kitten 0 atau 2. Server menolak kartu tak dikenal, tipe salah, melebihi kotak, dan kunci tambahan.
- Cat otomatis: pemain dikurangi 1. `implodingCats` (0-4, paling banyak pemain - 1) di antaranya Imploding Cat.
- **Dengan Streaking Cat, Cat = jumlah pemain** (seperti resep Streaking di kotak). Tanpa itu, pemegang Streaking Cat bisa menyimpan satu-satunya Cat dan permainan dua orang tidak pernah selesai.
- `defuse`: satu Defuse jatah per pemain. `spareDefuses` (0-8) dikocok ke dek sebelum pembagian. Jatah + cadangan paling banyak 8.
- Tangan awal `hand` 1-7. Dek harus cukup: pemain x `hand` paling banyak jumlah kartu selain Cat dan Defuse jatah. Pas diperbolehkan (tumpukan tarik hanya berisi Cat).
- Penolakan karena jumlah pemain muncul saat ronde dimulai dan langsung di editor lobi (di bawah 2 pemain dihitung sebagai 2). Pemain selain host melihat daftar kartu dan jumlahnya.
- Kartu lain (I'll Take That, Bury, Catomic Bomb, Mark, dan seterusnya) berdiri sendiri, tidak butuh syarat.
- Meteran bahaya dengan beberapa Imploding Cat terbuka (dek buatan sendiri) hanya mengurangi satu kartu dari pembagi dan tidak menghitung Imploding Cat sebagai bahaya, sehingga persentasenya bisa jauh lebih rendah dari sebenarnya.
