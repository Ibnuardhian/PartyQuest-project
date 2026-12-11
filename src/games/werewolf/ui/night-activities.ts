export interface NightActivity {
  id: string;
  label: string;
  steps: readonly string[];
}

const ACTIVITY = {
  telur: { id: 'telur', label: 'Masak Telur', steps: ['Nyalakan kompor', 'Tuang minyak', 'Pecahkan telur', 'Tabur garam', 'Angkat telur'] },
  sapi: { id: 'sapi', label: 'Panggang Sapi', steps: ['Siapkan bara', 'Oles bumbu', 'Taruh daging', 'Balik daging', 'Angkat matang'] },
  ayam: { id: 'ayam', label: 'Goreng Ayam', steps: ['Panaskan minyak', 'Bumbui ayam', 'Goreng ayam', 'Tiriskan minyak', 'Sajikan ayam'] },
  teh: { id: 'teh', label: 'Seduh Teh', steps: ['Rebus air', 'Masukkan teh', 'Tuang air', 'Tambah gula', 'Aduk teh'] },
  rumah: { id: 'rumah', label: 'Kunci Rumah', steps: ['Cek pintu', 'Pasang palang', 'Tutup jendela', 'Kunci gembok', 'Matikan lampu'] },
  kapak: { id: 'kapak', label: 'Asah Kapak', steps: ['Ambil batu', 'Basahi batu', 'Gosok kapak', 'Cek tajam', 'Simpan kapak'] },
  lilin: { id: 'lilin', label: 'Rawat Lilin', steps: ['Ambil korek', 'Nyalakan sumbu', 'Halangi angin', 'Bersihkan lilin', 'Taruh meja'] },
  gudang: { id: 'gudang', label: 'Rapikan Gudang', steps: ['Angkat karung', 'Tumpuk karung', 'Sapu lantai', 'Tutup terpal', 'Gembok pintu'] },
  herbal: { id: 'herbal', label: 'Racik Herbal', steps: ['Petik daun', 'Tumbuk halus', 'Campur air', 'Saring ampas', 'Tuang botol'] },
  kandang: { id: 'kandang', label: 'Cek Kandang', steps: ['Hitung domba', 'Isi minum', 'Tambah jerami', 'Cek pagar', 'Tutup gerbang'] },
  kayu: { id: 'kayu', label: 'Belah Kayu', steps: ['Ambil kayu', 'Taruh balok', 'Ayunkan kapak', 'Tumpuk kayu', 'Bawa masuk'] },
  sumur: { id: 'sumur', label: 'Tutup Sumur', steps: ['Tarik ember', 'Gulung tali', 'Pasang tutup', 'Kunci kait', 'Cek sekitar'] },
  roti: { id: 'roti', label: 'Bakar Roti', steps: ['Uleni adonan', 'Bentuk bulat', 'Masuk tungku', 'Tunggu matang', 'Angkat roti'] },
  gandum: { id: 'gandum', label: 'Giling Gandum', steps: ['Tuang biji', 'Putar batu', 'Tampung tepung', 'Ayak halus', 'Isi karung'] },
  jubah: { id: 'jubah', label: 'Jahit Jubah', steps: ['Ambil jarum', 'Masuk benang', 'Jahit robekan', 'Potong benang', 'Lipat jubah'] },
  pagar: { id: 'pagar', label: 'Periksa Pagar', steps: ['Ambil palu', 'Siapkan paku', 'Pukul paku', 'Cek tiang', 'Kunci gerbang'] },
} satisfies Record<string, NightActivity>;

export const NIGHT_ACTIVITIES: readonly NightActivity[] = Object.values(ACTIVITY);

