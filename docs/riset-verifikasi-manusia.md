# Riset dan tasklist: verifikasi pemain manusia dan pertahanan terhadap bot jahat

Status: usulan, belum ada kode. Disusun dari kondisi branch `main` (merge PR #65, 30 Des 2026) dan dokumentasi Cloudflare yang dibaca pada tanggal itu. Hal yang saya tulis dari pengetahuan umum, bukan dari dokumen yang dibuka sesi ini, ditandai **(verifikasi)**.

## 1. Kesimpulan singkat

- "Seperti Cloudflare" paling tepat berarti **Cloudflare Turnstile**: pengganti CAPTCHA yang gratis dan tidak butuh domain dialihkan lewat Cloudflare **(verifikasi)**. Cocok dengan arsitektur kita (VPS Hostinger + Nginx, bukan di belakang Cloudflare).
- Pasang gerbangnya di **pembuatan dan masuk room**, bukan di setiap muat halaman. Bukti lolos disimpan di cookie tamu yang sudah ditandatangani (`pq_guest`), jadi pemain hanya ditantang sekali per perangkat sampai cookie berakhir (30 hari).
- Turnstile membuktikan "browser yang tampak seperti manusia, saat ini". Ia **bukan** identitas unik: satu orang tetap bisa membuat banyak cookie tamu. Pembatas laju yang sudah ada tetap dipertahankan.
- TV tidak diberi widget (remote TV tidak nyaman). Perlindungan TV tetap lewat pembatas laju dan kode tautan yang kedaluwarsa 10 menit.
- Turnstile hanya satu lapisan. Terhadap bot jahat, nilai terbesar justru dari **pengerasan yang tidak butuh Cloudflare** (bagian 5b): `POST /api/tv/link` belum dibatasi sama sekali, koneksi SSE belum dibatasi, dan pembatas laju hanya di memori satu proses. Kerjakan itu lebih dulu atau bersamaan.
- Perkiraan kerja: sekitar 2 hari untuk Turnstile, ditambah sekitar 1 hari untuk pengerasan. Tanpa dependensi baru kalau widget dimuat dengan loader sendiri.

## 2. Temuan dari kode `main`

| Titik | File | Kondisi sekarang |
|---|---|---|
| Buat cookie tamu | `src/app/api/guest/session/route.ts` | Tanpa verifikasi. Hanya pembatas IP 30/menit, itu pun cuma untuk cookie baru. |
| Buat room | `src/app/api/rooms/route.ts` | Cukup punya cookie tamu. Tidak ada pembatas di route; ada batas di fungsi SQL: 3 room per menit per host (masih ada di `202612050001`, migrasi terakhir yang mendefinisikan ulang fungsi ini). |
| Gabung room | `src/app/api/rooms/join/route.ts` | Pembatas 15/menit per tamu dan 30/menit per IP. |
| Tautan TV | `src/app/api/tv/link`, `redeem`, `claim` | `POST /api/tv/link` mencetak kode 6 digit tanpa login **dan tanpa pembatas laju**. `redeem` dan `claim` sudah dibatasi. |
| Aliran realtime | `src/app/api/rooms/[code]/events/route.ts` | Wajib anggota atau TV terpasang, tetapi tidak ada batas jumlah koneksi SSE per tamu atau per IP. |
| Tebak kode room | `src/lib/rooms/code-guard.ts` | Sudah ada: 8 salah per tamu dan 20 per IP per jendela waktu. |
| Biaya TTS | `src/app/api/games/werewolf/tts/*`, `tts-budget.ts` | Sudah ada pembatas per tamu, per IP, dan anggaran. |
| Token tamu | `src/lib/auth/guest-token.ts` | Format `v1.<uuid>.<issued-at>.<HMAC>`; tidak ada tempat untuk menyimpan status verifikasi. |
| Klien | `src/lib/auth/browser-guest.ts` | `ensureBrowserGuest()` dipanggil dari landing, lobi, quick-join, dan setup game. |
| Pembatas | `src/lib/rate-limit.ts` | Di memori, per proses (tidak dibagi antar instance serverless). IP diambil dari entri **terakhir** `X-Forwarded-For` (yang ditambahkan Nginx). |
| CSP | `next.config.ts` | `default-src 'self'`, `script-src 'self' 'unsafe-inline'`, `connect-src 'self'`, tidak ada `frame-src`. Widget Turnstile **akan diblokir** sampai CSP diubah. |
| Env | `.env.example`, `compose.prod.yaml` | Belum ada variabel Turnstile. Rahasia hanya di `.env.production` di server. |

## 3. Fakta Turnstile (dari dokumentasi Cloudflare)

- **Mode widget:** Managed (disarankan; memilih antara tanpa interaksi dan kotak centang sesuai risiko), Non-Interactive, Invisible.
- **Token:** berlaku 300 detik dan sekali pakai. Pemakaian ulang ditolak dengan kode `timeout-or-duplicate`. Deteksi ulang bersifat eventually consistent: targetnya menolak minimal 99% validasi ulang yang datang 5 detik atau lebih setelah yang pertama.
- **Verifikasi server:** `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` dengan `secret`, `response` (token), opsional `remoteip` dan `idempotency_key` (UUID untuk mengulang permintaan yang sama dengan aman). Contoh resmi memeriksa panjang token (maks 2048), `success`, `action`, dan `hostname`, dengan batas waktu 10 detik, dan menolak bila ada yang tidak cocok.
- **Kunci uji:** ada pasangan kunci khusus untuk pengembangan dan tes. Dengan kunci uji, respons selalu `hostname: example.com` dan tanpa `action`/`cdata`, jadi pemeriksaan `hostname` dan `action` harus dites dengan kunci asli.
- **Paket Free:** $0, sampai 20 widget, 10 hostname per widget, tantangan tanpa batas. Enterprise lewat sales. Angka dari situs pihak ketiga (misalnya batas 1 juta permintaan per bulan) tidak didukung dokumen resmi, jadi tidak saya pakai.
- **CSP:** dokumentasi resmi mencantumkan `challenges.cloudflare.com` di `script-src` dan `frame-src`. Kebutuhan `connect-src` tidak saya temukan di sumbernya: **uji di browser** sebelum menyimpulkan.

Sumber:
[server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) ·
[token validation](https://developers.cloudflare.com/turnstile/turnstile-analytics/token-validation) ·
[plans](https://developers.cloudflare.com/turnstile/plans) ·
[CSP](https://developers.cloudflare.com/turnstile/reference/content-security-policy/) ·
[widget modes dan kunci uji](https://developers.cloudflare.com/turnstile/concepts/widget/)

## 4. Pilihan alternatif

| Opsi | Plus | Minus |
|---|---|---|
| **Cloudflare Turnstile** (disarankan) | Gratis, gesekan rendah, tanpa teka-teki gambar, cocok dengan VPS sendiri | Bergantung pada Cloudflare; mengirim sinyal browser ke Cloudflare |
| hCaptcha / reCAPTCHA **(verifikasi)** | Matang, banyak dipakai | Lebih banyak gesekan; reCAPTCHA milik Google dan lebih berat soal privasi |
| Proof-of-work sendiri (mis. Altcha) **(verifikasi)** | Tanpa pihak ketiga | Hanya memperlambat bot, tidak membedakan manusia |
| Proxy Cloudflare + Bot Fight / WAF **(verifikasi)** | Perlindungan di tepi jaringan | Butuh memindahkan DNS ke Cloudflare; stream SSE realtime kita sensitif terhadap buffering proxy; `clientIpFromHeaders` harus diubah |

## 5. Desain yang disarankan

1. **Bukti di cookie.** Token tamu naik ke `v2.<uuid>.<issued-at>.<verified-at>.<HMAC>` (tanda tangan menutup semua bagian). `verifyGuestToken` menerima `v1` dan `v2`, jadi pemain yang sedang main tidak terputus. `v1` dianggap "belum diverifikasi".
2. **Gerbang malas.** Buat room dan gabung room meminta `verified-at` yang valid. Kalau belum: `403 human_required`. Klien menampilkan widget, mengirim token ke `POST /api/guest/verify`, server memanggil siteverify, lalu menerbitkan ulang cookie `v2`, dan klien mengulang aksinya. Pemain yang hanya melihat-lihat atau main Pass-and-Play tidak pernah ditantang.
3. **Pembuatan cookie baru tetap dibatasi IP** (yang sekarang), tanpa widget.
4. **Tindakan di dalam room** (siap, mulai, kartu) tidak digerbang: pemain sudah masuk lewat gerbang dan semua aksi sudah divalidasi keanggotaannya.
5. **Mode gagal.** Cloudflare tidak terjangkau saat verifikasi: tolak dengan pesan "Verifikasi belum tersedia, coba lagi" (gagal tertutup), kecuali saklar darurat `TURNSTILE_ENFORCE=off`. Kunci tidak diset (dev, CI, Docker lokal): gerbang mati. Di production, kunci yang hilang harus terdeteksi (log peringatan saat start), supaya perlindungan tidak mati diam-diam.
6. **Widget** dimuat dengan loader sendiri (`api.js?render=explicit`, kurang dari 50 baris), tanpa dependensi baru, sesuai aturan proyek untuk tidak menambah library tanpa alasan. Alternatifnya `@marsidev/react-turnstile` kalau tim lebih suka paket siap pakai. Bahasa widget `id`, tema mengikuti tema situs **(verifikasi nama parameternya)**.
7. **Aksi dan hostname.** Setiap pemakaian memakai `action` berbeda (`create-room`, `join-room`) dan server memeriksa `action` dan `hostname` yang diharapkan, bukan hanya `success`.

## 5b. Model ancaman: bot jahat dan lapisan pertahanan

Dibaca dari kode `main`. Kolom "Sekarang" adalah kondisi nyata, bukan rencana.

| # | Ancaman | Titik masuk | Sekarang | Pertahanan yang disarankan |
|---|---|---|---|---|
| A1 | Membuat cookie tamu massal (menghabiskan baris `guest_users`, mengosongkan pembatas per tamu) | `POST /api/guest/session` | 30 cookie baru per menit per IP | Tetap; tambah Turnstile di gerbang buat/gabung (bagian 5) supaya cookie massal tidak berguna |
| A2 | Spam room (memenuhi `game_rooms`) | `POST /api/rooms` | 3 per menit per host di SQL; satu bot bisa mencetak banyak host lewat A1 | Gerbang Turnstile, pembatas per IP di route, batas room aktif per tamu dan global, kedaluwarsa yang sudah ada (12 jam, 1 jam bila selesai) |
| A3 | Menebak kode room (6 karakter) | `POST /api/rooms/join` | 15 per menit per tamu, 30 per IP, plus penghitung salah di `code-guard` | Cukup; catat dan beri peringatan pada lonjakan salah |
| A4 | Membanjiri kode TV (ruang kode hanya 1.000.000, tabel `tv_link_requests`) | `POST /api/tv/link` | **Tanpa pembatas** | Pembatas per IP (mis. 10 per menit), batas total kode aktif, Turnstile **tidak** dipakai di TV |
| A5 | Menebak kode TV | `redeem`, `claim` | Sudah berlapis (IP, rahasia, kode, kegagalan global) | Cukup |
| A6 | Menahan banyak koneksi SSE (memakai koneksi Postgres dan memori) | `GET /api/rooms/[code]/events` | Wajib anggota atau TV; **tanpa batas koneksi** per tamu atau IP | Batas koneksi bersamaan per tamu dan per IP, Nginx `limit_conn`, timeout idle |
| A7 | Menghabiskan kuota TTS berbayar (ElevenLabs) | Rute TTS Werewolf | Pembatas per tamu, per IP, dan anggaran | Cukup; pastikan anggaran harian punya batas keras dan ada peringatan |
| A8 | Anggota pura-pura (bot) di room: masuk lalu diam, mengunci mulai game | Lobi | Host bisa mengeluarkan (verifikasi di kode) | Turnstile menyulitkan pembuatan massal; host tetap berkuasa |
| A9 | Menyerang dari balik banyak IP | Semua | Pembatas di memori per proses, tidak dibagi | Pembatas di Postgres atau Nginx bila skala naik; Turnstile jadi penentu |
| A10 | Pembatas salah mengenali IP | `clientIpFromHeaders` | Memakai entri terakhir `X-Forwarded-For` (yang dipasang Nginx): benar untuk setup sekarang | Bila nanti di balik Cloudflare proxy, pakai `CF-Connecting-IP` dan hanya percayai dari rentang IP Cloudflare |
| A11 | Replay dan pemalsuan bukti manusia | Cookie `v2` | (belum ada) | Tanda tangan HMAC mencakup `verified-at`; token Turnstile dipakai sekali; `action` dan `hostname` diperiksa; rahasia hanya di server |
| A12 | Pemindai otomatis ke `/dev` dan rute internal | `/dev` | 404 di production kecuali `DEV_TOOLS_PASSWORD` diatur | Cukup; pastikan sandi kuat dan pembatas percobaan (`src/app/dev/actions.ts`) |

Lapisan, dari luar ke dalam:
1. **Nginx (tepi):** `limit_req` dan `limit_conn` untuk `/api/*`, batas ukuran body, `limit_conn` khusus aliran SSE. Murah, tidak menyentuh aplikasi **(verifikasi sintaks dan nilai di server)**.
2. **Turnstile:** menyaring klien yang bukan browser sungguhan pada aksi yang mahal (buat dan gabung room).
3. **Aplikasi:** pembatas laju per tamu dan per IP (sudah banyak), batas jumlah sumber daya aktif, validasi `zod` ketat (sudah).
4. **Database:** fungsi SQL yang mengunci dan memvalidasi ulang (sudah), batas per menit, pembersihan kedaluwarsa (sudah).
5. **Pengamatan:** log terstruktur untuk 403 `human_required`, 429, kegagalan kode, dan lonjakan SSE; peringatan sederhana (mis. hitung per menit di log) agar serangan terlihat.

## 6. Risiko dan hal yang perlu diputuskan

- **Privasi:** widget memuat skrip Cloudflare dan mengirim sinyal browser. Perlu satu kalimat di halaman privasi/ketentuan (kalau ada) dan pertimbangan UU PDP. Ini catatan teknis, bukan nasihat hukum.
- **Gesekan:** mode Managed kadang menampilkan kotak centang. Mode Invisible lebih mulus tapi tidak ada indikasi bagi pemain yang gagal; mulai dengan Managed.
- **Pembatas di memori:** tidak dibagi antar instance. Cukup untuk satu container di VPS; kalau pindah ke Vercel serverless, pembatas perlu ke Postgres atau Redis.
- **Perangkat lama dan peramban yang memblokir skrip:** pemain tidak bisa membuat atau masuk room. Perlu pesan galat yang jelas, bukan layar kosong.
- **Satu orang, banyak cookie:** tidak teratasi oleh Turnstile. Kalau itu ancaman nyata (mis. ban pemain), butuh akun atau pembatasan per perangkat, di luar riset ini.
- **Keputusan untuk Anda:** (a) gerbang malas (disarankan) atau di setiap cookie baru; (b) Managed atau Invisible; (c) loader sendiri atau paket React.

## 7. Tasklist

### Fase 0: Persiapan (di luar kode)
- [ ] 0.1 Buat widget di dashboard Cloudflare: mode Managed, hostname produksi (`partyquest...`) dan `localhost`. Catat sitekey dan secret.
- [ ] 0.2 Simpan `TURNSTILE_SECRET_KEY` hanya di `.env.production` di VPS. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` boleh publik. Jangan jadikan build arg Docker untuk secret.
- [ ] 0.3 Putuskan tiga keputusan di bagian 6.

### Fase 1: Server
- [ ] 1.1 `src/lib/auth/turnstile.ts` (server-only): `verifyTurnstile({ token, action, remoteIp })` memanggil siteverify dengan batas waktu 10 dtk, menolak token kosong atau lebih dari 2048 karakter, memeriksa `success`, `action`, `hostname`, dan menerjemahkan `timeout-or-duplicate`. *Selesai bila:* hasil berupa `ok | invalid | unavailable`, tanpa melempar.
- [ ] 1.2 Konfigurasi: `TURNSTILE_SECRET_KEY`, `TURNSTILE_HOSTNAMES`, `TURNSTILE_ENFORCE` (`on` | `off`). Kunci kosong = gerbang mati di dev dan test, dengan peringatan log di production.
- [ ] 1.3 Token tamu `v2` dengan `verified-at`; `verifyGuestToken` menerima `v1` dan `v2`; helper `isHumanVerified(guest, now)`. *Selesai bila:* cookie `v1` lama tetap valid untuk aksi non-gerbang.
- [ ] 1.4 `POST /api/guest/verify`: wajib cookie tamu valid, memverifikasi token dengan `action` yang diminta, menerbitkan ulang cookie `v2`. Pembatas IP dan per tamu.
- [ ] 1.5 Gerbang di `POST /api/rooms` dan `POST /api/rooms/join`: `403 human_required` bila belum terverifikasi. Pesan galat berbahasa Indonesia.
- [ ] 1.6 Pembatas laju untuk `POST /api/rooms` (sekarang tidak ada).

### Fase 1b: Pengerasan terhadap bot (tidak bergantung Turnstile)
- [ ] 1b.1 Pembatas laju per IP untuk `POST /api/tv/link` (usulan 10 per menit) dan batas jumlah baris aktif di `tv_link_requests` (di dalam `create_tv_link`, supaya tidak bisa dilewati). *Selesai bila:* membanjiri endpoint ini tidak bisa menghabiskan ruang kode, dan ada tes.
- [ ] 1b.2 Pembatas per IP di `POST /api/rooms`, serta batas jumlah room aktif per tamu dan batas global room aktif (fungsi SQL), dengan pesan galat Indonesia.
- [ ] 1b.3 Batas koneksi SSE bersamaan per tamu dan per IP di `events/route.ts`; sambungan lama ditutup saat sambungan baru melewati batas.
- [ ] 1b.4 Nginx: `limit_req_zone` dan `limit_conn_zone` untuk `/api/` dan zona terpisah untuk SSE, `client_max_body_size` kecil, lalu perbarui `deploy/HOSTINGER.md` dan uji dengan `nginx -t`. Pastikan `proxy_buffering off` untuk SSE tidak berubah.
- [ ] 1b.5 Log terstruktur (satu baris JSON) untuk 429, `human_required`, kode room salah, dan SSE ditolak; tulis cara membacanya di dokumentasi deploy.
- [ ] 1b.6 Tinjau ulang pembatas di memori: catat batasannya dan tentukan titik pindah ke Postgres bila lebih dari satu instance.
- [ ] 1b.7 Uji beban kecil (skrip lokal, ratusan permintaan) terhadap `guest/session`, `rooms`, `tv/link`, dan `events` untuk membuktikan batas bekerja dan server tidak jatuh.

### Fase 2: Klien
- [ ] 2.1 Loader widget Turnstile (`explicit render`), komponen `HumanCheck` dengan status memuat/berhasil/gagal/kedaluwarsa dan tombol coba lagi.
- [ ] 2.2 Alur ulang di tempat pemanggil (`quick-join-room`, `room-lobby`, setup tiap game): tangkap `human_required`, tampilkan `HumanCheck`, kirim ke `/api/guest/verify`, ulangi aksi asli.
- [ ] 2.3 Perbarui CSP di `next.config.ts`: `challenges.cloudflare.com` di `script-src` dan `frame-src`; tambahkan `connect-src` hanya bila terbukti perlu.
- [ ] 2.4 Layar galat yang bisa dipahami bila widget tidak termuat (pemblokir skrip, jaringan).

### Fase 3: Pengujian
- [ ] 3.1 Vitest: pembungkus siteverify dengan `fetch` yang di-mock (sukses, `hostname` salah, `action` salah, duplikat, 500, timeout, token terlalu panjang).
- [ ] 3.2 Vitest: token `v2` (bolak-balik, `v1` tetap diterima, ubah-ubahan ditolak, kedaluwarsa).
- [ ] 3.3 Vitest: keputusan gerbang (belum terverifikasi, sudah, `TURNSTILE_ENFORCE=off`, kunci kosong).
- [ ] 3.4 Uji di browser dengan kunci uji resmi, lalu **satu kali dengan kunci asli** untuk memeriksa `hostname` dan `action`. Uji juga di HP, tema terang dan gelap, dan 320 px.
- [ ] 3.5 `tsc`, `eslint`, `vitest`, production build.

### Fase 4: Rilis dan operasi
- [ ] 4.1 Perbarui `.env.example`, `deploy/HOSTINGER.md`, `docs/ARCHITECTURE.md` (bagian keamanan multiplayer), README, dan `AGENTS.md`.
- [ ] 4.2 Deploy bertahap: kunci diisi, `TURNSTILE_ENFORCE=on`. Pantau galat `human_required` dan `unavailable` beberapa hari lewat log.
- [ ] 4.3 Tulis prosedur darurat: set `TURNSTILE_ENFORCE=off` lalu muat ulang container bila Cloudflare bermasalah.

### Fase 5: Opsional
- [ ] 5.1 Pembatas laju ke Postgres bila pindah ke serverless.
- [ ] 5.2 Pantau analitik Turnstile di dashboard Cloudflare untuk menyetel mode widget.
- [ ] 5.3 Pertimbangkan batas per perangkat atau akun bila farming cookie jadi masalah nyata.

## 8. Yang belum saya verifikasi

- Batas gabung room di SQL terbaru (batas buat room sudah saya cek di `202612050001`).
- Fitur host mengeluarkan anggota (A8) dan perilaku koneksi SSE di bawah beban.
- Nilai dan sintaks Nginx di bagian 5b; belum dicoba.

- Pernyataan bahwa Turnstile berjalan tanpa domain di-proxy Cloudflare, dan nama parameter tema/bahasa widget.
- Apakah `connect-src` perlu mencantumkan `challenges.cloudflare.com`.
- Perbandingan hCaptcha, reCAPTCHA, Altcha, dan proxy Cloudflare ditulis dari pengetahuan umum.
- Tidak ada percobaan nyata ke Cloudflare dari sesi ini (tanpa kunci).
