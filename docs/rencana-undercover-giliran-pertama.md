# Rencana: popup "siapa yang jalan pertama" (Undercover)

Status: **sudah dieksekusi, dengan perubahan**. Spek akhir pengguna hanya memilih pemain pertama dan menyimpan riwayat di memori server; lihat `src/games/undercover/docs/giliran-pertama.md`. Rencana awal di bawah disimpan sebagai catatan. Dibuat 24 Desember 2026 di branch `undercover-game` (sama dengan `main`, `3e67cd5`). Sumber: draft mesin acak dari pengguna.

## 1. Keadaan sekarang

- Aplikasi tidak menentukan siapa yang bicara pertama. Layar Pass-and-Play bahkan menulis "Aplikasi tidak merekam clue atau menentukan giliran".
- "Ronde" di Undercover adalah ronde petunjuk: ronde 1 setelah semua melihat kata, lalu ronde baru setelah voting.
- Popup pembuka ronde sudah ada di Online Room (kategori, waktu diskusi). Pass-and-Play tidak punya.
- `engine.ts` sudah punya Fisher-Yates (`shuffled`) dan angka acak aman tanpa modulo bias (`randomIndex`, rejection sampling).

## 2. Kajian draft

| Isi draft | Keputusan | Alasan |
|---|---|---|
| Fisher-Yates bebas modulo bias | Pakai yang sudah ada | Menulis ulang hanya menggandakan kode |
| Seeded PRNG + seed di hasil | Tidak dibuat | Hasil disimpan di state, jadi replay tinggal membacanya. Tes memakai `pick` yang disuntikkan, pola yang sudah dipakai `createInitialState`. Acak peran tidak boleh memakai seed yang terlihat pemain |
| Tiga mode (`fisher_yates`, `bag_rotation`, `constrained`) | Satu: bag tanpa pengembalian + tidak boleh dua kali beruntun | Gabungan ini sudah mencakup acak, pemerataan, dan anti kembar. Tidak ada layar untuk memilih mode |
| `createTurnOrderShuffler` dengan memori sendiri | Fungsi murni, riwayat disimpan di state game | Server tidak menyimpan objek antar request (dan bisa serverless) |
| Urutan lengkap semua pemain | Hanya pemain pertama, lalu "searah jarum jam" | Aplikasi tidak tahu posisi duduk; urutan acak membuat giliran loncat-loncat |
| Role-blind | Dipertahankan | Fungsi hanya menerima ID pemain hidup dan riwayat |
| 0 pemain, 1 pemain, keluar/masuk, tanpa `sort(random)` | Dipertahankan | |

Konsekuensi role-blind: Mr. White bisa terpilih jalan pertama, padahal ia tidak punya kata. Melarangnya justru membocorkan bahwa pemain pertama bukan Mr. White.

## 3. Desain

`src/games/undercover/starter.ts` (murni):

```ts
type StarterHistory = { used: string[]; lastId: string | null };
pickStarter(aliveIds, history, pick): { starterId: string; history: StarterHistory }
```

1. `aliveIds` kosong: error. Satu pemain: kembalikan dia.
2. Kandidat = pemain hidup yang belum ada di `used`. Kalau habis, `used` dikosongkan (siklus baru).
3. Jika pemain hidup 3 atau lebih, buang `lastId` dari kandidat (kalau masih menyisakan seseorang).
4. Pilih seragam dengan `pick`. Pemain yang keluar otomatis tidak terhitung; pemain baru otomatis jadi kandidat.

State: `PublicState.starter?: { playerId, round }` dan `starterHistory?`. Keduanya opsional supaya sesi lama tetap terbaca.

Titik pemanggilan: setiap masuk fase `clue` di ronde baru (selesai `confirm-reveal`, dua jalur di `resolveVotes`, tebakan Mr. White yang salah, `confirmOfflineElimination`). Satu helper, bukan salinan di tiap tempat.

`local-session.ts`: tambahkan kedua field ke skema zod. Tanpa itu field terbuang saat halaman di-refresh.

## 4. Popup

- Komponen `ui/starter-popup.tsx`, dipakai Online Room dan Pass-and-Play, gaya popup `uc-intro` yang sudah ada.
- Isi: "Yang jalan pertama: **Nama**", "Lanjut searah jarum jam". Di HP pemain yang terpilih: "Kamu jalan pertama!".
- Muncul saat ronde petunjuk dimulai, menutup sendiri setelah 3 detik atau lewat tombol. Tidak muncul lagi saat refresh (kunci `sessionStorage` per sesi dan ronde).
- Setelah popup hilang, baris "Mulai dari: Nama" tetap ada di layar petunjuk.
- `role="dialog"`, fokus ke tombol tutup, hormati `prefers-reduced-motion`. Timer tetap berjalan.
- Ganti kalimat "Aplikasi tidak ... menentukan giliran".

## 5. Keadilan antar game (perlu keputusan)

Satu game biasanya hanya 2–5 ronde, jadi bag di dalam satu game jarang selesai satu siklus. Supaya merata antar game di room yang sama:

- `createRound` menerima argumen ketiga opsional berisi public state game terakhir di room itu (`listFinishedSessions` sudah ada; tanpa migrasi). Ini perubahan kontrak platform kecil di `online-game.ts` dan `start-round.ts`.
- Pass-and-Play menyimpan riwayat di `sessionStorage`, dicocokkan lewat nama.
- `restart`/keluar room memulai riwayat baru.

## 6. Tes (Vitest)

- Hasil sama untuk `pick` berurutan yang sama.
- Ribuan pengambilan dengan PRNG tes: sebaran mendekati rata.
- Setiap siklus N pemain memberi tiap orang tepat satu kali.
- Tidak pernah sama dengan pemain sebelumnya (3 pemain atau lebih), termasuk di batas siklus.
- Pemain tereliminasi tidak pernah terpilih; pemain baru ikut; 0 dan 1 pemain.
- Engine: tiap ronde baru punya starter yang hidup; hasil tidak bergantung pada peran.
- `local-session`: field bertahan setelah simpan dan baca.
- View online memuat starter tanpa membocorkan peran atau kata.

## 7. Eksekusi

1. `graphify update .`
2. `starter.ts` + tes, lalu sambungan engine dan skema lokal (`implementer`).
3. Popup dan kedua layar (sesi utama), cek di browser 360px dan 1280px serta `/dev/undercover`.
4. Antar game, jika dipilih.
5. `test-runner`: Vitest, typecheck, lint, build. Lalu `reviewer`.
6. Dokumen: README aturan Undercover, `AGENTS.md`, `UI_STYLE_GUIDE.md`, `STATUS.md`.
7. Commit dan push hanya setelah diminta.
