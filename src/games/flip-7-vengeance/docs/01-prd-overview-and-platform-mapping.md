# 01 — Ringkasan Produk & Pemetaan Reuse (PRD §1–2)

Sumber: PRD §1 (Ringkasan Produk & Prinsip Pengembangan) dan §2 (Pemetaan Modul Reusable), disalin apa adanya. Status valid/tidaknya tiap baris reuse ada di `README.md` §2–3; bagian ini hanya menyalin klaim aslinya.

## 1. Ringkasan produk

* **Nama Game:** Flip 7: Vengeance *(adaptasi digital resmi Flip 7: With a Vengeance)*
* **Platform Host:** PartyQuest — Second-Screen Party Game (Shared TV Display + Mobile Browser Controller).
* **Kapasitas Pemain:** 2–12 Pemain (optimal 4–8 pemain; PRD asal 2–8, dinaikkan 25 Desember 2026, sama dengan Board Game Arena).
* **Prinsip utama eksekusi (PRD):**
  1. 100% existing tech stack: Next.js, TypeScript, PostgreSQL, real-time sync existing, Docker. Tanpa library/layanan eksternal baru.
  2. Maximum module reusability dari Nine Lives dan game PartyQuest lain.
  3. Functional-first, UI polish last: aturan 108 kartu, state machine, resolusi aksi, dan sinkronisasi TV–HP harus 100% akurat dulu; polish visual di fase paling akhir.

## 2. Pemetaan modul reusable (PRD §2, apa adanya)

| Komponen / Fitur | Sumber Modul Existing (klaim PRD) | Strategi Reuse & Adaptasi (klaim PRD) |
| :--- | :--- | :--- |
| Room & Lobby Engine | Core PartyQuest Lobby | Reuse penuh: pembuatan room, kode 4-digit, daftar pemain masuk/keluar, kesiapan pemain, transisi `LOBBY -> PLAYING -> GAME_OVER`. |
| QR Join & Reconnect Flow | PartyQuest Join System | Reuse penuh: QR responsif di TV, token sesi di browser HP, pemulihan state otomatis saat refresh/reconnect. |
| Host & Tier-3 Controls | Nine Lives UI Architecture | Reuse pola & handler: tombol aturan singkat di navigasi tersier, kontrol Ulang Game/Bubarkan Room khusus Host. |
| Card Component Primitives | Nine Lives Card UI | Extend ringan: struktur dasar komponen kartu (face-up, face-down, badge nilai, varian warna) disesuaikan tipe kartu Flip 7. |
| Shared TV & Mobile Shell | Nine Lives Dual-Screen | Reuse arsitektur, sederhanakan state: tidak perlu private hand karena semua kartu meja terbuka. |
| Audio & VO Dispatcher | PartyQuest Audio Engine | Reuse penuh (Fase Akhir): memanggil SFX & MP3 VO Bahasa Indonesia yang sudah ada pada event baru. |

> Catatan: "Kode 4-digit" di PRD tidak sesuai kode room platform saat ini (6 karakter alfanumerik, `src/lib/room-code.ts`); "PartyQuest Audio Engine" dan "VO Bahasa Indonesia" tidak ada sebagai modul tunggal — lihat koreksi di `README.md` §2–3.

## 3. Kelayakan di PartyQuest (hasil cek kode, bukan asumsi PRD)

| Kebutuhan PRD | Ada di platform? | Catatan |
| --- | --- | --- |
| 2–12 pemain per room | **Ada, tanpa migrasi baru** | `min_players`/`max_players` sudah kolom per-room sejak `202612050001_nine_lives_platform.sql`; Nine Lives sudah pakai 2–8. |
| State publik (semua kartu terbuka) + state rahasia kosong | Ada (pola `OnlineGameServer`, state privat opsional) | Lebih sederhana dari Nine Lives/Werewolf karena tidak ada tangan rahasia. |
| TV read-only shared screen | Ada (`publicView`, pairing TV) | TV wajib menurut PRD; opsional menurut pola platform — F1 di README §5. |
| Giliran terkunci saat menunggu pilihan target | Ada secara konsep (`PENDING_*` sudah dipakai Nine Lives untuk `SUPER_STEAL_SELECT`) | Flip 7 punya lebih banyak sub-fase pending (`PENDING_TARGET_PLAYER`, `PENDING_TARGET_CARD`, `PENDING_BRUTAL_FLIP7_CHOICE`) — pola sama, state lebih banyak. |
| Scoreboard lintas ronde sampai target skor | Ada (`roundPoints`) tetapi beda bentuk: Flip 7 butuh total skor kumulatif per pemain sampai target 150/200/250, bukan hanya poin per ronde yang dijumlah generik. | Perlu disimpan di `publicState` milik Flip 7 sendiri (total skor), `roundPoints` tetap dipakai untuk scoreboard lobi platform. |
| Audio SFX untuk event kartu | Tidak ada "Audio Engine" platform; tiap game bikin sendiri | Nine Lives sudah punya pola (`ui/sfx.ts`) yang bisa ditiru persis; 2 berkas audio sudah dipinjam (README §4). |
