// Gabungkan storyboard + SRT + data peta jadi props.json untuk Remotion.
//   npm run props -- <folder-proyek>
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { bacaSrt } from '../engine/src/srt';
import type { PropsVideo, Storyboard } from '../engine/src/tipe';
import type { MetaPeta } from '../engine/src/proyeksi';
import { ada } from './unduh';

export async function buatProps(folder: string): Promise<PropsVideo> {
  const storyboard: Storyboard = JSON.parse(await readFile(path.join(folder, 'storyboard.json'), 'utf8'));
  const fileSrt = path.join(folder, storyboard.srt ?? 'input/subtitle.srt');
  const subtitle = bacaSrt(await readFile(fileSrt, 'utf8'));
  if (!subtitle.length) throw new Error(`SRT kosong: ${fileSrt}`);

  const peta: Record<string, MetaPeta> = {};
  for (const p of storyboard.peta) {
    const f = path.join(folder, 'peta', `${p.id}.json`);
    if (!(await ada(f))) throw new Error(`Peta "${p.id}" belum dibuat. Jalankan dulu: npm run peta -- ${folder}`);
    peta[p.id] = JSON.parse(await readFile(f, 'utf8'));
  }
  // Durasi sementara: akhir subtitle terakhir + 1 detik. (Nanti: durasi audio narasi.)
  const durasi = subtitle[subtitle.length - 1].selesai + 1;
  const props: PropsVideo = { storyboard, subtitle, peta, durasi };
  await writeFile(path.join(folder, 'props.json'), JSON.stringify(props));
  return props;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const folder = process.argv[2];
  if (!folder) {
    console.error('Pakai: npm run props -- <folder-proyek>');
    process.exit(1);
  }
  buatProps(path.resolve(folder))
    .then((p) => console.log(`props.json siap: ${p.subtitle.length} subtitle, ${p.durasi.toFixed(1)} detik`))
    .catch((e) => {
      console.error(e.message ?? e);
      process.exit(1);
    });
}
