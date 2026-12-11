export interface NightActivity {
  id: string;
  label: string;
  steps: string[];
}

export const NIGHT_ACTIVITIES: NightActivity[] = [
  { id: 'telur', label: 'Masak Telur', steps: ['Nyalakan kompor', 'Tuang minyak', 'Pecahkan telur', 'Tabur garam', 'Angkat telur'] },
  { id: 'sapi', label: 'Panggang Sapi', steps: ['Siapkan bara', 'Oles bumbu', 'Taruh daging', 'Balik daging', 'Angkat matang'] },
  { id: 'ayam', label: 'Goreng Ayam', steps: ['Panaskan minyak', 'Bumbui ayam', 'Goreng ayam', 'Tiriskan minyak', 'Sajikan ayam'] },
  { id: 'teh', label: 'Seduh Teh', steps: ['Rebus air', 'Masukkan teh', 'Tuang air', 'Tambah gula', 'Aduk teh'] },
  { id: 'rumah', label: 'Kunci Rumah', steps: ['Cek pintu', 'Pasang palang', 'Tutup jendela', 'Kunci gembok', 'Matikan lampu'] },
  { id: 'kapak', label: 'Asah Kapak', steps: ['Ambil batu', 'Basahi batu', 'Gosok kapak', 'Cek tajam', 'Simpan kapak'] },
  { id: 'lilin', label: 'Rawat Lilin', steps: ['Ambil korek', 'Nyalakan sumbu', 'Halangi angin', 'Bersihkan lilin', 'Taruh meja'] },
  { id: 'gudang', label: 'Rapikan Gudang', steps: ['Angkat karung', 'Tumpuk karung', 'Sapu lantai', 'Tutup terpal', 'Gembok pintu'] },
  { id: 'herbal', label: 'Racik Herbal', steps: ['Petik daun', 'Tumbuk halus', 'Campur air', 'Saring ampas', 'Tuang botol'] },
  { id: 'kandang', label: 'Cek Kandang', steps: ['Hitung domba', 'Isi minum', 'Tambah jerami', 'Cek pagar', 'Tutup gerbang'] },
  { id: 'kayu', label: 'Belah Kayu', steps: ['Ambil kayu', 'Taruh balok', 'Ayunkan kapak', 'Tumpuk kayu', 'Bawa masuk'] },
  { id: 'sumur', label: 'Tutup Sumur', steps: ['Tarik ember', 'Gulung tali', 'Pasang tutup', 'Kunci kait', 'Cek sekitar'] },
];

/** Fisher-Yates shuffle that returns a copy and leaves the source array unchanged. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

function seededRandom(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function activityCombinations(count: number): NightActivity[][] {
  const combinations: NightActivity[][] = [];
  function visit(start: number, picked: NightActivity[]) {
    if (picked.length === count) {
      combinations.push(picked);
      return;
    }
    for (let index = start; index <= NIGHT_ACTIVITIES.length - (count - picked.length); index += 1) {
      visit(index + 1, [...picked, NIGHT_ACTIVITIES[index]!]);
    }
  }
  visit(0, []);
  return combinations;
}

/**
 * Gives each roster seat a distinct activity menu during the same night/refresh round. The shared seed keeps
 * each device in sync, while the seat offset assigns a different combination to every player.
 */
export function nightActivityOptionCount(playerCount: number): number {
  return Math.min(8, Math.max(2, playerCount - 1));
}

export function nightActivityGridSize(playerCount: number, stepCount: number): number {
  return Math.max(nightActivityOptionCount(playerCount), stepCount);
}

export function sampleNightActivities(playerCount: number, playerIndex: number, nightNumber: number, round: number): NightActivity[] {
  const count = nightActivityOptionCount(playerCount);
  const combinations = shuffle(activityCombinations(count), seededRandom(nightNumber * 100_003 + round * 10_007 + playerCount));
  const combinationIndex = ((round * playerCount + playerIndex) % combinations.length + combinations.length) % combinations.length;
  return combinations[combinationIndex]!;
}

export function shuffleNightActivitySteps(steps: readonly string[], random: () => number): string[] {
  return shuffle(steps, random);
}

export function advanceActivityStep(nextStep: number, tappedStep: number, totalSteps: number) {
  if (tappedStep !== nextStep) return { nextStep, complete: false };
  return { nextStep: nextStep + 1, complete: tappedStep === totalSteps };
}
