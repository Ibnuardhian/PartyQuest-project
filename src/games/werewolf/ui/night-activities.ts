export const NIGHT_ACTIVITIES = [
  { id: 'telur', label: 'Masak Telur', steps: ['Nyalakan kompor', 'Pecahkan telur', 'Angkat telur'] },
  { id: 'teh', label: 'Seduh Teh', steps: ['Rebus air', 'Masukkan teh', 'Tambah gula', 'Aduk teh'] },
  { id: 'rumah', label: 'Kunci Rumah', steps: ['Cek pintu', 'Pasang palang', 'Tutup jendela', 'Kunci gembok', 'Matikan lampu'] },
  { id: 'kapak', label: 'Asah Kapak', steps: ['Ambil batu', 'Basahi batu', 'Gosok kapak', 'Cek tajam', 'Lap bilah', 'Simpan kapak'] },
  { id: 'herbal', label: 'Racik Herbal', steps: ['Petik daun', 'Cuci daun', 'Tumbuk halus', 'Campur air', 'Rebus ramuan', 'Saring ampas', 'Tuang botol'] },
  { id: 'jubah', label: 'Jahit Jubah', steps: ['Ambil jarum', 'Masuk benang', 'Ukur kain', 'Jahit robekan', 'Ikat simpul', 'Potong benang', 'Rapikan jahitan', 'Lipat jubah'] },
  { id: 'lilin', label: 'Rawat Lilin', steps: ['Ambil korek', 'Nyalakan sumbu', 'Taruh meja'] },
  { id: 'kandang', label: 'Cek Kandang', steps: ['Hitung domba', 'Isi minum', 'Tambah jerami', 'Cek pagar', 'Gembok gerbang', 'Matikan obor'] },
] as const;

export type NightActivity = (typeof NIGHT_ACTIVITIES)[number];
export type NumberedStep = { stepNumber: number; label: string };
export function shuffle<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j]!, result[i]!]; }
  return result;
}
export function sampleNightActivities(random = Math.random): NightActivity[] { return shuffle(NIGHT_ACTIVITIES, random).slice(0, 4); }
export function numberActivitySteps(steps: readonly string[]): NumberedStep[] { return steps.map((text, idx) => ({ stepNumber: idx + 1, label: `${idx + 1}. ${text}` })); }
export function advanceActivityStep(expected: number, tapped: number, total: number) { const nextStep = tapped === expected ? expected + 1 : expected; return { nextStep, complete: nextStep > total }; }
