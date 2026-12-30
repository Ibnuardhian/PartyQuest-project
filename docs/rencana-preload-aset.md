# Tasklist: muat aset di awal untuk semua pemain (preload)

Status: dikerjakan 30 Des 2026 (`GameModule.assets`, `src/lib/asset-preload.ts`; TV tidak ditahan). Bagian di bawah adalah rencana awalnya. Untuk dikerjakan agen lain. Tujuan: sebelum ronde mulai, gambar, suara, dan font game sudah ada di setiap perangkat, supaya tidak ada gambar kosong atau kartu yang muncul terlambat.

## 1. Kondisi sekarang (dari kode `main`)

- `GameModule.preload?(): void` (`src/games/types.ts`) dipanggil lobi lewat `useEffect(() => game?.preload?.(), [game])` (`src/components/lobby/room-lobby.tsx`, sekitar baris 282). Sifatnya **tembak-lalu-lupa**: tidak ada progres, tidak ada jaminan selesai, pemain bisa menekan Siap dan mulai sebelum aset tiba.
- Hanya dua game yang punya `preload`:
  - Exploding Cat: `preloadCardArt` (`ui/card.tsx`) membuat `new Image()` untuk tiap kartu dan 13 gambar bom. Tidak memuat suara dan font.
  - Flip 7: `preloadAssets` (`ui/sfx.ts`) mengambil 9 suara dan satu font.
- Nine Lives, Werewolf, Undercover tidak punya `preload`. Nine Lives punya 14 suara (`ui/sfx.ts`, `SFX_KEYS`) dan font Nunito; Werewolf font Pirata One.
- Ukuran aset di `public/`: kartu Exploding Cat 65 berkas (1,9 MB), suara Exploding Cat 4 (176 KB), Nine Lives 14 (272 KB), Flip 7 9 (172 KB), font 11 berkas (284 KB), suara Werewolf 12 MB (terlalu besar untuk dimuat di awal).
- TV memanggil preload sendiri (`exploding-cat/ui/tv-stage.tsx`, `flip-7-vengeance/ui/tv-stage.tsx`).
- Font game dideklarasikan di CSS game (`@font-face`), jadi `document.fonts.load` bergantung pada CSS yang sudah termuat. Memuat berkas `.woff2` lewat `fetch` lebih andal.

## 2. Rancangan yang disarankan

1. **Manifest per game.** Tambah `GameModule.assets?(): AssetManifest` dengan `{ images?, audio?, fonts? }` berisi URL. `preload` lama tetap (untuk menghangatkan dekode suara).
2. **Pemuat di platform** `src/lib/asset-preload.ts` (tanpa pengetahuan game): `preloadAssets(manifest, onProgress, { timeoutMs })`.
   - Gambar: `new Image()` lalu `decode()`. Suara dan font: `fetch(url, { cache: "force-cache" })`.
   - Satu permintaan per URL selama halaman hidup (peta `inFlight`), jadi lobi, TV, dan game tidak mengambil berkas yang sama dua kali.
   - **Tidak pernah menolak.** Berkas gagal dihitung selesai dan dicatat di `failed`, karena layar sudah punya cadangan (nada sintetis, font sistem). Batas total 20 detik; yang masih menggantung dihitung gagal.
3. **Gerbang di lobi.** Hook `useAssetPreload(game)` mengembalikan `{ done, total, ready, failed }`. Selama belum `ready`:
   - tombol pemain "SIAP" nonaktif dengan label "MEMUAT ASET 12/30";
   - tombol host "MULAI PERMAINAN" ikut menunggu aset host sendiri.
   Karena host baru bisa mulai setelah semua pemain menekan Siap, **semua perangkat sudah memuat aset saat ronde dimulai**, tanpa perubahan database atau API.
4. **Gagal terbuka.** Setelah batas waktu atau bila ada berkas gagal, tombol aktif lagi dan satu baris kecil berkata "Sebagian aset belum termuat, permainan tetap bisa dimulai". Aset tidak boleh mengunci room.
5. **Bukan semua media.** Suara Werewolf (12 MB) dan paket suara lain yang besar tidak masuk manifest.

## 3. Tasklist

### Fase 1: Inti
- [ ] 1.1 Buat `src/lib/asset-preload.ts` sesuai rancangan (tipe `AssetManifest`, `AssetProgress`, `preloadAssets`, peta `inFlight`, batas waktu, tidak pernah menolak). *Selesai bila:* tipe lolos `tsc` strict, tanpa `any`.
- [ ] 1.2 Tes Vitest `src/lib/asset-preload.test.ts` dengan pemuat palsu: URL unik, progres sampai total, berkas gagal tetap selesai dan tercatat, batas waktu menandai yang menggantung gagal, manifest kosong langsung selesai, URL yang sama tidak dimuat dua kali.
- [ ] 1.3 Tambah `assets?(): AssetManifest` di `src/games/types.ts` dengan komentar tujuannya.

