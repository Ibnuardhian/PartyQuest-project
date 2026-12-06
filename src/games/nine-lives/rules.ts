/**
 * Aturan permainan ("Cara Bermain").
 * Satu sumber konten untuk modal TV, bottom sheet HP, dan Aturan Kilat.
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
      "Kumpulkan kartu poin sebanyak-banyaknya sampai permainan selesai! Jaga total nilai di meja agar tidak lebih dari 9. Kalau sampai 10 atau lebih, kamu MELEDAK! Hati-hati, pemain yang membuatmu meledak bisa mengambil kartu poinmu. Jadi, atur langkahmu dan buat lawan yang kena batunya!"
    ],
  },
  {
    id: "komposisi",
    title: "Komposisi Kartu",
    items: [
      `Total ada ${DECK_SIZE} kartu dalam satu permainan.`,
      `${EXPECTED_COMPOSITION.plain} kartu angka biasa: dari -2 sampai +7. Kartu minus justru menurunkan total meja!`,
      `${EXPECTED_COMPOSITION.superSteal} kartu SUPER STEAL (nilai +0 sampai +5, dan +8).`,
      `${EXPECTED_COMPOSITION.skip} kartu SKIP (nilai +1, +2, +3, +5, dan +6).`,
      `${EXPECTED_COMPOSITION.reverse} kartu REVERSE (nilai +0 sampai +4).`,
      `${EXPECTED_COMPOSITION.setTotal} kartu pengubah total: 4 kartu SET TO 0 dan 4 kartu SET TO 9.`
    ],
  },
  {
    id: "persiapan",
    title: "Persiapan Sebelum Main",
    ordered: true,
    items: [
      "Semua 91 kartu akan dikocok secara otomatis oleh sistem.",
      "Setiap pemain mendapat 4 kartu di HP masing-masing. Kartu ini hanya bisa dilihat oleh pemiliknya, jadi jangan kasih intip lawan!",
      "Setiap pemain juga mendapat 4 kartu sebagai modal awal di Tumpukan Poin.",
      "Sisa kartu ditaruh tertutup di tengah meja. Ini disebut Draw Pile (Kartu Tarik), tempat mengambil kartu baru.",
      "Permainan dimulai dengan total nilai meja 0."
    ],
  },
  {
    id: "giliran",
    title: "Cara Bermain & Giliran",
    ordered: true,
    items: [
      "Buang 1 kartu: pilih satu kartu dari tanganmu, lalu mainkan ke Tumpukan Buangan.",
      "Hitung total: nilai meja akan otomatis berubah sesuai angka atau efek kartu yang kamu mainkan.",
      "Total masih 9 atau kurang? AMAN! Ambil 1 kartu baru dari Draw Pile (Kartu Tarik), lalu giliran lanjut ke pemain berikutnya.",
      "Total menjadi 10 atau lebih? WADUH, MELEDAK! Kamu terkena hukuman rampasan.",
      "Setiap pemain punya waktu bermain sendiri, seperti jam catur. Waktu hanya berjalan saat giliranmu. Kalau waktunya habis, sistem otomatis memainkan kartu bernilai paling rendah yang aman dimainkan."
    ],
  },
  {
    id: "meledak",
    title: "MELEDAK! Saatnya Rampas Poin",
    ordered: true,
    items: [
      "Pemain yang terakhir bermain kartu sebelum kamu akan mengambil 4 kartu dari Tumpukan Poin milikmu. Kalau kartumu kurang dari 4, ambil semuanya!",
      "Bukan cuma itu, pemain tersebut juga mendapatkan seluruh kartu di Tumpukan Buangan, termasuk kartu yang membuatmu MELEDAK.",
      "Setelah itu, total meja kembali ke 0. Kamu tetap mendapat 1 kartu pengganti dari Draw Pile (Kartu Tarik), selama kartu masih tersedia, lalu kamu menjadi pemain pertama di babak berikutnya."
    ],
  },
  {
    id: "kartu-khusus",
    title: "Kenali Kartu Spesial",
    items: [
      "REVERSE: nilai kartu tetap ditambahkan ke total meja, tapi arah giliran langsung berbalik. Yang tadinya main setelahmu, sekarang bisa jadi main sebelumnya!",
      "SKIP: nilai kartu ditambahkan ke total meja, lalu satu pemain berikutnya di-skip. Kalau hanya ada 2 pemain, giliran langsung kembali kepadamu.",
      "SET TO 0: langsung reset total meja menjadi 0, berapa pun nilai sebelumnya.",
      "SET TO 9: langsung ubah total meja menjadi 9. Pemain berikutnya harus ekstra hati-hati, karena sedikit saja salah langkah bisa MELEDAK!",
      "SUPER STEAL: nilai kartu ditambahkan ke total meja dan mengaktifkan Super Steal Alert. Kalau pemain berikutnya langsung MELEDAK, kamu boleh memilih satu lawan yang punya kartu poin (lihat bagian di bawah) untuk dirampas hingga 9 kartu poinnya, ditambah seluruh Tumpukan Buangan. Kamu punya waktu 10 detik untuk memilih. Tapi kalau pemain berikutnya berhasil selamat, efek Super Steal langsung hangus!"
    ],
  },
  {
    id: "super-steal",
    title: "Super Steal: Pilih Siapa yang Dirampas",
    items: [
      "Saat Super Steal berhasil, kamu bebas memilih lawan mana saja yang punya kartu poin. Bisa pemain yang MELEDAK, bisa juga pemain lain di meja. Jadi kalau ada 2 lawan atau lebih yang punya poin, kamu yang menentukan korbannya!",
      "Kamu tidak bisa memilih dirimu sendiri, dan pemain yang Tumpukan Poin-nya kosong tidak muncul di daftar pilihan.",
      "Kamu punya waktu 10 detik untuk memilih. Kalau waktunya habis, sistem otomatis memilih lawan dengan kartu poin terbanyak. Kalau ada yang sama banyak, dipilih secara acak.",
      "Kalau semua lawan tidak punya kartu poin, tidak ada yang dirampas. Kamu tetap mendapat seluruh Tumpukan Buangan."
    ],
  },
  {
    id: "akhir",
    title: "Kapan Permainan Berakhir?",
    ordered: true,
    items: [
      "Kalau Draw Pile (Kartu Tarik) sudah habis, pemain tidak perlu mengambil kartu baru lagi.",
      "Permainan berakhir ketika ada pemain yang MELEDAK (rampasan diselesaikan terlebih dahulu), atau ada pemain yang berhasil menghabiskan semua kartu di tangannya tanpa MELEDAK.",
      "Pemain dengan kartu paling banyak di Tumpukan Poin menjadi PEMENANG! Kalau jumlah kartunya sama, berarti kalian Juara Bersama!"
    ],
  },
];

/** Aturan Kilat (30 Detik) untuk bottom sheet di halaman bergabung. */
export const QUICK_RULES: readonly string[] = [
  "Mainkan 1 kartu setiap giliran. Jaga total meja jangan sampai lebih dari 9!",
  "Total mencapai 10 atau lebih? MELEDAK! Pemain yang terakhir main kartu bisa merampas poinmu.",
  "Ada kartu spesial: Reverse, Skip, Set to 0, Set to 9, dan Super Steal.",
  "Kartu poin terbanyak saat permainan berakhir adalah PEMENANG!"
];