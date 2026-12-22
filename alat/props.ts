// Gabungkan storyboard + gazetteer + SRT + data peta jadi props.json untuk Remotion.
//   npm run props -- <folder-proyek>
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { bacaSrt } from '../engine/src/srt';
import type { PropsVideo, Storyboard, WilayahPeta } from '../engine/src/tipe';
import { ada } from './unduh';
import { gabungTempat } from './tempat';
import { hitungDurasi } from './media';

export async function buatProps(folder: string): Promise<PropsVideo> {
  const sb: Storyboard = JSON.parse((await readFile(path.join(folder, 'storyboard.json'), 'utf8')).replace(/^\uFEFF/, ''));
  const fileSrt = path.join(folder, sb.srt ?? 'input/subtitle.srt');
  const subtitle = bacaSrt(await readFile(fileSrt, 'utf8'));
  if (!subtitle.length) throw new Error(`SRT kosong: ${fileSrt}`);
  const tempat = await gabungTempat(sb);

  const fileIndeks = path.join(folder, 'peta', 'peta.json');
  if (!(await ada(fileIndeks))) throw new Error(`Peta belum dibuat. Jalankan dulu: npm run peta -- ${folder}`);
  const indeks = JSON.parse(await readFile(fileIndeks, 'utf8'));
  if (indeks.versi !== 2) throw new Error(`peta/peta.json versi lama. Jalankan ulang: npm run peta -- ${folder}`);
  if (sb.pembukaGlobe && !indeks.globe) throw new Error(`Gambar globe belum dibuat. Jalankan ulang: npm run peta -- ${folder}`);
  const peta: WilayahPeta[] = [];
  for (const w of indeks.wilayah) {
    const vektor = JSON.parse(await readFile(path.join(folder, w.vektor), 'utf8'));
    peta.push({ ...w, vektor });
  }
  for (const a of sb.adegan) {
    if (!peta.some((w) => w.adegan.includes(a.id)))
      throw new Error(`Adegan "${a.id}" belum punya peta (storyboard berubah?). Jalankan ulang: npm run peta -- ${folder}`);
    // Peringatan anakronisme: kota yang belum berdiri pada tahun wilayah adegan.
    if (a.wilayah && a.peta !== 'modern')
      for (const l of a.label ?? []) {
        const b = tempat[l.tempat]?.berdiri;
        if (b && b > a.wilayah)
          console.warn(`Perhatian: adegan ${a.id} (tahun ${a.wilayah}) memberi label "${tempat[l.tempat].nama}", yang baru berdiri ${b}.`);
      }
  }

  // Durasi: sepanjang narasi (bila ada), paling sedikit sampai subtitle terakhir + 1 detik.
  const durasi = await hitungDurasi(folder, sb, subtitle);
  const props: PropsVideo = { storyboard: { ...sb, tempat }, subtitle, peta, ...(sb.pembukaGlobe ? { globe: indeks.globe } : {}), durasi };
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
