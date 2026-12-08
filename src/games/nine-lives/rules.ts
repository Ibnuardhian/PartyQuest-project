/**
 * Aturan permainan ("Cara Bermain").
 * Satu sumber konten untuk modal TV, bottom sheet HP, dan Aturan Kilat.
 * Istilah tetap di semua layar: Deck (kartu tarik), Pot (kartu buangan), Tumpukan Poin.
 */
import { DECK_SIZE, EXPECTED_COMPOSITION } from "@/games/nine-lives/deck";

export interface RuleSection {
  id: string;
  title: string;
  /** Berisi paragraf atau poin aturan sesuai urutan. */
  items: readonly string[];
  ordered?: boolean;
}

export const RULE_SECTIONS: readonly RuleSection[] = [
  {
    id: "tujuan",
    title: "Tujuan Permainan",
    items: [
      "Kumpulkan kartu poin sebanyak mungkin sampai permainan selesai. Setiap giliran kamu memainkan satu kartu, dan total di meja harus tetap 9 atau kurang. Kalau total menjadi 10 atau lebih, kamu meledak, dan pemain yang main tepat sebelum kamu mengambil kartu poinmu."
    ],
  },
  {
    id: "poin",
    title: "Apa Itu Poin?",
    items: [
      "Poin adalah jumlah kartu di Tumpukan Poin-mu. Satu kartu bernilai 1 poin, berapa pun angka atau warnanya.",
      "Setiap pemain mulai dengan 4 poin.",
      "Poin bertambah hanya lewat rampasan: saat lawan meledak, kartu hasil rampasan masuk ke Tumpukan Poin-mu. Poinmu berkurang kalau kamu yang meledak atau kena Rampas 9.",
      "Kartu di tanganmu tidak dihitung sebagai poin. Poin semua pemain terlihat di meja, sedangkan kartu tangan tetap rahasia."
    ],
  },
  {
    id: "komposisi",
    title: "Komposisi 91 Kartu",
    items: [
      `Satu permainan memakai ${DECK_SIZE} kartu.`,
      `${EXPECTED_COMPOSITION.plain} kartu angka biasa, dari -2 sampai +7. Kartu minus menurunkan total meja.`,
      `${EXPECTED_COMPOSITION.superSteal} kartu RAMPAS 9 (nilai +0 sampai +5, dan +8).`,
      `${EXPECTED_COMPOSITION.skip} kartu SKIP (nilai +1, +2, +3, +5, dan +6).`,
      `${EXPECTED_COMPOSITION.reverse} kartu REVERSE (nilai +0 sampai +4).`,
      `${EXPECTED_COMPOSITION.setTotal} kartu pengubah total: 4 kartu SET KE 0 dan 4 kartu SET KE 9.`
    ],
  },
  {
    id: "persiapan",
    title: "Persiapan Sebelum Main",
    ordered: true,
    items: [
      "Sistem mengocok ke-91 kartu secara otomatis.",
      "Setiap pemain menerima 4 kartu di HP-nya. Hanya pemilik yang bisa melihatnya, jadi tutup layarmu dari lawan.",
      "Setiap pemain juga menerima 4 kartu sebagai modal di Tumpukan Poin.",
      "Sisa kartu menjadi Deck, tempat mengambil kartu baru.",
      "Urutan duduk diacak di setiap permainan, jadi pemain pertama dan urutan giliran bisa berbeda tiap main.",
      "Total meja mulai dari 0."
    ],
  },
  {
    id: "giliran",
    title: "Cara Bermain & Giliran",
    ordered: true,
    items: [
      "Pilih satu kartu dari tanganmu dan buang ke Pot. Ketuk kartu untuk melihat hasilnya, lalu tekan tombol di bawah atau ketuk kartu yang sama sekali lagi.",
      "Total meja berubah sesuai angka atau efek kartu itu.",
      "Total masih 9 atau kurang: kamu aman. Ambil 1 kartu dari Deck, lalu giliran pindah ke pemain berikutnya.",
      "Total menjadi 10 atau lebih: kamu meledak dan terkena rampasan.",
      "Setiap pemain punya jam sendiri, seperti jam catur, yang hanya berjalan saat gilirannya (kecuali mode Santai, yang tanpa jam). Kalau waktumu habis, sistem memainkan kartu aman dengan nilai paling rendah."
    ],
  },
  {
    id: "meledak",
    title: "Meledak: Saatnya Rampas Poin",
    ordered: true,
    items: [
      "Pemain yang main tepat sebelum kamu mengambil 4 kartu dari Tumpukan Poin-mu. Kalau kartumu kurang dari 4, semuanya diambil.",
      "Pemain itu juga mengambil seluruh isi Pot, termasuk kartu yang membuatmu meledak.",
      "Total meja kembali ke 0. Kamu mengambil 1 kartu pengganti dari Deck selama Deck masih ada, lalu kamu yang mulai babak berikutnya."
    ],
  },
  {
    id: "kartu-khusus",
    title: "Daftar 5 Kartu Spesial",
    items: [
      "REVERSE: nilai kartu masuk ke total meja, lalu arah giliran berbalik. Pemain yang tadinya main setelahmu sekarang main sebelummu.",
      "SKIP: nilai kartu masuk ke total meja, lalu satu pemain berikutnya dilewati. Dalam permainan 2 orang, giliran kembali kepadamu.",
      "SET KE 0: total meja langsung menjadi 0, berapa pun sebelumnya.",
      "SET KE 9: total meja langsung menjadi 9. Pemain berikutnya hanya bisa aman dengan kartu bernilai 0 atau minus.",
      "RAMPAS 9: nilai kartu masuk ke total meja dan mengaktifkan Siaga Rampas 9. Kalau pemain berikutnya langsung meledak, kamu memilih satu lawan untuk dirampas hingga 9 kartu poinnya, ditambah seluruh isi Pot. Kalau pemain berikutnya selamat, efeknya hangus."
    ],
  },
  {
    id: "rampas-9",
    title: "Rampas 9: Pilih Siapa yang Dirampas",
    items: [
      "Saat Rampas 9 berhasil, kamu memilih lawan mana pun yang punya kartu poin. Targetnya tidak harus pemain yang meledak. Kalau ada dua lawan atau lebih yang punya poin, kamu yang menentukan korbannya.",
      "Kamu tidak bisa memilih dirimu sendiri. Pemain dengan Tumpukan Poin kosong tidak muncul di daftar.",
      "Waktu memilih 10 detik. Kalau habis, sistem memilih lawan dengan kartu poin terbanyak, dan kalau ada yang sama banyak, memilih acak di antara mereka.",
      "Kalau tidak ada lawan yang punya kartu poin, tidak ada yang dirampas. Kamu tetap mengambil seluruh isi Pot."
    ],
  },
  {
    id: "akhir",
    title: "Kapan Permainan Berakhir?",
    ordered: true,
    items: [
      "Setelah Deck habis, tidak ada lagi yang mengambil kartu baru.",
      "Setelah Deck habis, permainan berakhir saat ada pemain yang meledak (rampasannya diselesaikan dulu) atau saat ada pemain yang menghabiskan semua kartu di tangannya tanpa meledak.",
      "Pemenangnya pemain dengan kartu terbanyak di Tumpukan Poin. Kartu yang masih di tangan tidak dihitung. Kalau jumlahnya sama, mereka juara bersama.",
      "Di papan skor room, setiap pemenang, termasuk juara bersama, mendapat +1."
    ],
  },
];

/** Aturan Kilat (30 Detik) untuk bottom sheet di halaman bergabung. */
export const QUICK_RULES: readonly string[] = [
  "Mainkan 1 kartu tiap giliran dan jaga total meja di 9 atau kurang.",
  "Total 10 atau lebih berarti meledak: pemain sebelummu merampas 4 kartu poinmu dan seluruh isi Pot.",
  "Kartu spesial: REVERSE, SKIP, SET KE 0, SET KE 9, dan RAMPAS 9.",
  "Pemilik kartu terbanyak di Tumpukan Poin saat permainan berakhir menang."
];
