// Ambil beberapa frame sebagai gambar uji + lembar kontak.
//   npm run cek -- <folder-proyek> [detik ...]
// Tanpa daftar detik: satu frame tiap ~2 detik.
// Hasil: <proyek>/out/cek/f_<detik>.png dan <proyek>/out/cek/lembar.jpg
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import sharp from 'sharp';
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { buatProps } from './props';

const AKAR = path.resolve(import.meta.dirname, '..');

async function utama() {
  const [folderArg, ...detikArg] = process.argv.slice(2);
  if (!folderArg) {
    console.error('Pakai: npm run cek -- <folder-proyek> [detik ...]');
    process.exit(1);
  }
  const folder = path.resolve(folderArg);
  const props = await buatProps(folder);
  const fps = props.storyboard.fps || 30;

  const daftar = detikArg.length
    ? detikArg.map(Number)
    : Array.from({ length: Math.max(1, Math.floor(props.durasi / 2)) }, (_, i) => i * 2 + 0.5);

  console.log('Membungkus proyek Remotion...');
  const serveUrl = await bundle({
    entryPoint: path.join(AKAR, 'engine', 'src', 'index.ts'),
    publicDir: folder,
  });
  const komposisi = await selectComposition({ serveUrl, id: 'Video', inputProps: props });

  const keluar = path.join(folder, 'out', 'cek');
  await mkdir(keluar, { recursive: true });
  // Hapus gambar uji lama supaya tidak tercampur dengan hasil baru.
  for (const f of await readdir(keluar)) {
    if (/^f_.*\.png$/.test(f) || f === 'lembar.jpg') await rm(path.join(keluar, f));
  }
  const file: { detik: number; path: string }[] = [];
  for (const d of daftar) {
    const frame = Math.min(komposisi.durationInFrames - 1, Math.round(d * fps));
    const p = path.join(keluar, `f_${d.toFixed(1).padStart(5, '0')}.png`);
    await renderStill({ composition: komposisi, serveUrl, inputProps: props, frame, output: p });
    console.log(`  ${d.toFixed(1)} s -> ${path.relative(AKAR, p)}`);
    file.push({ detik: d, path: p });
  }

  // Lembar kontak: 3 kolom, tiap frame 640×360 dengan label waktu.
  const kol = 3, w = 640, h = 360;
  const baris = Math.ceil(file.length / kol);
  const tempel = await Promise.all(
    file.map(async (f, i) => {
      const label = Buffer.from(
        `<svg width="${w}" height="${h}"><rect x="6" y="6" width="92" height="30" rx="4" fill="black" fill-opacity="0.6"/>` +
          `<text x="14" y="28" font-family="Arial" font-size="20" fill="#ffd24a">${f.detik.toFixed(1)} s</text></svg>`,
      );
      const isi = await sharp(f.path).resize(w, h).composite([{ input: label }]).toBuffer();
      return { input: isi, left: (i % kol) * w, top: Math.floor(i / kol) * h };
    }),
  );
  const lembar = path.join(keluar, 'lembar.jpg');
  await sharp({ create: { width: kol * w, height: baris * h, channels: 3, background: '#111' } })
    .composite(tempel)
    .jpeg({ quality: 85 })
    .toFile(lembar);
  console.log(`Lembar kontak: ${path.relative(AKAR, lembar)}`);
}

utama().catch((e) => {
  console.error(e);
  process.exit(1);
});