export const NIGHT_ACTIVITY_PRESETS = {
  3: {
    kemungkinan1: [ACTIVITY.telur, ACTIVITY.teh],
    kemungkinan2: [ACTIVITY.rumah, ACTIVITY.lilin],
  },
  4: {
    kemungkinan1: [ACTIVITY.telur, ACTIVITY.ayam, ACTIVITY.teh],
    kemungkinan2: [ACTIVITY.rumah, ACTIVITY.kapak, ACTIVITY.lilin],
  },
  5: {
    kemungkinan1: [ACTIVITY.telur, ACTIVITY.sapi, ACTIVITY.ayam, ACTIVITY.teh],
    kemungkinan2: [ACTIVITY.rumah, ACTIVITY.kapak, ACTIVITY.lilin, ACTIVITY.kandang],
  },
  6: {
    kemungkinan1: [ACTIVITY.telur, ACTIVITY.sapi, ACTIVITY.ayam, ACTIVITY.teh, ACTIVITY.roti],
    kemungkinan2: [ACTIVITY.rumah, ACTIVITY.kapak, ACTIVITY.lilin, ACTIVITY.gudang, ACTIVITY.kandang],
  },
  7: {
    kemungkinan1: [ACTIVITY.telur, ACTIVITY.sapi, ACTIVITY.ayam, ACTIVITY.teh, ACTIVITY.roti, ACTIVITY.herbal],
    kemungkinan2: [ACTIVITY.rumah, ACTIVITY.kapak, ACTIVITY.lilin, ACTIVITY.gudang, ACTIVITY.kandang, ACTIVITY.kayu],
  },
  8: {
    kemungkinan1: [ACTIVITY.telur, ACTIVITY.sapi, ACTIVITY.ayam, ACTIVITY.teh, ACTIVITY.roti, ACTIVITY.herbal, ACTIVITY.gandum, ACTIVITY.jubah],
    kemungkinan2: [ACTIVITY.rumah, ACTIVITY.kapak, ACTIVITY.lilin, ACTIVITY.gudang, ACTIVITY.kandang, ACTIVITY.kayu, ACTIVITY.sumur, ACTIVITY.pagar],
  },
} as const;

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

export function nightActivityPresetSize(playerCount: number): keyof typeof NIGHT_ACTIVITY_PRESETS {
  return Math.min(8, Math.max(3, playerCount)) as keyof typeof NIGHT_ACTIVITY_PRESETS;
}

export function nightActivityOptionCount(playerCount: number): number {
  return NIGHT_ACTIVITY_PRESETS[nightActivityPresetSize(playerCount)].kemungkinan1.length;
}

export function nightActivityGridSize(playerCount: number, stepCount: number): number {
  return Math.max(nightActivityOptionCount(playerCount), stepCount);
}

/** Each roster seat receives a different shuffled preset menu, synchronized across devices for that menu round. */
export function sampleNightActivities(playerCount: number, playerIndex: number, nightNumber: number, round: number): NightActivity[] {
  const presetSize = nightActivityPresetSize(playerCount);
  const seed = nightNumber * 100_003 + round * 10_007 + playerCount;
  const basePossibility = seededRandom(seed)() < 0.5 ? 0 : 1;
  const possibility = ((playerIndex + basePossibility + round) % 2 + 2) % 2;
  const preset = NIGHT_ACTIVITY_PRESETS[presetSize];
  const activities = possibility === 0 ? preset.kemungkinan1 : preset.kemungkinan2;
  const shuffled = shuffle(activities, seededRandom(seed + possibility * 7919));
  const possibilityOrdinal = Math.floor((playerIndex + basePossibility + round) / 2);
  const offset = possibilityOrdinal % shuffled.length;
  return [...shuffled.slice(offset), ...shuffled.slice(0, offset)];
}

export function shuffleNightActivitySteps(steps: readonly string[], random: () => number): string[] {
  return shuffle(steps, random);
}

export function advanceActivityStep(nextStep: number, tappedStep: number, totalSteps: number) {
  if (tappedStep !== nextStep) return { nextStep, complete: false };
  return { nextStep: nextStep + 1, complete: tappedStep === totalSteps };
}
