// Pembaca file .srt -> daftar Cue (detik). Tanpa dependensi, dipakai alat & engine.
import type { Cue } from './tipe';

const keDetik = (s: string) => {
  const m = s.trim().match(/^(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/);
  if (!m) throw new Error(`Format waktu SRT tidak dikenal: "${s}"`);
  return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000;
};

export function bacaSrt(teks: string): Cue[] {
  const blok = teks.replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n\s*\n/);
  const hasil: Cue[] = [];
  for (const b of blok) {
    const baris = b.split('\n').filter((x) => x.trim() !== '');
    if (baris.length < 2) continue;
    const iWaktu = baris.findIndex((x) => x.includes('-->'));
    if (iWaktu < 0) continue;
    const [a, z] = baris[iWaktu].split('-->');
    const no = iWaktu > 0 ? parseInt(baris[0], 10) : hasil.length + 1;
    hasil.push({
      no: Number.isFinite(no) ? no : hasil.length + 1,
      mulai: keDetik(a),
      selesai: keDetik(z.trim().split(/\s+/)[0]),
      teks: baris.slice(iWaktu + 1).join(' ').trim(),
    });
  }
  return hasil.sort((p, q) => p.mulai - q.mulai);
}
