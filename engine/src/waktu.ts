// Menerjemahkan acuan waktu storyboard ("srt:3+1.0", "awal", "akhir", angka) ke detik.
import type { AcuanWaktu, Cue, Storyboard } from './tipe';

export type RentangAdegan = { mulai: number; selesai: number };

/** Ambil cue berdasarkan nomornya di SRT. */
export const cueNo = (subs: Cue[], no: number) => {
  const c = subs.find((s) => s.no === no);
  if (!c) throw new Error(`Subtitle nomor ${no} tidak ada di SRT`);
  return c;
};

/** Rentang waktu tiap adegan: mulai di awal subtitle pertamanya, selesai saat adegan berikutnya mulai. */
export function rentangAdegan(sb: Storyboard, subs: Cue[], durasi: number): RentangAdegan[] {
  const mulai = sb.adegan.map((a, i) => (i === 0 ? 0 : cueNo(subs, a.srt[0]).mulai));
  return mulai.map((m, i) => ({ mulai: m, selesai: i + 1 < mulai.length ? mulai[i + 1] : durasi }));
}

/** Acuan waktu -> detik absolut, dalam konteks satu adegan. */
export function keDetik(acuan: AcuanWaktu, subs: Cue[], r: RentangAdegan): number {
  if (typeof acuan === 'number') return r.mulai + acuan;
  const a = acuan.trim();
  if (a === 'awal') return r.mulai;
  if (a === 'akhir') return r.selesai;
  const m = a.match(/^srt:(\d+)(?:\s*([+-])\s*(\d+(?:\.\d+)?))?$/);
  if (!m) throw new Error(`Acuan waktu tidak dikenal: "${acuan}"`);
  const dasar = cueNo(subs, +m[1]).mulai;
  const geser = m[2] ? (m[2] === '+' ? 1 : -1) * +m[3] : 0;
  return dasar + geser;
}
