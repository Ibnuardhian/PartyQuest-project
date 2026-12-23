# 03 — Tampilan TV/HP dan Desain Suara

Sumber: PRD §5 (arsitektur antarmuka, dua tahap: fungsional dulu lalu polish), disalin apa adanya dengan catatan adaptasi di kotak kutipan. Suara tidak ada di PRD sebagai spesifikasi rinci (hanya "Audio & VO Dispatcher" di §2); bagian audio di bawah disusun dari reuse Nine Lives yang nyata (lihat `README.md` §3).

## 1. Tahap fungsional (prioritas utama — playable core)

**Layar TV (16:9 shared board):**
- Grid responsif semua pemain sekaligus: `2×2` untuk 2–4 pemain, `3×2` untuk 5–6 pemain, `4×2` untuk 7–8 pemain.
- Tiap kotak pemain: nama, total skor, status (`ACTIVE`/`STAY`/`BUST`), daftar kartu angka terbuka (face-up), daftar Negative Modifier aktif, kalkulasi skor ronde sementara.
- Header: nomor ronde, target skor, badge `BRUTAL MODE` (jika aktif), sisa kartu deck, Last Action Banner (log aksi terakhir).

**Layar HP (100dvh pure controller):**
- Header status: nama pemain, status giliran, skor saat ini (`Total / Target`).
- Personal Mini-Card Strip: kartu milik pemain sendiri di ronde berjalan, skor ronde sementara, peringatan bila memegang The Zero atau Lucky 13.
- Zona aksi utama:
  - Tombol HIT dan STAY saat giliran aktif (STAY terkunci/disabled bila memegang The Zero).
  - Daftar tombol pemilih pemain target saat kartu Action/Negative Modifier aktif.
  - Pemilih kartu spesifik milik target untuk Steal/Swap/Discard (label `[RISIKO BUST]` bila kartu itu kembar dengan kartu milik pemain).
  - Pilihan `+15 Poin Sendiri` vs `-15 Poin Lawan` saat memicu Flip 7 di Brutal Mode.

> **Adaptasi:** kode room platform 6 karakter (bukan "4-digit" seperti disebut PRD §2). TV mengikuti pola `publicView` Werewolf/Nine Lives; apakah TV wajib atau opsional masih `[F1]` di `README.md` §5. Grid pemain, Last Action Banner, dan picker target dibangun baru (tidak ada komponen platform generik untuk ini); kerangka layar (shell TV/HP, pairing, tombol tersier Aturan/Ulang Game/Bubarkan Room) meniru `src/games/nine-lives/ui/{tv-stage,tv-lobby,online-game}.tsx`.

## 2. Tahap polish UI (fase paling akhir)

- Proporsi kartu poker `5:7` dan overlapping stack: kartu dasar TV `104×146px` (2–4 pemain), `80×112px` (5–8 pemain), overlap horizontal 38% (maksimal 7 slot kartu angka).
- Visual state meja: rotasi kartu paling kiri 90° untuk status STAY, animasi flip tertutup (face-down) untuk BUST, tucked badge modifier (`52×36px`) di sudut kanan atas kotak pemain.
- Ergonomi mobile: zona ibu jari `12%` header / `26%` mini-card strip / `62%` action zone, animasi transisi kartu, integrasi SFX/VO Bahasa Indonesia, audit visual selaras tema cerah PartyQuest.

## 3. Desain suara (disusun dari reuse nyata, bukan dari PRD)

PRD menyebut "Audio & VO Dispatcher ... reuse penuh" tetapi tidak merinci event suara seperti PRD Nine Lives aslinya pernah lakukan. Karena Flip 7 tidak punya giliran malam bernarasi (beda dari Werewolf), kebutuhannya adalah **SFX pendek**, bukan narator TTS. Pola yang ditiru: `src/games/nine-lives/ui/sfx.ts` (satu `SfxEngine` per game, baca `sfx-pack.json` miliknya, fallback sintesis Web Audio saat berkas MP3 belum ada) dan `src/games/nine-lives/ui/table-sounds.ts` (pemetaan perubahan state publik → daftar `Cue` bersuara, dimainkan hanya di "meja" — TV atau HP Host tanpa TV).

| Event Flip 7 | SFX | Sumber berkas |
| --- | --- | --- |
| HIT (kartu masuk baris pemain) | `draw` | `public/audio/flip-7-vengeance/sfx/draw.mp3` (sebelumnya disalin dari `card-draw.mp3` Nine Lives; sudah diganti dengan audio asli) |
| Kartu Action/Modifier dipasang ke meja | `play` | `public/audio/flip-7-vengeance/sfx/play.mp3` (sebelumnya disalin dari `card-play.mp3` Nine Lives; sudah diganti dengan audio asli) |
| STAY | `stay` | `public/audio/flip-7-vengeance/sfx/stay.mp3` |
| BUST | `bust` | `public/audio/flip-7-vengeance/sfx/bust.mp3` |
| Flip 7 / menang ronde | `flip7` | `public/audio/flip-7-vengeance/sfx/flip7.mp3` |
| Unlucky 7 (bersihkan baris) | `unlucky7` | `public/audio/flip-7-vengeance/sfx/unlucky7.mp3` |
| Steal / Swap selesai | `steal-swap` | `public/audio/flip-7-vengeance/sfx/steal-swap.mp3` |
| Giliran pemain / pilih target | `turn` | `public/audio/flip-7-vengeance/sfx/turn.mp3` |
| Brutal Strike (`-15` ke lawan) | `brutal-strike` | `public/audio/flip-7-vengeance/sfx/brutal-strike.mp3` |

Semua sembilan file di atas sudah digenerate dengan ElevenLabs Sound Effects lewat `sfx-pack.json` khusus Flip 7 (`src/games/flip-7-vengeance/sfx/sfx-pack.json`) dan skrip generator sendiri (`scripts/generate-flip-7-vengeance-sfx.mjs` → `npm run sfx:generate:flip7`, meniru pola `scripts/generate-nine-lives-sfx.mjs`, tidak dipanggil lintas game — setiap game tetap *self-contained* dengan skrip dan `package.json` key sendiri). File audionya sudah ada; `ui/sfx.ts`/`ui/table-sounds.ts` yang memutarnya masih pekerjaan Fase 3. Tidak ada VO/narator diperlukan untuk Flip 7.
