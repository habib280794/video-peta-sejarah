// Menerjemahkan acuan waktu storyboard ("srt:3+1.0", "awal", "akhir", angka) ke detik.
import type { AcuanWaktu, Cue, Storyboard } from './tipe';

export type RentangAdegan = { mulai: number; selesai: number };

/** Ambil cue berdasarkan nomornya di SRT. */
export const cueNo = (subs: Cue[], no: number) => {
  const c = subs.find((s) => s.no === no);
  if (!c) throw new Error(`Subtitle nomor ${no} tidak ada di SRT`);
  return c;
};

/** Detik gambar mendahului narasi. */
export const mendahului = (sb: Storyboard) => sb.kameraMendahului ?? 1;

/**
 * Rentang waktu tiap adegan: mulai `mendahului` detik sebelum subtitle pertamanya
 * (gambar sedikit mendahului narasi), selesai saat adegan berikutnya mulai.
 */
export function rentangAdegan(sb: Storyboard, subs: Cue[], durasi: number): RentangAdegan[] {
  const lead = mendahului(sb);
  const mulai: number[] = [];
  sb.adegan.forEach((a, i) => {
    if (i === 0) return mulai.push(0);
    const m = Math.max(mulai[i - 1] + 0.5, cueNo(subs, a.srt[0]).mulai - lead);
    mulai.push(m);
  });
  return mulai.map((m, i) => ({ mulai: m, selesai: i + 1 < mulai.length ? mulai[i + 1] : durasi }));
}

/** Apakah acuan waktu mengacu ke subtitle ("srt:N..."). */
export const dariSrt = (acuan: AcuanWaktu) => typeof acuan === 'string' && acuan.trim().startsWith('srt:');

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
