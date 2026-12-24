# Giliran pertama (`first-player.ts`)

Setiap ronde petunjuk memilih satu pemain yang bicara pertama. Modul hanya memilih `firstPlayerId`; urutan berikutnya mengikuti posisi duduk (searah jarum jam).

- Semua pemain satu room mendapat giliran pertama sekali sebelum ada yang mengulang, lintas game.
- Dengan 3 pemain atau lebih, orang yang sama tidak jalan pertama dua kali beruntun.
- Peran tidak dipertimbangkan, jadi Mr. White bisa jalan pertama.
- Pemain yang gilirannya terlewat karena tereliminasi didahulukan saat kembali.

## Pemakaian

- `selectFirstPlayer({ roomId, gameId, roundNumber, activePlayerIds, seed? })` mengembalikan `roomId`, `roundNumber`, `firstPlayerId`, `remainingPoolCount`, `seedUsed`. Panggilan ulang untuk `gameId` dan ronde yang sama memberi jawaban yang sama.
- `clearRoomOpenerState(roomId)` membuang riwayat room. Room yang diam 12 jam (masa hidup room) dibuang otomatis, karena penghapusan room di database tidak memberi tahu proses aplikasi.

## Batas

Riwayat ada di memori proses server (tab browser untuk Pass-and-Play, dicocokkan lewat nama). Restart atau deploy mengosongkannya, dan dua instance server tidak berbagi riwayat. Undian tetap acak; yang hilang hanya ingatan siapa yang sudah jalan. `seed` hanya untuk replay dan tes.
