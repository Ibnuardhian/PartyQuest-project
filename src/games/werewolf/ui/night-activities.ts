/**
 * Flavor text for the Fake Tap grid (docs/03 §2.2): the grid itself (tile count, shuffle, stagger) never
 * changes, only the label on each tile. A bare number still works as a progress counter, but a short
 * cooking/chore step ("1. Nyalakan kompor") reads as something worth tapping through in order.
 */
export interface NightActivity {
  id: string;
  label: string;
  steps: string[];
}

export const NIGHT_ACTIVITIES: NightActivity[] = [
  { id: "telur", label: "Masak Telur", steps: ["Nyalakan kompor", "Tuang minyak", "Pecahkan telur", "Tabur garam", "Angkat telur"] },
  { id: "sapi", label: "Panggang Daging", steps: ["Siapkan bara", "Oles bumbu", "Taruh daging", "Balik daging", "Angkat matang"] },
  { id: "ayam", label: "Goreng Ayam", steps: ["Panaskan minyak", "Bumbui ayam", "Goreng ayam", "Tiriskan minyak", "Sajikan ayam"] },
  { id: "teh", label: "Seduh Teh", steps: ["Rebus air", "Masukkan teh", "Tuang air", "Tambah gula", "Aduk"] },
  { id: "rumah", label: "Kunci Rumah", steps: ["Cek pintu", "Pasang palang", "Tutup jendela", "Kunci gembok", "Matikan lampu"] },
  { id: "kapak", label: "Asah Kapak", steps: ["Ambil batu", "Basahi batu", "Gosok kapak", "Cek tajam", "Simpan kapak"] },
  { id: "lilin", label: "Rawat Lilin", steps: ["Ambil korek", "Nyalakan sumbu", "Halangi angin", "Bersihkan lilin", "Taruh meja"] },
  { id: "gudang", label: "Rapikan Gudang", steps: ["Angkat karung", "Tumpuk karung", "Sapu lantai", "Tutup terpal", "Gembok pintu"] },
  { id: "herbal", label: "Racik Herbal", steps: ["Petik daun", "Tumbuk halus", "Campur air", "Saring ampas", "Tuang botol"] },
  { id: "kandang", label: "Cek Kandang", steps: ["Hitung domba", "Isi minum", "Tambah jerami", "Cek pagar", "Tutup gerbang"] },
];

export function pickNightActivity(random: () => number): NightActivity {
  return NIGHT_ACTIVITIES[Math.floor(random() * NIGHT_ACTIVITIES.length)]!;
}

/** Assigns an activity by seat position (not chance): every player's own seat index is distinct by
    construction, so offsetting by it guarantees two players never land on the same activity at the same
    moment (seat count permitting - a lobby past `NIGHT_ACTIVITIES.length` seats wraps around and can repeat).
    `turn` shifts everyone together (the night number, so it also varies game to game and night to night; plus
    each player's own reshuffle round, so the same player doesn't repeat forever either) without disturbing
    that per-seat offset. */
export function pickNightActivityForSeat(seatIndex: number, turn: number): NightActivity {
  const index = ((seatIndex + turn) % NIGHT_ACTIVITIES.length + NIGHT_ACTIVITIES.length) % NIGHT_ACTIVITIES.length;
  return NIGHT_ACTIVITIES[index]!;
}
