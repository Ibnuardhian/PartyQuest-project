/** Indonesian sentences for the public log (`public.log`). An event holds nothing secret, so neither does its line. */

import { CARDS } from "./cards";
import type { LogEvent, Phase } from "./engine/engine";

const PHASE_LABEL: Record<Phase, string> = {
  turn: "giliran", target: "memilih sasaran", pending: "reaksi", pick: "mengambil kartu", favor: "memberi kartu", alter: "menyusun kartu", heck: "menaruh kartu",
  "duel-place": "meletakkan Godcat atau Devilcat", "duel-swap": "menukar Godcat dan Devilcat", defuse: "menjinakkan", reinsert: "menyelipkan", garbage: "menyetor kartu", bury: "menyelipkan kartu", dig: "menggali", revive: "menghidupkan pemain", "game-over": "selesai",
};

export function describeEvent(event: LogEvent, nameOf: (id: string) => string): string {
  const who = nameOf(event.playerId);
  const target = event.targetId ? nameOf(event.targetId) : "";
  const cards = event.cards?.map((type) => CARDS[type].name).join(" + ") ?? "";
  switch (event.kind) {
    case "play":
      return `${who} memainkan ${cards}${event.as ? ` sebagai ${CARDS[event.as].name}` : ""}${event.named ? `, meminta ${CARDS[event.named].name}` : ""}${target ? ` ke ${target}` : ""}.`;
    case "nope":
      return cards ? `${who} memainkan ${cards} sebagai Nope.` : `${who} memainkan Nope.`;
    case "cancelled":
      return `Aksi ${who} dibatalkan.`;
    case "timeout":
      return `Waktu ${who} habis (${PHASE_LABEL[event.phase!]}).`;
    case "auto-defuse":
      return `${cards || "Defuse"} ${who} dipakai otomatis.`;
    case "no-card":
      return `${who} tidak punya kartu yang diminta.`;
    case "give":
      return `${who} memberi satu kartu ke ${target}.`;
    case "take":
      if (!target) return `${who} mengambil ${cards} dari tumpukan buang.`;
      return `${who} mengambil ${cards || "satu kartu"} dari ${target}.`;
    case "draw":
      return `${who} menarik kartu.`;
    case "bomb":
      return `${who} menarik Exploding Cat!`;
    case "defuse":
      return `${who} menjinakkan dengan ${cards}.`;
    case "reinsert":
      return `${who} menyelipkan Exploding Cat kembali ke tumpukan.`;
    case "imploding":
      return `${who} menarik ${CARDS.imploding.name}! Kartu itu harus diselipkan lagi secara terbuka.`;
    case "reinsert-imploding":
      return `${who} menyelipkan ${CARDS.imploding.name} terbuka ke tumpukan.`;
    case "imploded":
      return `${who} menarik ${CARDS.imploding.name} yang terbuka!`;
    case "keep":
      return `${who} menyimpan kartu dari dasar tumpukan.`;
    case "put-top":
      return `${who} menaruh kartu dari dasar ke atas tumpukan.`;
    case "duel":
      return `Armageddon: ${who} mendapat Devilcat, ${target} mendapat Godcat.`;
    case "explode":
      return `Exploding Cat di tangan ${who} meledak!`;
    case "flip":
      return `${who} membuka ${cards} secara buta.`;
    case "mark":
      return `${who} menandai satu kartu ${target}.`;
    case "curse":
      return `${who} mengutuk ${target}: kartunya tertutup.`;
    case "lift":
      return `${who} bebas dari kutukan.`;
    case "shuffle":
      return "Tumpukan tarik dikocok.";
    case "garbage":
      return "Semua setoran Garbage Collection masuk ke tumpukan, lalu dikocok.";
    case "grave-robber":
      return "Satu kartu dari setiap pemain gugur (Grave Robber) masuk ke tumpukan, lalu dikocok.";
    case "catomic":
      return `${who} mengumpulkan ${event.count} Exploding Cat di atas tumpukan.`;
    case "cats-back":
      return `Exploding Cat yang masih disimpan ${who} dikocok kembali ke tumpukan.`;
    case "owes":
      return `${cards}: ${event.cards![0] === "reverse" ? "arah berbalik, " : ""}${who} masih berutang ${event.count} giliran.`;
    case "bark":
      return `Barking Kitten ${who} menunggu pasangannya.`;
    case "barked":
      return `Barking Kitten ${who} menemukan pasangannya: ${target} harus Defuse atau gugur!`;
    case "bury":
      return `${who} menyelipkan kartu kembali ke tumpukan.`;
    case "kitten-back":
      return `${who} menyelipkan ${CARDS.barking.name} kembali ke tumpukan.`;
    case "share":
      return `${who} memperlihatkan susunan kartu teratas ke ${target}.`;
    case "crown":
      return `${who} memakai mahkota Tower of Power.`;
    case "stash":
      return `${who} mengambil satu kartu dari Stash ${target}.`;
    case "take-that":
      return `I'll Take That: kartu yang ditarik ${target} menjadi milik ${who}.`;
    case "potluck":
      return "Semua setoran Potluck ditaruh di atas tumpukan.";
    case "revive":
      return `${who} menghidupkan ${target}.`;
    case "dig":
      return `${who} menggali lebih dalam: kartu teratas tetap di tumpukan.`;
    case "out":
      return `${who} gugur.`;
    case "win":
      return `${who} menang!`;
  }
}
