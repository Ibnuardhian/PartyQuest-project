/**
 * Werewolf (Hybrid Classic) "Cara Bermain": one source for the setup page's rules sheet. It restates the Classic
 * engine (`engine/classic/engine.ts`, `resolve.ts`) and `roles.ts`; change them together.
 */
import type { RuleSection } from "@/components/ui/rules-sheet";

export const QUICK_RULES: readonly string[] = [
  "Setiap pemain mendapat role rahasia di HP-nya. Werewolf bersembunyi di antara warga desa.",
  "Saat malam, narator memanggil role satu per satu. Werewolf memilih mangsa, role warga memakai kemampuannya.",
  "Saat siang, semua berdiskusi lalu voting siapa yang dieksekusi.",
  "Warga menang kalau semua Werewolf tersingkir. Werewolf menang kalau jumlahnya menyamai sisa pemain.",
];

export const RULE_SECTIONS: readonly RuleSection[] = [
  {
    id: "persiapan",
    title: "Persiapan",
    ordered: true,
    items: [
      "Mainkan bersama 5 sampai 16 pemain, masing-masing dengan HP sendiri. Tidak ada yang perlu jadi moderator: narator suara berbunyi dari HP host atau dari TV kalau ada.",
      "Host mengatur komposisi role di lobi, atau memakai komposisi otomatis yang menyesuaikan jumlah pemain.",
      "Setiap pemain membuka role-nya di HP dan menekan Siap. Permainan dimulai setelah semua siap.",
    ],
  },
  {
    id: "role",
    title: "Role Dasar",
    labeled: true,
    items: [
      "Werewolf: setiap malam bangun bersama sesama Werewolf dan memilih satu mangsa. Siang hari berbaur agar tidak ketahuan.",
      "Villager: tidak punya kemampuan malam. Senjatanya diskusi dan voting.",
      "Seer: setiap malam menerawang satu pemain untuk tahu apakah ia Werewolf atau bukan.",
      "Guardian Angel: setiap malam melindungi satu pemain dari serangan Werewolf, tetapi tidak boleh orang yang sama dua malam berturut-turut.",
      "Hunter: saat tereliminasi, entah dimangsa atau dieksekusi, langsung menembak satu pemain lain untuk ikut tersingkir.",
      "Mason: pada malam pertama saling melihat siapa sesama Mason.",
      "Disease: kalau dimangsa Werewolf, Werewolf tertular dan tidak bisa berburu pada malam berikutnya.",
      "Apprentice Seer: tidak melakukan apa pun selama Seer hidup. Setelah Seer tersingkir, ia mewarisi kemampuan menerawang.",
    ],
  },
  {
    id: "malam",
    title: "Malam",
    ordered: true,
    items: [
      "Semua HP menggelap. Narator memanggil setiap role yang ada di permainan satu per satu, dan tiap giliran punya waktu yang sama (awalnya 15 detik, host bisa mengatur 10 sampai 30 detik).",
      "Giliran sebuah role tetap berjalan walaupun pemegangnya sudah tersingkir, jadi lamanya malam tidak membocorkan siapa yang masih hidup.",
      "Pemain yang sedang tidak dipanggil mengetuk mini-game di layar yang sama, jadi gerak jari tidak membocorkan role siapa pun.",
      "Pada malam pertama Werewolf hanya saling mengenal dan belum memangsa, kecuali host mengizinkan Werewolf berburu sejak malam pertama.",
    ],
  },
  {
    id: "siang",
    title: "Siang: Diskusi dan Voting",
    ordered: true,
    items: [
      "Pagi hari narator mengumumkan siapa yang tersingkir semalam.",
      "Semua pemain yang masih hidup berdiskusi. Waktunya 3 menit, atau sampai 10 menit sesuai pengaturan host. Kalau lebih dari separuh pemain yang hidup meminta voting, voting langsung dibuka.",
      "Setiap pemain yang hidup memilih satu nama atau abstain. Selama voting berjalan, layar hanya menunjukkan siapa yang sudah memilih. Semua pilihan baru dibuka bersamaan setelah voting selesai.",
      "Pemain dengan suara terbanyak dieksekusi.",
    ],
  },
  {
    id: "seri",
    title: "Kalau Voting Seri",
    items: [
      "Pemain yang seri mendapat waktu membela diri, sepanjang waktu diskusi siang.",
      "Voting diulang hanya di antara pemain yang seri.",
      "Kalau masih seri, tidak ada yang dieksekusi dan permainan lanjut ke malam berikutnya.",
    ],
  },
  {
    id: "tersingkir",
    title: "Pemain yang Tersingkir",
    items: [
      "Pemain yang tersingkir tidak lagi ikut beraksi di malam hari maupun voting. Host menentukan di lobi apakah mereka tetap tidak tahu role orang lain atau bisa melihat semua role sebagai penonton.",
    ],
  },
  {
    id: "menang",
    title: "Siapa yang Menang?",
    labeled: true,
    items: [
      "Warga desa: menang kalau semua Werewolf sudah tersingkir.",
      "Werewolf: menang kalau jumlah Werewolf yang masih hidup sama dengan atau lebih banyak dari pemain lain yang masih hidup.",
    ],
  },
  {
    id: "lanjutan",
    title: "Mode Lanjutan",
    items: [
      "Host bisa menyalakan mode lanjutan di lobi untuk menambah role bertwist, seperti Tanner, Cupid, dan Witch. Beberapa role ini punya cara menang sendiri, yang dijelaskan di kartu role masing-masing.",
    ],
  },
];
