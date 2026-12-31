# Rencana: bot dan "I'll Take That" (PR #72)

Status: **disetujui dan dikerjakan**.

## 1. Tidak semua bot tahu triknya

- Tiap bot diundi sekali per ronde: tahu trik atau tidak. Caranya sama dengan undian "pura-pura mati" (`playsDead`): dari seed ronde dan id bot, jadi satu bot konsisten sepanjang ronde.
- Usulan peluang: **1 dari 2** bot tahu.
- Undian ini berlaku untuk semua penalaran trik, termasuk yang sudah ada sebelum PR #72:

| Situasi | Bot yang tahu | Bot yang tidak tahu |
|---|---|---|
| Terkena I'll Take That, Cat di atas dek | Langsung tarik (Cat pindah ke pemasang) | Berusaha kabur seperti biasa |
| Mau memasang I'll Take That | Tidak pada pemain yang bisa menarik Cat yang ia tahu | Pasang ke siapa saja |
| Menaruh Cat (jinakkan, Bury, Alter) saat jebakannya masih aktif | Taruh lebih dalam supaya tidak kembali | Taruh seperti biasa |

## 2. Perbaikan temuan review (hanya untuk bot yang tahu)

1. Setelah menyelipkan atau mengubur Cat sendiri, jangan pasang I'll Take That sampai dek dikocok (atau, bila hanya ada satu Cat, sampai Cat itu keluar).
2. Dua pemain tersisa: "satu kartu lebih dalam" masih tarikan bot sendiri, jadi masuk dua kartu lebih dalam. Berlaku juga bila urutan setelah pemain yang dijebak adalah bot.
3. Jangan pakai Catomic Bomb bila Cat akan kembali lewat jebakan sendiri.
4. Jangan Nope kartu pemain yang sedang dijebak bot ini (kecuali Imploding Cat di atas).

Komentar yang salah tempat di `bot.ts` ikut dipindah.

## 3. Alter the Future lalu Skip (berdasarkan peluang)

- Sekarang: bot menaruh kartu aman di atas, Cat tepat di bawahnya, lalu tarik. Skip disimpan.
- Tambahan: kadang bot **membiarkan Cat paling atas lalu memakai Skip**, sehingga pemain berikutnya langsung menariknya.
- Usulan peluang: **1 dari 3**, diundi setiap kali bot memakai Alter the Future. Berlaku untuk semua bot, tahu trik atau tidak.
- Syarat: giliran sendiri, hanya berutang 1 giliran, dan memegang Skip atau Super Skip.
- Bot yang tahu trik tidak melakukannya bila pemain berikutnya sedang dijebaknya, karena Cat akan kembali.

## File yang diubah

- `src/games/exploding-cat/bot.ts`
- `src/games/exploding-cat/bot.test.ts`
- `src/games/exploding-cat/docs/REQUIREMENTS.md`

## Cara membuktikan

- Tes: dari banyak seed, sebagian bot memakai trik dan sebagian tidak.
- Tes per perbaikan untuk 2 dan 3 pemain, termasuk arah terbalik dan giliran berutang lebih dari 1.
- Tes Alter: kadang Skip, kadang tarik; tidak pernah Skip ke pemain yang dijebaknya (bot yang tahu).
- Tiga tes PR #72 disesuaikan supaya memakai bot yang tahu trik.
- Tes Exploding Cat, type check, lint, lalu review model lain. Tidak di-merge sebelum disetujui.

## Di luar rencana ini

Temuan 5 (Skip/Attack terbuang saat Cat akan kembali juga) dan 6 (jarak tarikan kurang terhitung saat ada Attack).
