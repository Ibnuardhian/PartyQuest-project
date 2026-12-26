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
      "Setiap kartu aksi atau kombo yang dimainkan membuka jendela Nope (Defuse tidak bisa di-Nope). Siapa pun boleh membatalkannya, dan Nope bisa dibalas Nope.",
      "Kalau waktu giliran habis, kartu ditarik otomatis. Kartu di tanganmu tidak pernah dibuang otomatis.",
    ],
  },
  {
    id: "kombo",
    title: "Kombo",
    items: [
      "2 kartu kembar: pilih satu kartu tertutup dari tangan lawan (punggung Godcat berbeda).",
      "3 kartu kembar: sebut satu nama kartu; kalau lawan punya, kartu itu jadi milikmu.",
      "5 kartu berbeda: ambil satu kartu pilihanmu dari tumpukan buang.",
    ],
  },
  {
    id: "imploding",
    title: "Paket Imploding",
    items: [
      "Paket tambahan yang dinyalakan host, untuk edisi Original (jadi 2-6 pemain) atau Party Pack. Tiap pemain hanya dapat satu Defuse dan tidak ada Defuse di tumpukan.",
      "Satu Imploding Cat menggantikan satu Exploding Cat (dengan 2 pemain: keduanya dipakai).",
      "Tarikan pertama Imploding Cat tidak menggugurkan: kamu menyelipkannya lagi secara terbuka di posisi rahasia. Saat terbuka di paling atas tumpukan, semua melihatnya.",
      "Menarik Imploding Cat yang terbuka berarti gugur, tanpa Defuse dan tanpa Nope.",
      "Reverse membalik arah giliran dan mengakhiri satu giliran. Dengan 2 pemain sama seperti Skip.",
    ],
  },
  { id: "kartu", title: "Daftar kartu", labeled: true, items: CARD_TYPES.map((type) => `${CARDS[type].name}: ${CARDS[type].description}`) },
];
