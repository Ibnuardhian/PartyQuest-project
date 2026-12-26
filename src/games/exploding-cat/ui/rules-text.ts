import { CARDS, CARD_TYPES } from "../cards";
import type { RuleSection } from "@/components/ui/rules-sheet";

export const QUICK_RULES = [
  "Di giliranmu, mainkan kartu sebanyak yang kamu mau, lalu tarik satu kartu.",
  "Tarik Exploding Cat tanpa Defuse berarti gugur.",
  "Dengan Defuse, kamu selamat dan menyelipkan Exploding Cat lagi secara rahasia.",
  "Pemain terakhir yang bertahan menang.",
] as const;

export const RULE_SECTIONS: readonly RuleSection[] = [
  {
    id: "giliran",
    title: "Giliran dan reaksi",
    items: [
      "Kartu aksi dimainkan sebelum menarik. Menarik kartu mengakhiri giliran.",
      "Setiap kartu aksi atau kombo yang dimainkan membuka jendela Nope (Defuse tidak bisa di-Nope). Siapa pun boleh membatalkannya, dan Nope bisa dibalas Nope. Lama jendela 2, 3, 5, 7, atau 10 detik (diatur host, bawaan 5). Pemegang Nope bisa menekan Tidak; kalau semua pemegang sudah Tidak, aksinya langsung berjalan.",
      "Kalau waktu giliran habis, kartu ditarik otomatis. Kartu di tanganmu tidak pernah dibuang otomatis.",
      "Host bisa mengajak kembali ke lobi. Kalau lebih dari separuh pemain manusia setuju dalam 30 detik, ronde berakhir tanpa pemenang dan poin. Ajakan batal lebih awal oleh 1 penolakan (sampai 4 pemain manusia) atau 2 penolakan (5 atau lebih).",
    ],
  },
  {
    id: "kombo",
    title: "Kombo",
    items: [
      "2 kartu kembar: pilih satu kartu tertutup dari tangan lawan (punggung Godcat berbeda).",
      "2 kartu kembar boleh kartu apa saja. Kombo 3 dan 5 hanya memakai kartu kucing; Feral Cat dan Godcat bisa jadi pengganti.",
      "3 kartu kucing kembar: sebut satu nama kartu; kalau lawan punya, kartu itu jadi milikmu.",
      "5 kartu kucing berbeda: ambil satu kartu pilihanmu dari tumpukan buang.",
    ],
  },
  {
    id: "imploding",
    title: "Paket Imploding",
    items: [
      "Paket tambahan yang dinyalakan host, untuk edisi Original (jadi 2-6 pemain) atau Party Pack. Tiap pemain dapat satu Defuse, dan sisanya ada di tumpukan seperti biasa (Original paling banyak dua; dengan 6 pemain tidak tersisa).",
      "Satu Imploding Cat menggantikan satu Exploding Cat (dengan 2 pemain: keduanya dipakai).",
      "Tarikan pertama Imploding Cat tidak menggugurkan: kamu menyelipkannya lagi secara terbuka di posisi rahasia. Saat terbuka di paling atas tumpukan, semua melihatnya.",
      "Menarik Imploding Cat yang terbuka berarti gugur, tanpa Defuse dan tanpa Nope.",
      "Reverse membalik arah giliran dan mengakhiri satu giliran. Dengan 2 pemain sama seperti Skip.",
    ],
  },
  {
    id: "streaking",
    title: "Paket Streaking",
    items: [
      "Paket tambahan yang dinyalakan host, untuk Original atau Party Pack, boleh bersama Imploding. Jumlah Cat (Exploding dan Imploding) sama dengan jumlah pemain, dan dua Defuse sisa masuk tumpukan.",
      "Pemegang Streaking Cat menyimpan satu Exploding Cat yang ditariknya, diam-diam. Kalau Streaking Cat lepas dari tangan karena apa pun, Cat itu meledak.",
      "Menerima atau mencuri Exploding Cat dari tangan lain membuatmu meledak. Cat yang meledak dari tangan tidak mengakhiri giliran siapa pun.",
      "Mark: satu kartu lawan terlihat oleh semua sampai dimainkan, diberikan, atau dicuri.",
      "Curse of the Cat Butt: lawan memainkan kartu tertutup tanpa tahu isinya. Yang tidak bisa dimainkan hangus, Exploding Cat meledak. Kutukan hilang setelah berhasil menarik kartu.",
      "Menarik Exploding Cat saat terkutuk: buka kartu satu per satu sampai menemukan Defuse.",
      "Garbage Collection: semua pemain yang punya kartu menyetor satu secara rahasia bersamaan. Waktu habis berarti acak. Cat yang disimpan boleh disetor.",
      "Catomic Bomb mengakhiri satu giliran tanpa menarik. Imploding Cat tidak ikut dipindahkan.",
      "Pemain yang gugur membawa keluar satu Exploding Cat saja; Cat lain yang masih ia simpan dikocok kembali ke tumpukan.",
    ],
  },
  {
    id: "barking",
    title: "Paket Barking",
    items: [
      "Paket tambahan yang dinyalakan host, untuk Original atau Party Pack, boleh bersama paket lain. Enam kartu disisihkan sebagai Stash, dan semua Defuse sisa masuk tumpukan (dengan Streaking: dua).",
      "Barking Kitten: kalau pemain lain memegang pasangannya, ia langsung harus Defuse atau gugur. Kalau belum ada, kartumu menunggu terbuka di depanmu. Punya dua: pilih sasaran. Tidak bisa di-Nope dan giliranmu tidak berakhir. Pemilik kartu terbuka yang gugur membuangnya, sehingga pasangannya tidak berefek lagi.",
      "Personal Attack: kamu sendiri main tiga giliran.",
      "Bury: tarik kartu teratas, lihat, selipkan lagi di posisi rahasia. Exploding Cat yang diselipkan tidak meledak.",
      "Alter the Future Now boleh dimainkan kapan saja di luar aksi lain. Share the Future memperlihatkan susunanmu ke pemain berikutnya.",
      "Tower of Power: pakai mahkota. Selama Stash tersisa, pencurian terhadapmu mengambil kartu acak dari Stash. Stash hilang kalau kamu gugur.",
      "I'll Take That: kartu berikutnya yang ditarik lawan menjadi milikmu; Exploding Cat harus kamu jinakkan. Imploding Cat tidak bisa diserahkan.",
      "Potluck: semua pemain yang punya kartu menaruh satu di atas tumpukan, mengikuti arah giliran. Giliranmu berlanjut.",
    ],
  },
  { id: "kartu", title: "Daftar kartu", labeled: true, items: CARD_TYPES.map((type) => `${CARDS[type].name}: ${CARDS[type].description}`) },
];
