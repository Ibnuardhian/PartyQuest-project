/**
 * Undercover "Cara Bermain": one source for the setup page's rules sheet. It restates the engine's rules
 * (`engine.ts`, docs/ARCHITECTURE.md "Game Rules"); change both together.
 */
import type { RuleSection } from "@/components/ui/rules-sheet";

export const QUICK_RULES: readonly string[] = [
  "Setiap pemain melihat kata rahasianya sendiri. Hampir semua memegang kata yang sama, Undercover memegang kata yang mirip.",
  "Beri petunjuk lisan tentang katamu tanpa menyebut katanya.",
  "Diskusikan, lalu voting siapa yang memegang kata lain. Pemain dengan suara terbanyak tereliminasi.",
  "Civilian menang kalau semua Undercover dan Mr. White tersingkir. Undercover menang kalau jumlahnya menyamai Civilian.",
];

export const RULE_SECTIONS: readonly RuleSection[] = [
  {
    id: "peran",
    title: "Tiga Peran",
    labeled: true,
    items: [
      "Civilian: memegang kata yang sama dengan sebagian besar pemain. Cari siapa yang kata atau petunjuknya janggal.",
      "Undercover: memegang kata yang mirip tetapi berbeda, dan tidak tahu kalau katanya berbeda. Dengarkan petunjuk orang lain dan berbaurlah.",
      "Mr. White: tidak memegang kata apa pun (opsional, host yang mengaktifkannya). Tebak kata dari petunjuk orang lain dan jangan sampai ketahuan.",
    ],
  },
  {
    id: "persiapan",
    title: "Persiapan",
    ordered: true,
    items: [
      "Mainkan bersama 3 sampai 12 pemain. Pilih kategori kata, jumlah Undercover, dan apakah Mr. White ikut.",
      "Aplikasi memilih satu pasangan kata secara acak dan membagikan peran secara acak.",
      "Setiap pemain melihat kartunya sendiri. Kartu hanya menampilkan kata, tanpa nama peran, jadi Undercover tidak tahu bahwa dirinya Undercover. Kartu Mr. White bertuliskan bahwa ia Mr. White.",
    ],
  },
  {
    id: "satu-hp",
    title: "Main dengan Satu HP",
    ordered: true,
    items: [
      "HP diserahkan bergiliran. Setiap pemain membuka kartunya, menghafal kata, lalu menutupnya sebelum menyerahkan HP.",
      "Petunjuk, diskusi, dan voting dilakukan langsung secara lisan. Satu ronde petunjuk punya timer paling lama 3 menit.",
      "Setelah sepakat, pilih nama pemain yang tereliminasi di aplikasi lalu tekan konfirmasi. Aplikasi tidak menyimpan petunjuk maupun voting.",
    ],
  },
  {
    id: "online",
    title: "Main di Online Room",
    ordered: true,
    items: [
      "Setiap pemain bergabung dari HP-nya sendiri dan melihat kartunya di HP itu. Tombol Lihat kata saya bisa dibuka kapan saja.",
      "Petunjuk tetap diucapkan langsung, tanpa giliran. Satu ronde punya satu waktu petunjuk yang sama di semua HP, 1, 3, atau 5 menit sesuai pilihan host (awalnya 3 menit).",
      "Pemain bisa meminta voting lebih awal. Kalau lebih dari separuh pemain yang masih hidup meminta, voting langsung dibuka. Host juga bisa membuka voting kapan saja.",
      "Saat waktu habis, voting terbuka dengan sendirinya. Setiap pemain yang masih hidup memilih satu nama di HP-nya.",
    ],
  },
  {
    id: "voting",
    title: "Voting dan Seri",
    items: [
      "Pemain dengan suara terbanyak tereliminasi dan perannya tetap rahasia sampai permainan selesai.",
      "Kalau suara terbanyak seri, voting diulang sekali hanya di antara pemain yang seri.",
      "Kalau masih seri, tidak ada yang tereliminasi dan permainan lanjut ke ronde petunjuk berikutnya.",
    ],
  },
  {
    id: "mr-white",
    title: "Tebakan Mr. White",
    items: [
      "Mr. White yang tereliminasi mendapat satu kesempatan menebak kata Civilian. Kalau benar, Mr. White langsung menang.",
    ],
  },
  {
    id: "menang",
    title: "Siapa yang Menang?",
    labeled: true,
    items: [
      "Civilian: menang kalau semua Undercover dan Mr. White sudah tereliminasi.",
      "Undercover: menang kalau jumlah Undercover yang masih hidup sama dengan atau lebih banyak dari Civilian yang masih hidup. Mr. White tidak dihitung sebagai Undercover.",
      "Mr. White: menang kalau tebakannya benar, atau kalau Undercover sudah habis dan Civilian yang tersisa tidak lebih banyak dari Mr. White (misalnya satu lawan satu).",
    ],
  },
  {
    id: "skor",
    title: "Skor di Online Room",
    items: [
      "Room menyimpan skor sampai room ditutup: setiap Civilian yang menang mendapat +1, setiap Undercover yang menang +2, dan Mr. White yang menang +3.",
      "Setelah permainan selesai, semua pemain kembali ke lobi untuk main lagi dengan kata baru.",
    ],
  },
];
