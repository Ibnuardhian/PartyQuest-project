# PartyQuest

PartyQuest adalah katalog permainan sosial berbahasa Indonesia. Tersedia saat ini: Undercover / Tebak Kata, Werewolf, Nine Lives, Flip 7: Vengeance, dan Exploding Cat (khusus Online Room); katalog menandai game mendatang sebagai segera hadir. MVP menyediakan Pass-and-Play pada satu perangkat dan Online Room untuk bermain dari perangkat masing-masing. Online Room memakai PostgreSQL murni (tanpa Supabase).

## Menjalankan dengan Docker

Persyaratan: Docker Desktop dengan engine Linux aktif dan Docker Compose v2.

Sekali saja sebelum pertama kali menjalankan: salin `.env.example` ke `.env`, lalu isi `GUEST_SESSION_SECRET` dengan string acak minimal 32 karakter. Tanpa itu Compose menolak jalan.

```powershell
docker compose up --build
```

Buka [http://localhost:3100](http://localhost:3100). Container development memakai Node.js 24 Alpine dan memasang dependency di dalam Docker; Node.js/npm di host tidak diperlukan. Source di-mount untuk hot reload, sedangkan `node_modules` dan cache Next.js disimpan pada named volume. Service `web` menunggu PostgreSQL sehat, menjalankan `npm run db:migrate`, lalu `npm run dev`. Hentikan dengan `Ctrl+C` atau `docker compose down`.

Dependency disimpan di volume yang hanya diisi saat pertama dibuat. Sesudah `package-lock.json` berubah, perbarui isinya: `docker compose run --rm --no-deps web npm ci`.

Compose menjalankan PostgreSQL 17 pada `127.0.0.1:5432` (user/database default `partyquest`, password lokal `partyquest_dev_only`). Port hanya terikat ke localhost host. Data disimpan dalam volume `postgres_data`. Web terbuka di port host 3100 (di dalam container tetap 3000). Jika port 5432 atau 3100 sudah dipakai (atau diblokir Windows), atur `POSTGRES_PORT` dan `WEB_PORT` di `.env`, misalnya `POSTGRES_PORT=55432` dan `WEB_PORT=3200`.

Compose membentuk `DATABASE_URL` dari nilai `POSTGRES_*` dan mengambil `GUEST_SESSION_SECRET` dari `.env` (tidak ada nilai bawaan). Keduanya diteruskan sebagai environment runtime, bukan build argument, sehingga tidak masuk ke image.

## Konfigurasi

Selain `GUEST_SESSION_SECRET`, ubah nilai di `.env` hanya bila perlu mengganti default.

| Variabel | Keterangan |
| --- | --- |
| `DATABASE_URL` | Connection string PostgreSQL untuk server. Wajib untuk Vercel/produksi. |
| `GUEST_SESSION_SECRET` | String acak minimal 32 karakter untuk menandatangani cookie tamu. Hanya server. |
| `DATABASE_POOL_MAX` | Opsional, jumlah koneksi per proses server (default 10). |
| `TTS_VOICE` | Opsional. Suara moderator Werewolf: `id-ID-ArdiNeural` (default, sesuai voice pack) atau `id-ID-GadisNeural`. |
| `TTS_CACHE_DIR` | Opsional. Folder cache MP3 (default folder temp OS; Compose memakai volume `tts_cache`). |
| `WEREWOLF_VOICE_PILOT` | Isi `1` untuk menampilkan halaman pilih suara `/games/werewolf/suara` (tautan "Coba suara moderator" di setup Werewolf muncul dan halamannya aktif di produksi) dan route suara pilot. Tanpa ini halaman itu 404 di produksi dan tautannya tersembunyi; narator tetap ElevenLabs Adam. |
| `TTS_PROVIDER` | `elevenlabs` (default: voice pack Adam yang sudah di-commit, tanpa API key saat bermain) atau `microsoft`. |
| `ELEVENLABS_API_KEY` | Opsional. Kunci ElevenLabs, hanya server. Jangan commit kunci asli. |
| `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID` | Opsional. Suara dan model ElevenLabs. |
| `POSTGRES_*`, `WEB_PORT` | Hanya untuk Compose lokal. |

### Werewolf Classic: mode dasar dan mode lanjutan

Host memilih di editor pengaturan lobi. **Mode dasar** (bawaan) hanya memakai role standar (Werewolf, Villager, Seer, Guardian Angel, Hunter, Mason, Disease). **Mode lanjutan** menambah role penuh twist: Witch, Mayor, Cupid, Lycan, Tanner, Cursed, dan Minion, yaitu role yang mengubah informasi tersembunyi atau syarat menang. Selama mode lanjutan mati, server menolak komposisi yang memuat role itu dan komposisi otomatis tidak memakainya; saat menyala, komposisi otomatis menambahkannya bertahap sesuai jumlah pemain (maksimal `ceil(pemain / 4)`, selalu menyisakan minimal satu Villager). Komposisi manual tetap bisa diatur sendiri.

Cakupan suara: role yang bergiliran di malam (Cupid, Mason, Werewolf, Guardian Angel, Seer, Witch) dan keempat kemenangan (Warga, Werewolf, Tanner, Lovers) sudah punya baris suara di kedua pack (Microsoft dan ElevenLabs Adam). Role lain tidak mengucapkan apa pun. Menambah role bersuara baru: ikuti daftar langkah di `src/games/werewolf/docs/03-ai-voice-and-ux-specs.md` (§1.2b); `voice-coverage.test.ts` gagal bila role malam tidak punya baris suara atau ada MP3 yang hilang.

Di lobi, setiap pemain dapat mengganti namanya sendiri (ikon pensil di barisnya). Khusus Werewolf, hanya host yang dapat mengganti nama (nama siapa pun, termasuk namanya sendiri) agar tidak ada yang menyamar. Nama harus unik di room tanpa memandang huruf besar-kecil dan spasi ganda, hanya bisa diganti sebelum ronde dimulai, dan hanya berlaku di room itu (profil tamu dan room lain tidak berubah); fungsinya `rename_room_member` di migration `202611260001` (ganti nama sendiri: `202612260001`).

Tembakan terakhir Hunter (satu-satunya aksi pemain di luar giliran malam) kini berupa pilih target lalu tombol **Tembak**, bukan langsung menembak saat nama diketuk; bila waktu habis, Hunter tidak menembak.

Di ponsel, kartu role yang diketuk terbalik dan memenuhi layar dengan margin 16 px (teks 17 px, bisa di-scroll bila lebih panjang) agar deskripsi tidak terpotong; ketuk kartu, area gelap, atau tekan Escape untuk menutup. Hal yang sama berlaku untuk kartu di "Daftar role" pada halaman setup (sebelumnya 149 px dengan teks 12 px sehingga deskripsi terpotong). Di layar lebar kartu hanya terbalik di tempat.

### ONUW satu HP: menentukan pemenang

Di malam hari narator memanggil role sesuai urutan resmi dengan jeda hening 3 detik setelah setiap "… tutup mata" (`ONUW_ROLE_GAP_SECONDS`). Saat pagi, pemain diminta menggesek kartu sambil menutup mata (menyamarkan suara kartu), lalu membuka mata, dan narator memerintahkan berhenti menggesek.

Setelah tunjuk serentak, ketuk pemain yang paling banyak ditunjuk (semua jika seri; tidak memilih berarti tidak ada yang mati, misalnya bila setiap pemain hanya ditunjuk sekali). Lalu semua kartu dibalik dan kartu terakhir tiap pemain dikoreksi di aplikasi, karena Robber, Troublemaker, atau Drunk bisa menukarnya. Hunter yang mati diminta menunjuk satu pemain yang ikut mati. Aturan pemenang ada di `src/games/werewolf/engine/onuw/winner.ts`:
- ada Werewolf di antara pemain: warga menang jika minimal satu Werewolf mati; tim Werewolf (Werewolf + Minion) menang jika tidak ada Werewolf dan tidak ada Tanner yang mati;
- tidak ada Werewolf di antara pemain: warga menang jika tidak ada yang mati atau hanya Minion yang mati; Minion menang jika pemain lain mati;
- Tanner menang jika ia mati, dan kematiannya saja sudah menggagalkan kemenangan tim Werewolf.

### Layar TV Werewolf (opsional)

TV atau laptop membuka halaman game lalu memilih **Jadikan device ini TV** (atau langsung `/games/werewolf/tv`). TV tidak perlu mengetik apa pun: layar menampilkan kode 6 angka dan kode QR (berlaku 10 menit, diganti otomatis). Host menekan **Hubungkan layar TV** di lobi lalu **Pindai QR di TV** (browser meminta izin kamera; kamera hanya bisa dibuka lewat HTTPS atau `localhost`) atau mengetik kode dari TV. Bisa juga memindai QR dengan aplikasi kamera HP lalu menekan **Hubungkan TV**; TV lalu membuka room sendiri (migration `202612080001_tv_link_codes.sql`: server memeriksa bahwa yang menghubungkan adalah host dan game-nya sama; TV menyimpan rahasia acak bersama kodenya di memori halaman dan hanya hash-nya yang disimpan di server; token room yang diterima TV disimpan di cookie HttpOnly). Cara lama tetap ada sebagai cadangan: di lobi pilih **Buat kode untuk diketik di TV**, lalu di TV pilih **Ketik kode dari HP host** dan masukkan kode room dan kode TV (bisa dengan remote atau keyboard saja: kotak pertama langsung terpilih, kotak berikutnya terpilih sendiri setelah 6 karakter, angka terakhir langsung menghubungkan, panah atas/bawah berpindah kotak). Setelah terhubung, TV menerima token acak di cookie HttpOnly (hanya hash SHA-256 yang disimpan, migration `202611230002_tv_screens.sql`). Sebelum ronde dimulai, TV menampilkan lobi tunggu: QR besar untuk bergabung, kode room dengan batas pemain, kursi pemain (HOST, Siap, kursi kosong), dan satu baris status yang menyebut apa yang masih kurang. Nine Lives memakai lobi yang sama dengan warnanya sendiri. Setelah ronde dimulai, halaman `/games/werewolf/tv/<kode>` menampilkan fase, hitung mundur, daftar pemain, status voting, hasil voting terbuka, dan pemenang tanpa pernah menampilkan role sebelum permainan selesai. Selama TV aktif (terlihat dalam 30 detik terakhir), suara moderator diputar di TV dan HP host diam.

### Suara moderator Werewolf

Narator bawaan memakai voice pack **ElevenLabs Adam** (`public/audio/werewolf/elevenlabs/`, dengan emosi, pengumuman siang tanpa nama pemain; tidak butuh API key saat bermain). Dengan `TTS_PROVIDER=microsoft` atau pilihan per perangkat, narator memakai **Microsoft Edge Neural TTS** (`id-ID-ArdiNeural`, kecepatan -6%, nada -4Hz) dalam dua bagian:

1. **Voice pack statis.** 41 baris tanpa nama (22 Classic, 19 ONUW) (dari zip voice pack yang sudah dilebur) disimpan sebagai MP3 di `public/audio/werewolf/` dan ikut di-commit, sehingga tidak perlu layanan TTS saat bermain. Naskahnya ada di `src/games/werewolf/voice/voice-pack.json`. Buat ulang dengan `docker compose run --rm --no-deps web npm run voice:generate` (default ElevenLabs; tambahkan `-- --provider microsoft` untuk Edge Neural, dan `-- --force` untuk menimpa). Script memberi jeda antar-permintaan dan mencoba ulang saat layanan membatasi (HTTP 429). `text` dipakai untuk subtitle dan fallback Web Speech; `edgeText` opsional untuk Microsoft boleh berisi jeda `<break time="1000ms"/>` (node-edge-tts meng-escape SSML, jadi tiap bagian dibacakan terpisah lalu digabung ffmpeg dengan hening sepanjang jeda itu; hanya di image dev); `elevenlabsText` opsional untuk ElevenLabs.
2. **Pengumuman bernama.** Empat pengumuman siang (korban malam, banyak korban, Pemburu, eksekusi) menyebut nama pemain dan dibuat saat dibutuhkan oleh `POST /api/games/werewolf/tts` melalui paket `node-edge-tts` dengan suara yang sama, lalu disimpan di cache disk. Jika gagal, dipakai MP3 umum untuk peristiwa itu, lalu Web Speech API browser.

Giliran malam hanya menyebut nama role agar tidak membocorkan siapa pemegangnya. Route suara hanya membacakan keempat template bernama (`src/games/werewolf/voice/allowed-lines.ts`), hanya untuk host sesi, dan hanya dengan nama pemain di sesi tersebut; `POST /api/games/werewolf/tts/pilot` melayani halaman uji `/games/werewolf/suara` (mati di produksi kecuali `WEREWOLF_VOICE_PILOT=1`).

Layanan ini adalah "Read Aloud" milik Edge, bukan API resmi publik: dapat berubah tanpa pemberitahuan dan penggunaan dari server berada di area abu-abu ketentuan Microsoft. Alternatif resmi dengan suara yang sama adalah Azure Speech.

**Karakter suara dan efek.** `voice-pack.json` berisi preset prosodi Microsoft (`standar`, `berat`, `sangat-berat`, `gelap`; `activePreset` menentukan pack dan baris bernama) dan `dramaticEffects` (gema ruangan, bass tebal, kompresor lewat Web Audio di browser). Edge tidak mendukung gaya emosi untuk suara Indonesia; hanya kecepatan dan nada. Bandingkan di `/games/werewolf/suara`, lalu buat ulang pack dengan `TTS_PRESET=<preset> npm run voice:generate -- --force` (default ElevenLabs; tambahkan `-- --provider microsoft` untuk Edge).

**Nama role berbahasa Inggris (Microsoft).** Opsi `--bilingual segments` membuat Ardi membaca bahasa Indonesia dan suara Inggris (`bilingual.englishVoice`) membaca nama role, lalu ffmpeg memangkas jeda dan menggabungkannya menjadi satu MP3. `--bilingual multilingual` memakai satu suara multibahasa untuk seluruh kalimat. Sampel pembanding: `npm run voice:generate -- --samples --bilingual segments` (dan `multilingual`), tersimpan di `public/audio/werewolf/samples/` (tidak di-commit). ffmpeg hanya ada di image dev.

**ElevenLabs (opsional).** Isi `ELEVENLABS_API_KEY` di `.env` (opsional `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID`; default suara premade "Adam" dan model `eleven_v4`). Model `eleven_v3`/`eleven_v4` membaca tag emosi di `elevenlabsText` (misalnya `[sad]`/`[sighs]` saat ada korban, `[evil laugh]` saat Werewolf menang); model lain otomatis mendapat teks tanpa tag. Suara dari Voice Library (misalnya "Eyang") hanya dapat dipakai lewat API dengan paket berbayar; paket gratis mendapat HTTP 402 dan script berhenti tanpa memakai kuota. Kunci hanya dipakai server dan tidak pernah dikirim ke browser. Buat pack ElevenLabs dengan `docker compose run --rm --no-deps web npm run voice:generate` (sekitar 3.200 karakter dari kuota akun; perlu `ELEVENLABS_API_KEY`) ke `public/audio/werewolf/elevenlabs/`, ElevenLabs sudah menjadi penyedia bawaan (`TTS_PROVIDER=elevenlabs`). Baris bernama juga dibuat ElevenLabs (di-cache per baris); jika ElevenLabs gagal, server memakai Microsoft. `GET /api/games/werewolf/voice-config` memberi tahu browser pack mana yang dipakai.

**Pilihan suara per perangkat** (halaman ini disembunyikan secara bawaan; aktifkan dengan `WEREWOLF_VOICE_PILOT=1`). Di `/games/werewolf/suara`, pilih dengan radio button **Microsoft · Ardi** (pengumuman siang menyebut nama pemain) atau **ElevenLabs · Adam** (pack ber-emosi yang sudah di-commit, pengumuman tanpa nama, tidak butuh API key saat bermain), lalu efek dramatis mati/nyala. Tekan **Dengarkan** untuk mencoba dan **Simpan untuk perangkat ini** di HP host atau TV yang menjadi narator. Pilihan disimpan di `localStorage` perangkat itu; tanpa pilihan, dipakai default server (`TTS_PROVIDER`, bawaan ElevenLabs Adam). ElevenLabs hanya memakai suara Adam. Karakter suara dan penutur Microsoft lain ada di bagian "Eksperimen" dan belum berlaku di game.

Jangan memberi prefix `NEXT_PUBLIC_` pada variabel di atas dan jangan commit `.env`.

## Dev sandbox: uji tampilan dan alur tanpa memulai game

Buka `http://localhost:3100/dev` (port sesuai `WEB_PORT`) untuk mencoba layar game tanpa membuat room, database, atau beberapa HP. Mesin atau adapter game dijalankan di tab browser, dengan bot sebagai pemain lain.

- **Werewolf** (`/dev/werewolf`): mesin Classic sungguhan; layar pemain dan layar TV berdampingan; pilih jumlah pemain, role sendiri, mode lanjutan, dan "lihat sebagai" pemain mana pun; bot beraksi, lanjut satu langkah, **lompat ke fase atau giliran role** mana pun (termasuk pembelaan seri dan tembakan Hunter), dan putar otomatis sampai game selesai.
- **Undercover** (`/dev/undercover`): adapter Online Room dengan layar online aslinya; bot, "maju waktu" (30 dtk / 2 mnt / 10 mnt) untuk fase berbatas waktu, putar otomatis, dan pengaturan ronde sebagai JSON.
- **Nine Lives** (`/dev/nine-lives`): adapter Online Room dengan layar HP dan layar TV; bot bergaya aman, nekat, dan peledak (dibagi per kursi) agar ledakan dan Curi 9 cepat muncul; jeda waktu dan mundur langkah ikut mengendalikan jam catur.
- **Flip 7: Vengeance** (`/dev/flip-7-vengeance`, juga dimainkan sungguhan lewat katalog di `/games/flip-7-vengeance`): adapter Online Room dengan layar HP dan layar TV (grid pemain adaptif, Last Action Banner); bot bergaya aman, nekat, dan pemicu Flip 7. Memakai presence: pemain yang offline 45 detik di tengah giliran atau pilihan tertunda diselesaikan otomatis, sehingga room tidak macet. Giliran tanpa kartu angka atau dengan The Zero HIT sendiri setelah sekitar 1,2 detik (STAY tidak bisa dipilih), dan kartu bergerak dari deck ke barisan pada waktu yang sama di HP dan TV. Di Online Room, host bisa menekan **+ Tambah bot** di lobi (dan menghapusnya dengan ✕): bot selalu siap, berpikir sekitar 1,5 detik, hanya melihat kartu yang terbuka, dan gilirannya berjalan selama ada HP pemain yang aktif. Namanya diambil dari tokoh mitologi Yunani (Bot Apollo, Bot Boreas, ... Bot Morpheus). Nine Lives juga punya bot dengan nama fonetik NATO (Bot Alfa, Bot Bravo, ...).
- **Exploding Cat** (`/dev/exploding-cat`, juga dimainkan sungguhan lewat katalog di `/games/exploding-cat`): Online Room saja dengan layar TV opsional (saat TV terhubung, HP hanya memegang kartu dan keputusan), 2-10 pemain, edisi Original, Party Pack, Good vs Evil, dan Recipes for Disaster (11 resep yang dipilih di lobi, masing-masing dengan rentang pemain sendiri, paling banyak 5, tanpa paket tambahan; atau "Buat sendiri": host memilih kartu dan jumlahnya dari isi kotak, 2-5 pemain, jumlah Cat otomatis). Host bisa menyalakan paket Imploding di lobi (default mati): Original jadi 2-6 pemain, Party Pack tetap 2-10, dan tidak tersedia untuk Good vs Evil. Bench menjalankan adapter sungguhan dengan layar HP, bot di kursi lain, dan log permainan publik. Di Online Room host bisa menambah bot dari lobi. Aturan dan keputusan desain ada di `src/games/exploding-cat/docs/`.
- **Efek suara Nine Lives** (tanpa kata): 11 file MP3 dari ElevenLabs Sound Effects di `public/audio/nine-lives/sfx/`, prompt di `src/games/nine-lives/sfx/sfx-pack.json`. Buat ulang dengan `docker compose run --rm --no-deps web npm run sfx:generate` (hanya file yang belum ada; `-- --force --only bust,loot` untuk mengganti). Butuh `ELEVENLABS_API_KEY` di `.env`. Satu speaker meja per room: TV (klik "Aktifkan suara" sekali), atau HP host bila tidak ada TV. Setiap HP hanya memutar suara pribadinya: ketuk kartu, giliranmu, kartu yang kamu tarik, dapat poin, dan kena curi (dengan getar singkat). Tombol speaker di HP dan TV membisukan suara; tanpa file, dipakai bunyi sintetis pendek.
- **Jeda waktu** (timer berhenti; di Werewolf hitung mundur di layar ikut diam) dan **Mundur 1 / 5 langkah** (riwayat aksi, gerakan bot, dan pergantian fase; sisa waktu fase dipulihkan) ada di kedua bench.
- Halaman ini terbuka bebas saat pengembangan, termasuk dengan `ENABLE_DEV_TOOLS=1`. Di produksi flag itu tidak berpengaruh: hasilnya tetap 404 kecuali `DEV_TOOLS_PASSWORD` diisi di `.env.production` (halaman `/dev/unlock` meminta password, lalu cookie bertanda tangan HttpOnly berlaku 12 jam; mengganti password mengeluarkan semua sesi). Sandbox berjalan penuh di browser, jadi tidak ada data game atau room yang terbuka.
- **Nine Lives** langsung **putar otomatis** (bot memainkan semua kursi, kecepatan Cepat) dan memulai game baru 6 detik setelah game selesai; ubah "Putar otomatis" ke Mati untuk mengambil alih, layar diperbarui di tempat (tanpa dimuat ulang), jadi suara, efek SKIP/REVERSE, dan animasi curian ikut terdengar dan terlihat seperti di room sungguhan; atau centang "Kursi yang dilihat main manual" agar bot tetap jalan di kursi lain sementara kursi yang dipilih di "Lihat sebagai" Anda mainkan sendiri (waktu tidak dilompati).
- Menambah game: letakkan bench di `src/games/<game>/dev/`. Game dengan adapter `OnlineGameServer` cukup memakai `AdapterBench` (`src/dev/adapter-bench.tsx`) dengan layar, pengaturan, dan (opsional) bot-nya; lalu daftarkan di `src/games/dev-games.ts` dan `src/games/dev-benches.tsx`. Inti bersama (adapter, jembatan `fetch`, kit tampilan) ada di `src/dev/`.
- Catatan Windows/Docker: bila perubahan kode tidak muncul di browser, jalankan `docker compose restart web`.

## Arsitektur Online Room (PostgreSQL)

- **Sesi tamu.** `POST /api/guest/session` membuat baris `guest_users` dan memasang cookie `pq_guest` (HttpOnly, SameSite=Lax, Secure di produksi, 30 hari). Isinya `v1.<uuid>.<issued-at>.<HMAC-SHA256>`, tanpa data game. Server menurunkan identitas pemain hanya dari cookie terverifikasi; browser tidak pernah mengirim user id. Tidak ada email atau kata sandi. Menghapus data browser berarti sesi tamu hilang.
- **Database.** Semua akses melalui modul server-only `src/lib/db/pool.ts` (`pg`). Mutasi memakai fungsi PL/pgSQL (`create_room`, `join_room`, `set_room_ready`, `start_game`, `return_to_lobby`, `apply_game_action`, `leave_room`) yang mengunci baris dan memvalidasi host, membership, fase, dan jumlah pemain. `apply_game_action` membandingkan `expectedVersion` saat baris sesi dikunci.
- **Privasi.** `game_sessions.public_state`, `game_private_state`, dan `player_private_state` dipisahkan. Endpoint view memverifikasi membership aktif sebelum membaca state privat dan hanya mengembalikan assignment milik pemain itu; semua role terbuka setelah engine mengakhiri permainan.
- **Realtime.** Fungsi mutasi memanggil `pg_notify('partyquest_room_changed', <room id>)`, yang terkirim saat commit. Setiap proses server memiliki satu koneksi `LISTEN` dan meneruskan sinyal ke `GET /api/rooms/<code>/events` (Server-Sent Events) untuk anggota aktif. Event hanya sinyal invalidasi, lalu klien mengambil ulang view yang diotorisasi. Lobi dan game tetap melakukan polling lambat sebagai cadangan.
- **Presence dan pengaturan lobi.** Request lobi dan view memperbarui `last_seen_at`; anggota dianggap online bila terlihat dalam 30 detik terakhir. Host dapat mengubah pengaturan game di lobi lewat `PATCH /api/rooms/<code>/settings` bila modul game menyediakan editor.
- **Kode room tidak bisa ditebak-tebak.** Tautan dan QR undangan berbentuk `/room/<kode>?k=<token>` (kode room: tiga huruf lalu tiga angka, seperti `ABC123`; token 10 karakter supaya QR tidak rapat). Token adalah HMAC-SHA256 dari id room dan garam acak per room (`game_rooms.invite_salt`) dengan kunci `GUEST_SESSION_SECRET`, tidak disimpan di database, dan hanya diberikan kepada anggota room. Kode yang diketik tetap bisa dipakai, tetapi kode yang salah dihitung: 8 per tamu dan 20 per IP dalam 10 menit. Lewat dari itu, bukan-anggota mendapat HTTP 429 untuk kode apa pun sampai jendelanya lewat; anggota room, pemegang token, dan TV yang sudah terhubung tetap bisa masuk. Kode salah dijawab sama persis dengan room yang tidak ada. Penghitungnya ada di memori proses server, jadi di Vercel tiap instance punya hitungan sendiri.
- **Hak akses.** Migration mencabut hak `PUBLIC` dari tabel dan fungsi. Jalankan aplikasi dengan role pemilik schema atau role khusus aplikasi; jangan membuka database ke klien.

### Migration

`npm run db:migrate` (`scripts/migrate.mjs`) menerapkan `db/migrations/*.sql` berurutan, masing-masing dalam satu transaksi, dicatat di `schema_migrations`, dan dikunci advisory lock agar aman dijalankan bersamaan. Migration `202611220001_initial_undercover.sql` menetapkan masa berlaku room 12 jam dan fungsi `cleanup_expired_rooms()` (migration `202611260002_cleanup_guest_users.sql` membuatnya juga menghapus baris tamu bersama room-nya, kecuali tamu yang masih anggota/host room lain atau terlihat dalam 5 menit terakhir; tamu tanpa room dihapus setelah 1 jam menganggur, dan cookie yang masih sah memulihkan baris dengan id sama). Migration `202611230001_multi_game_rooms.sql` membuka room untuk beberapa game (`undercover`, `werewolf`) hingga 16 pemain, menambahkan `update_room_settings` (pengaturan lobi oleh host), `touch_member` (presence), dan membuat `apply_game_action` dapat menyimpan state rahasia secara atomik. Migrasi `202612050001_nine_lives_platform.sql` mengizinkan `nine-lives`, menyimpan minimal pemain per room (`game_rooms.min_players`, diisi dari `OnlineGameServer.minPlayers`; room lama tetap 3), dan menambah warna pemain per room (`room_members.color`, unik di antara anggota aktif, lewat `set_member_color` dan `POST /api/rooms/<kode>/color` untuk game yang memakai `memberColors`). Migrasi `202612090001_room_invite_salt.sql` menambah `game_rooms.invite_salt`, garam acak per room untuk token undangan. Migrasi `202611250003` membuat `cleanup_expired_rooms()` juga menghapus room selesai/terbengkalai yang tidak berubah selama 1 jam (selain room kedaluwarsa 12 jam). Di produksi service `cleanup` pada `compose.prod.yaml` memanggilnya tiap 10 menit; di lingkungan lain jadwalkan `select cleanup_expired_rooms();` lewat cron atau `pg_cron`. Baris `guest_users` lama tidak dihapus otomatis; atur retensinya sesuai kebutuhan.

## Aturan permainan

1. Masukkan 3–12 pemain, pilih kategori, jumlah Undercover, dan opsi Mr. White.
2. Setiap pemain mengingat kata rahasia. Dalam Pass-and-Play, perangkat diserahkan melalui hand-off; pada Online Room, setiap pemain menerima view privat miliknya.
3. Dalam Pass-and-Play, semua pemain memberi clue dan berdiskusi langsung secara lisan. Satu ronde memiliki timer maksimal 3 menit; aplikasi tidak menyimpan clue atau giliran pemain. Voting juga dilakukan lisan. Setelah sepakat, pemain memilih nama yang tereliminasi di aplikasi dan menekan konfirmasi.
4. Dalam Online Room, clue diberikan secara lisan dan bebas (tidak bergiliran; pemain hidup selain host dapat mengusulkan voting lebih awal dan mayoritas (lebih dari separuh pemain hidup) langsung membuka voting, sedangkan host dapat melompat ke voting kapan saja; tiap pemain dapat melihat kata miliknya lewat "Lihat kata saya") selama satu **jendela waktu konstan** yang tampil di HP semua pemain dan dihitung dari deadline server, sehingga refresh dan klik pemain tidak mengatur ulang timer. Host memilih panjang jendela **1, 3, atau 5 menit** (pilihan awal 3 menit) di lobi. Setiap ronde memiliki **1 jendela clue** yang tidak diulang; saat waktu habis server langsung membuka voting lewat mutasi versi yang sama. Aplikasi tidak merekam isi clue. Setelah ronde selesai, room berstatus selesai sampai **semua pemain yang masih online kembali ke lobi** (pemain offline lebih dari 30 detik tidak ditunggu) (membuka halaman lobi otomatis menandai kembali; host dapat memakai "Buka lobi sekarang" tanpa menunggu). Baru setelah itu room menjadi lobi lagi: host dapat mengubah pengaturan, pemain menandai siap, dan host memulai ronde baru. Room selesai tetap dapat dimasuki pemain baru, dan pemain yang keluar bisa membuka lobi bagi yang lain. Skor kumulatif per room: Civilian yang menang +1 per pemain, Undercover yang menang +2 per pemain, Mr. White yang menang +3.
5. Kartu Pass-and-Play hanya menampilkan kata, tanpa nama role. Mr. White tidak punya kata, jadi kartunya bertuliskan "Kamu adalah Mr. White!" (disengaja). Di Online Room kartu juga hanya menampilkan kata (Mr. White: "Kamu Mr. White"); role tidak dikirim server ke browser selama permainan berjalan dan baru muncul di hasil akhir, sehingga pemain Undercover tidak bisa mengetahuinya lewat devtools. Di akhir permainan, hasil menampilkan semua role. Civilian menang setelah semua Undercover dan Mr. White tereliminasi. Undercover menang saat jumlah Undercover aktif menyamai atau melebihi Civilian aktif (Mr. White tidak dihitung). Jika Mr. White tereliminasi, ia mendapat satu tebakan kata Civilian dan menang jika benar.

**Pustaka kata.** `src/games/undercover/word-pairs.ts` berisi 210 pasangan kata hasil kurasi (`kamus_undercover_import.json` v3.0.0) yang mirip tetapi tidak identik: 5 kategori bertema (Makanan, Hewan, Benda sehari-hari, Tempat, Pekerjaan; masing-masing 35 pasangan) plus 35 pasangan umum (cuaca, alam, bahan) yang hanya muncul di kategori Campuran. Campuran memilih dari seluruh pustaka. Setiap game memilih satu pasangan secara acak, lalu mengacak kata mana yang menjadi kata Civilian (kata pertama pasangan bukan petunjuk). Tidak ada pasangan ganda; `words.test.ts` menjaganya. Menambah pasangan: tambahkan satu baris `["Kata A", "Kata B"]` ke array kategorinya.

Pemain dapat keluar dari room saat lobi atau setelah ronde selesai. Membership dipertahankan saat ronde aktif agar giliran tidak tertinggal; buka lagi dengan browser yang sama untuk reconnect.

Pass-and-Play memakai `/games/undercover/local#<hash-sesi>`. ID sesi dan salt acak disimpan bersama state di `sessionStorage`; URL hanya memuat hash SHA-256. Hash ini penanda sesi, bukan token akses. Hand-off hanya privasi melalui UI, bukan perlindungan dari inspeksi browser.

## Perintah proyek

Jalankan perintah di service Docker `web`:

```powershell
docker compose run --rm web npm test
docker compose run --rm web npm run typecheck
docker compose run --rm web npm run lint
docker compose run --rm -e NODE_ENV=production web npm run build
docker compose run --rm web npm run db:migrate
```

Vitest adalah satu-satunya framework test. Test mencakup aturan engine, transisi fase, voting seri, kondisi menang, view privat, adapter Online Room Undercover (aksi palsu, pemain tanpa kursi, deadline server), token sesi tamu, dan test integrasi PostgreSQL (`src/lib/rooms/database.integration.test.ts`) untuk host/ready, nama duplikat, konflik versi, membership, dan NOTIFY. Test integrasi otomatis dilewati bila `DATABASE_URL` tidak ada; di Compose ia memakai database dev dan me-rollback perubahannya.

## Struktur

```
src/
  app/                      route Next.js (halaman tipis + API)
  components/
    catalog/                beranda katalog (membaca registry game)
    lobby/                  lobi Online Room, dipakai semua game
    site/                   header/footer bersama, pilihan tema terang/gelap/sistem
  games/
    types.ts                kontrak modul UI game (kartu katalog, layar online, label pengaturan)
    online-game.ts          kontrak server game untuk Online Room
    registry.ts             daftar game di katalog
    online-registry.ts      daftar game yang bisa dimainkan online (server)
    undercover/             seluruh logika & UI Undercover
      contract.ts, engine.ts, words.ts, word-pairs.ts, local-session.ts
      server/online.ts      adapter Online Room (settings, aksi, deadline, view)
      ui/                   setup, Pass-and-Play, layar online, kartu katalog, tema CSS
      index.ts              modul game untuk platform
    werewolf/docs/          spesifikasi game Werewolf yang sudah diadaptasi ke platform (belum diimplementasikan)
  lib/
    auth/                   cookie tamu bertanda tangan
    db/                     pool pg dan hub LISTEN/NOTIFY
    rooms/                  repository SQL room/sesi, start, kembali ke lobi, loader sesi
    realtime/               hook SSE di browser
db/migrations/              schema PostgreSQL
scripts/migrate.mjs         runner migration
```

Platform (katalog, lobi, API room, auth, database) tidak berisi aturan game. Untuk menambah game baru:

1. Buat folder `src/games/<game>/` berisi engine, UI, dan `index.ts` yang mengekspor `GameModule`.
2. Daftarkan modul di `src/games/registry.ts`; katalog menampilkan `CatalogCard` milik game. Siapkan ikonnya di `public/icons/<game>/` (favicon, ikon layar utama, manifest) dan pasang lewat `src/app/games/<game>/layout.tsx` dengan `siteIcons("<game>")`.
3. Untuk Online Room, implementasikan `OnlineGameServer` di `src/games/<game>/server/` dan daftarkan di `src/games/online-registry.ts`, lalu izinkan `game_key` baru lewat migration (constraint `game_rooms.game_key`). Minimal pemain diambil dari `minPlayers` adapter dan disimpan di room; game yang memakai warna pemain mengisi `memberColors` (kunci warna) dan pemain baru otomatis mendapat warna bebas pertama.

## Deploy ke VPS dengan Docker (Hostinger)

`compose.prod.yaml` menjalankan PostgreSQL, migrasi sekali jalan, Next.js standalone (target `runner`), dan menyajikan web di `127.0.0.1:3005` untuk Nginx host (HTTPS ditangani Nginx). Salin `.env.production.example` ke `.env.production` di server, isi rahasianya, lalu jalankan `docker compose -f compose.prod.yaml --env-file .env.production up -d --build`. Langkah lengkap untuk Hostinger VPS, termasuk deploy otomatis dari GitHub Actions (`.github/workflows/deploy.yml`): [deploy/HOSTINGER.md](deploy/HOSTINGER.md).

## Deploy ke Vercel

1. Siapkan PostgreSQL terkelola, jalankan `npm run db:migrate` dengan `DATABASE_URL` produksi (dari mesin lokal/CI via Docker).
2. Atur `DATABASE_URL` dan `GUEST_SESSION_SECRET` di Vercel.
3. `LISTEN/NOTIFY` memerlukan koneksi langsung atau session pooling; pooler mode transaksi (misalnya PgBouncer transaction mode) tidak meneruskan NOTIFY. Bila hanya tersedia pooler transaksi, Online Room tetap berjalan melalui polling cadangan (15 detik di lobi, 8 detik di game) tetapi lebih lambat.
4. Function serverless memiliki batas durasi; `EventSource` menyambung ulang otomatis setelah stream ditutup.
5. Uji dengan dua browser/perangkat. Build lokal yang berhasil tidak membuktikan deployment bekerja.

## Status pemeriksaan

Diverifikasi di Docker: `npm test` (30 test, termasuk 6 test integrasi PostgreSQL), `typecheck`, `lint`, dan `npm run build`. Smoke test API end-to-end dengan tiga sesi tamu juga dijalankan pada Compose lokal: buat/gabung/siap/mulai, view privat per pemain, penolakan non-host, nama duplikat, konflik versi, aksi palsu, keluar saat ronde berjalan, cookie palsu, dan stream SSE. Uji UI dua perangkat di browser dan deployment Vercel belum diverifikasi.

## Atribusi

Ikon role Werewolf (`src/games/werewolf/ui/role-icons.ts`) berasal dari [Game-Icons.net](https://game-icons.net) oleh Lorc, Delapouite, Carl Olsen, dan DarkZaitzev, berlisensi [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Atribusi ditampilkan di bawah daftar role.
