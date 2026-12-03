# 01 — Ringkasan Produk, Kapasitas, dan Alur Sesi

Sumber: PRD §1–2 dan §5 (alur masuk), disesuaikan dengan PartyQuest.

## 1. Visi dan nilai utama

Adaptasi digital *second-screen* dari kartu taktis Nine Lives. Pemain berlomba mengumpulkan kartu poin terbanyak dengan menjaga total meja tidak melebihi **9**, sambil memancing pemain lain **MELEDAK (> 9)**.

1. **Hitung otomatis.** Total meja (`-2` s/d `9`) dihitung server, termasuk kartu negatif dan pengubah total (`SET KE 0`, `SET KE 9`).
2. **Mode Ketegangan.** Layar bersama menampilkan sisa Draw Pile, posisi urutan kartu ("Kartu ke-X dari Y"), jumlah Discard Pile, dan skor tanpa membocorkan kartu apa yang sudah keluar.
3. **Putih cerah dan colorful.** Mudah dibaca dari jauh, nuansa pesta keluarga.
4. **Tanpa aset berat.** Seluruh kartu dirender dengan CSS/SVG berbahasa Indonesia; tidak ada gambar kartu.

## 2. Kapasitas pemain

- Didukung: **2–8 pemain** per room. Optimal: **3–6**.
- Kartu awal tiap pemain: **8** (4 tangan tertutup + 4 Tumpukan Poin).
- Sisa Draw Pile menyesuaikan jumlah pemain:

| Pemain | Terbagi awal | Sisa Draw Pile | Estimasi durasi |
| :---: | :---: | :---: | :---: |
| 2 | 16 | 75 | 15–20 menit |
| 3 | 24 | 67 | 12–18 menit |
| 4 | 32 | 59 | 12–18 menit |
| 5 | 40 | 51 | 15–20 menit |
| 6 | 48 | 43 | 15–22 menit |
| 7 | 56 | 35 | 15–25 menit |
| 8 | 64 | 27 | 15–25 menit |

- Mode Cepat untuk 2 pemain **ditunda dari MVP** (keputusan K5): hanya dek standar 91 kartu.
- Minimal 2 pemain diputuskan (K1). Constraint DB saat ini (3–16) harus diubah per game: lihat `04` §6.

## 3. Alur sesi di PartyQuest

Nine Lives berjalan **online** di Online Room (tiap pemain memegang HP sendiri). Tidak ada mode pass-and-play pada MVP, karena tangan pemain harus rahasia.

1. **Katalog.** Kartu game (`GameCatalogCard`) dengan aksi buat room. Tidak ada tombol "Mainkan" sebelum game benar-benar siap.
2. **Buat room.** Host membuat room; kode room platform (6 karakter). Host memilih waktu bermain per pemain (bawaan 3 menit).
3. **Lobi.** QR dan kode room tampil di TV (jika dipasangkan) dan di HP Host. Pemain masuk lewat QR atau kolom kode di katalog. Nama pemain dan warna kartu dipilih di lobi.
4. **Mulai.** Host menekan mulai bila minimal 2 pemain sudah siap.
5. **Permainan.** Giliran per pemain dengan jam catur: jam hanya berjalan di giliran pemain itu dan berhenti saat ia memainkan kartu. Babak baru setiap ada yang meledak.
6. **Selesai.** Klasemen akhir dan Juara Bersama bila seri. Tombol main lagi mengembalikan room ke lobi (aturan rematch platform).

**TV opsional (K7).** Dengan TV, perangkat bersama menampilkan papan dan memutar suara. Tanpa TV, setiap HP bisa membuka **panel setengah layar** untuk melihat keadaan meja (lihat `03` §3), dan pemutar efek suara adalah HP Host. Ini mengikuti pola Werewolf.

## 4. Kelayakan di PartyQuest

| Kebutuhan PRD | Ada di platform | Kekurangan |
| --- | --- | --- |
| Room, tamu, kehadiran | Ada | Minimal pemain 2 (constraint 3–16) |
| State rahasia per pemain | Ada (`player_private_state`) | — |
| Pairing TV read-only | Ada | — |
| Timer berbasis server | Ada (deadline publik, `advance`) | Jam catur per pemain (sisa waktu per pemain) |
| Pilihan warna pemain | Belum ada | 8 warna per room (lihat `03` §1.4) |
| Scoreboard room | Ada (`roundPoints`) | Aturan poin (K7) |
| Efek suara | Ada pola narrator | SFX baru, bukan narasi |