### Fase 2: Manifest tiap game
- [ ] 2.1 Exploding Cat: ekspor `cardArtUrls()` dari `ui/card.tsx` (65 gambar: tiap `CardType` dan 13 `bomb-N`), tambahkan suara `draw.mp3`, `explode.mp3`, `shuffle.mp3`, `win.m4a` dan font `space-grotesk-latin-var.woff2`, `inter-latin-var.woff2`.
- [ ] 2.2 Nine Lives: 14 suara dari `SFX_KEYS` (`/audio/nine-lives/sfx/<key>.mp3`) dan `/fonts/nunito-latin-var.woff2`. Ekspor daftar URL dari `ui/sfx.ts` supaya tidak ada daftar ganda.
- [ ] 2.3 Flip 7: 9 suara dari `SFX_KEYS` dan `/fonts/barlow-condensed-800-latin.woff2`. Daftar URL diekspor dari `ui/sfx.ts`.
- [ ] 2.4 Werewolf: hanya `/fonts/pirata-one-latin.woff2`. Catat di komentar bahwa suara pengisi suara sengaja tidak dimuat awal (12 MB).
- [ ] 2.5 Undercover: periksa apakah ada gambar atau font yang bergantung; bila tidak ada, jangan tambah manifest.
- [ ] 2.6 Tes: tiap manifest hanya berisi berkas yang benar-benar ada di `public/` (cek `fs.existsSync`), mengikuti pola `site-icons.test.ts`. Ini mencegah URL salah ketik yang diam-diam gagal.

### Fase 3: Lobi
- [ ] 3.1 Hook `src/components/lobby/use-asset-preload.ts` (klien): jalankan `preloadAssets` sekali per game, perbarui `{ done, total, ready, failed }`, tahan terhadap StrictMode (jangan mulai ulang dari nol), tangani unmount.
- [ ] 3.2 `room-lobby.tsx`: pakai hook; nonaktifkan "SIAP" dan "MULAI PERMAINAN" sampai `ready`, label "MEMUAT ASET n/m", baris peringatan bila ada yang gagal. Tetap panggil `game.preload?.()`. Tombol "BATAL SIAP" tidak boleh terkunci.
- [ ] 3.3 Pastikan semua tema game (Nine Lives, Werewolf, Undercover, Flip 7, Exploding Cat) tetap terbaca untuk tombol nonaktif dan baris progres, terang dan gelap, lebar 320 px.
- [ ] 3.4 Pemain yang bergabung ke room yang sedang berjalan, atau kembali ke lobi setelah ronde: aset sudah ada di cache, jadi `ready` harus langsung benar tanpa kedipan label.

### Fase 4: TV dan halaman lain
- [ ] 4.1 TV (Exploding Cat, Flip 7, Nine Lives, Werewolf): pakai manifest yang sama di `TvWaitingLobby` atau halaman TV, tampilkan `LoadingScreen` yang sudah ada sampai selesai atau batas waktu. TV tidak punya tombol Siap, jadi cukup menahan layar pertama.
- [ ] 4.2 Ganti pemanggilan `preloadCardArt` di `tv-stage.tsx` dengan pemuat bersama, supaya tidak ada pemuatan ganda.
- [ ] 4.3 Pass-and-Play Undercover tidak diubah (tanpa aset berat).

### Fase 5: Pengujian dan dokumen
- [ ] 5.1 Uji di browser (Playwright yang sudah ada di lingkungan): lobi menampilkan progres, SIAP aktif setelah selesai; blokir satu berkas (route 404) dan pastikan tombol tetap aktif dengan peringatan; throttle jaringan lambat dan pastikan batas 20 detik bekerja.
- [ ] 5.2 Uji di perangkat nyata (HP di jaringan seluler dan peramban TV) bila mungkin; catat hasil, jangan klaim lulus tanpa menjalankan.
- [ ] 5.3 `tsc`, `eslint`, `vitest`, dan `next build` lulus.
- [ ] 5.4 Perbarui `AGENTS.md` dan `docs/ARCHITECTURE.md` (kontrak `GameModule.assets`, aturan gagal terbuka, apa yang sengaja tidak dimuat) dan `STATUS.md`.

## 4. Hal yang perlu diputuskan pemilik produk
- Apakah "SIAP" benar-benar ditahan sampai aset selesai (disarankan), atau hanya menampilkan progres tanpa mengunci.
- Batas waktu 20 detik dan apakah perlu tombol "Lewati" manual.
- Apakah suara Werewolf sebaiknya dimuat bertahap setelah ronde dimulai (di luar tasklist ini).

## 5. Belum diverifikasi
- Ukuran dan jumlah berkas dihitung dari `public/` saat ini; belum diukur waktu muat di jaringan seluler.
- Perilaku `Image.decode()` dan `fetch` cache di peramban TV belum dicoba.
