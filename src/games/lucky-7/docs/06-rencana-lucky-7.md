# Rencana: Lucky 7 (induk) dengan mode Klasik dan Vengeance

Status: Fase 0 dan 1 dikerjakan; Fase 2 dan 3 belum.

Penamaan: `lucky-7` adalah game induk (dan branch dasarnya); `lucky-7-v` adalah mode Vengeance (branch kerjanya bercabang dari `lucky-7`). Di aplikasi hanya ada satu game, `lucky-7`, dengan pengaturan `mode`.

## Tahap 1: ganti nama (tanpa mengubah aturan)
- Folder `src/games/flip-7-vengeance/` menjadi `src/games/lucky-7/`; `game_key`, slug, rute, `/dev`, suara (`public/audio/`), ikon, logo, dan script `sfx:generate:flip7`.
- Migrasi baru: izinkan `lucky-7`, pindahkan room lama `flip-7-vengeance` ke `lucky-7` dengan `settings.mode = "vengeance"`. Migrasi lama tidak diubah.
- Rute lama `/games/flip-7-vengeance` (dan `/tv`) dialihkan ke rute baru.
- Teks yang terlihat: "Flip 7" menjadi "Lucky 7" (judul, bonus, cap, pop-up, aturan, kata kunci pencarian). Logo dan ikon dibuat ulang.
- Cek: tes game, seluruh tes, tsc, lint, build, satu ronde di `/dev`.

## Tahap 2: mode Klasik
- Pengaturan `mode: "classic" | "vengeance"`; Brutal Mode hanya untuk Vengeance.
- Dek 94 kartu: angka 0 (1 lembar) dan 1-12 (sebanyak nilainya) = 79; +2, +4, +6, +8, +10, x2 = 6; Freeze, Flip Three, Second Chance masing-masing 3 = 9.
- Aturan: angka kembar = BUST; 7 angka berbeda = bonus +15 dan ronde selesai; x2 menggandakan jumlah angka sebelum kartu plus; boleh STAY selama memegang kartu; target 200.
- Freeze: sasaran menyimpan skor dan keluar dari ronde. Flip Three: sasaran menarik 3 kartu; Freeze/Flip Three yang muncul diselesaikan sesudahnya. Second Chance: membatalkan satu BUST; hanya boleh pegang satu, kelebihannya diberikan ke pemain aktif lain atau dibuang.
- Aturan di atas ditulis dari ingatan: cocokkan dengan buku aturan resmi sebelum coding.
- Kode: dek, aturan, dan mesin terpisah per mode; adapter, meja, animasi, dan TV dipakai bersama. Bot, kartu, suara, lembar aturan, landing, dan skenario `/dev` mendapat versi Klasik.

## Tasklist

### Fase 0: keputusan dan acuan
- [x] 0.1 Pastikan nama tampil mode ("Klasik", "Vengeance"), nama "Flip Three" dan "Flip Four", dan mode bawaan (usul: dipertahankan, Klasik).
- [x] 0.2 Cocokkan aturan Klasik di atas dengan buku aturan resmi; catat di `07-aturan-klasik.md`, termasuk kasus tepi (Second Chance di dalam Flip Three, tidak ada sasaran sah, dek habis).

### Fase 1: ganti nama (PR 1, branch `lucky-7`)
- [x] 1.1 Pindahkan `src/games/flip-7-vengeance/` ke `src/games/lucky-7/`; perbarui impor, `registry.ts`, `online-registry.ts`, `dev-games.ts`, `dev-benches.tsx`.
- [x] 1.2 Migrasi baru: izinkan `lucky-7`, pindahkan room lama dengan `settings.mode = "vengeance"`, cabut `flip-7-vengeance`.
- [x] 1.3 Rute `/games/lucky-7` dan `/tv`; alihkan rute lama.
- [x] 1.4 Pindahkan aset (`public/audio/`, ikon, manifest) dan script `sfx:generate:flip7`.
- [x] 1.5 Ganti teks "Flip 7" yang terlihat: judul, bonus, cap, pop-up, lembar aturan, landing, kata kunci pencarian.
- [x] 1.6 Buat ulang logo dan ikon (`docs/logo-lucky7/build.py`).
- [x] 1.7 Perbarui `AGENTS.md`, `README.md`, `STATUS.md`, dan dokumen game.
- [x] 1.8 Cek: seluruh tes, tsc, lint, build, migrasi pada database berisi room lama, satu ronde di `/dev`.
- [ ] 1.9 Review model lain, lalu merge setelah disetujui.

### Fase 2: fondasi dua mode (PR 2, branch `lucky-7-v`)
- [ ] 2.1 Pengaturan `mode` di `contract.ts`, `server/online.ts`, dan editor lobi; Brutal Mode hanya untuk Vengeance.
- [ ] 2.2 Pisahkan dek, aturan, dan mesin per mode; perilaku Vengeance tidak berubah (tes lama tetap lolos).

### Fase 3: mode Klasik
- [ ] 3.1 Dek 94 kartu dan tes komposisi.
- [ ] 3.2 Skor (x2, lalu kartu plus, bonus 15) dan tes.
- [ ] 3.3 Mesin: Freeze, Flip Three, Second Chance, dan tes konservasi 94 kartu.
- [ ] 3.4 Adapter: intent, data publik, auto-resolve pemain offline.
- [ ] 3.5 Bot Klasik.
- [ ] 3.6 UI HP dan TV: muka kartu, pilih sasaran, tanda Freeze dan Second Chance, animasi.
- [ ] 3.7 Suara, aturan singkat, landing, dan skenario `/dev`.
- [ ] 3.8 Cek: seluruh tes, tsc, lint, build, HP 320px dan TV di browser.
- [ ] 3.9 Dokumentasi, review model lain, lalu merge setelah disetujui.
