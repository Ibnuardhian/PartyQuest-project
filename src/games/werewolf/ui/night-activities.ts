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

export function sampleNightActivities(playerCount: number, random: () => number): NightActivity[] {
  const count = Math.min(8, Math.max(2, playerCount - 1));
  return shuffle(NIGHT_ACTIVITIES, random).slice(0, count);
}

export function shuffleNightActivitySteps(steps: readonly string[], random: () => number): string[] {
  return shuffle(steps, random);
}

export function advanceActivityStep(nextStep: number, tappedStep: number, totalSteps: number) {
  if (tappedStep !== nextStep) return { nextStep, complete: false };
  return { nextStep: nextStep + 1, complete: tappedStep === totalSteps };
}
