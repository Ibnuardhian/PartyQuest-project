/**
 * In-app rules ("Cara Bermain") from docs/02 §2 (TASK-1.3), structured so the TV modal, the phone bottom
 * sheet, and the 30-second quick rules can render the same content. The modal component is task 4.6.
 */
export interface RuleSection {
  id: string;
  title: string;
  /** Paragraphs or list items, in order. */
  items: readonly string[];
  ordered?: boolean;
}

export const RULE_SECTIONS: readonly RuleSection[] = [
  {
    id: "tujuan",
    title: "Tujuan Permainan",
    items: ["Kumpulkan kartu terbanyak di Tumpukan Poin hingga akhir permainan! Hindari membuat total nilai di meja melebihi angka 9 (MELEDAK!), dan paksa lawanmu meledak agar kamu bisa merampas kartu poin mereka."],
  },
  {
    id: "persiapan",
    title: "Persiapan",
    ordered: true,
    items: [
      "Sistem mengocok seluruh 91 kartu.",
      "Setiap pemain menerima 4 kartu tertutup di layar HP masing-masing (rahasia).",
      "Setiap pemain juga mendapatkan 4 kartu sebagai Tumpukan Poin Awal.",
      "Sisa kartu diletakkan tertutup di tengah meja sebagai Tumpukan Tarik (Draw Pile).",
      "Total nilai meja dimulai dari angka 0.",
    ],
  },
  {
    id: "giliran",
    title: "Alur Giliran",
    ordered: true,
    items: [
      "Buang 1 kartu: pilih dan mainkan 1 kartu dari tanganmu ke Tumpukan Buangan (Discard Pile).",
      "Hitung total: total nilai meja otomatis berubah sesuai nilai atau efek kartu yang kamu mainkan.",
      "Total masih 9 atau kurang? Kamu AMAN. Kamu menarik 1 kartu baru, lalu giliran berpindah.",
      "Total lebih dari 9 (10 ke atas)? Kamu MELEDAK!",
      "Setiap pemain punya jam sendiri seperti catur. Jam hanya berjalan di giliranmu. Jika habis, kartu terendahmu yang aman dimainkan otomatis.",
    ],
  },
  {
    id: "meledak",
    title: "Meledak & Rampas Poin",
    ordered: true,
    items: [
      "Pemain yang terakhir memainkan kartu sebelum kamu merampas 4 kartu dari Tumpukan Poinmu (jika kurang dari 4, semua yang tersisa).",
      "Ia juga mengambil seluruh Tumpukan Buangan, termasuk kartu yang membuatmu meledak.",
      "Total meja kembali ke 0. Kamu tetap menarik 1 kartu pengganti (jika Tumpukan Tarik masih ada) dan menjadi pembuka babak baru.",
    ],
  },
  {
    id: "kartu-khusus",
    title: "Kartu Khusus",
    items: [
      "PUTAR BALIK: tambahkan nilainya ke total meja, lalu arah giliran berbalik.",
      "LEWATI: tambahkan nilainya ke total meja, lalu giliran 1 pemain berikutnya dilewati. Dengan 2 pemain, giliran langsung kembali kepadamu.",
      "SET KE 0: total meja langsung menjadi 0.",
      "SET KE 9: total meja langsung menjadi 9. Pemain berikutnya berada di posisi kritis!",
      "RAMPAS 9: tambahkan nilainya ke total meja dan aktifkan Siaga Rampas 9. Jika pemain berikutnya langsung meledak, kamu memilih 1 lawan dan merampas hingga 9 kartu poinnya ditambah seluruh Tumpukan Buangan (10 detik untuk memilih). Jika pemain berikutnya selamat, efeknya hangus.",
    ],
  },
  {
    id: "akhir",
    title: "Akhir Permainan",
    ordered: true,
    items: [
      "Saat Tumpukan Tarik habis, pemain tidak lagi menarik kartu baru.",
      "Permainan berakhir saat ada pemain MELEDAK (rampasan dijalankan dulu) atau seorang pemain menghabiskan kartu terakhirnya dengan aman.",
      "Pemenang: pemain dengan kartu terbanyak di Tumpukan Poin. Jika sama banyak, mereka Juara Bersama.",
    ],
  },
];

/** "Aturan Kilat (30 Detik)" for the join screen bottom sheet. */
export const QUICK_RULES: readonly string[] = [
  "Buang 1 kartu tiap giliran. Total meja tidak boleh lebih dari 9.",
  "Yang membuat total 10 ke atas MELEDAK, dan kartu poinnya dirampas.",
  "Kartu khusus: Putar Balik, Lewati, Set ke 0/9, dan Rampas 9.",
  "Kartu terbanyak di Tumpukan Poin saat permainan berakhir menang.",
];
