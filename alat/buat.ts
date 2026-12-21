// Satu perintah dari storyboard sampai MP4 akhir:
//   npm run buat -- <folder-proyek>
// Tahap: periksa storyboard -> peta -> props -> render gambar -> audio -> gabung -> periksa hasil.
// Hasil: <proyek>/out/<judul>.mp4 dan <proyek>/out/kredit.txt
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validasiAtauGagal } from './validasi';
import { buatPeta } from './peta';
import { buatProps } from './props';
import { gabungVideoAudio, kenyaringan, siapkanAudio, TARGET_LUFS } from './audio';
import { durasiMedia } from './media';
import type { PropsVideo } from '../engine/src/tipe';

const AKAR = path.resolve(import.meta.dirname, '..');

const namaBerkas = (judul: string) =>
  judul
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase() || 'video';

/** kredit.txt: semua sumber peta & data yang tampil di video, plus berkas milik pengguna. */
async function tulisKredit(folder: string, props: PropsVideo, keluar: string) {
  const sb = props.storyboard;
  const baris = new Set<string>();
  for (const w of props.peta) for (const k of w.dasar.kredit) baris.add(k);
  if (sb.adegan.some((a) => a.peta === 'modern')) baris.add('Batas & nama negara modern: Natural Earth (domain publik), sudut pandang Indonesia');
  baris.add('Sungai & kota: Natural Earth (domain publik)');
  for (const w of props.peta) for (const d of Object.values(w.vektor.wilayah)) baris.add(d.kredit);
  const tempat = new Set<string>();
  for (const a of sb.adegan) for (const l of a.label ?? []) tempat.add(l.tempat);
  const sumberTempat = [...tempat]
    .map((id) => sb.tempat[id])
    .filter((t) => t?.sumber?.length)
    .map((t) => `  ${t.nama}${t.ketelitian === 'perkiraan' ? ' (lokasi perkiraan)' : ''}: ${t.sumber!.join(', ')}`);
  const fontOfl = ['Amiri', 'Cinzel', 'Gochi Hand', 'Noto Sans'];
  const isi = [
    `Kredit — ${sb.judul}`,
    '',
    'Peta & data:',
    ...[...baris].map((b) => `  ${b}`),
    ...(sumberTempat.length ? ['', 'Koordinat tempat (Wikidata CC0 / Pleiades CC BY):', ...sumberTempat] : []),
    '',
    `Huruf: ${fontOfl.join(', ')} (SIL Open Font License)`,
    ...(sb.audio?.musik ? ['', `Musik: ${path.basename(sb.audio.musik)} (isi lisensi/kredit musik ini sendiri)`] : []),
    '',
    'Batas wilayah kekuasaan bersifat perkiraan.',
  ];
  await writeFile(keluar, isi.join('\n') + '\n');
}

async function utama() {
  const folderArg = process.argv[2];
  if (!folderArg) {
    console.error('Pakai: npm run buat -- <folder-proyek>');
    process.exit(1);
  }
  const folder = path.resolve(folderArg);
  const mulai = Date.now();
  const lama = () => `${((Date.now() - mulai) / 1000).toFixed(0)} s`;

  console.log('1/6 Memeriksa storyboard...');
  await validasiAtauGagal(folder, true);

  console.log('2/6 Menyiapkan peta...');
  await buatPeta(folder);

  console.log('3/6 Menyusun data video...');
  const props = await buatProps(folder);
  const sb = props.storyboard;
  console.log(`  durasi ${props.durasi.toFixed(1)} detik, ${sb.adegan.length} adegan, ${props.subtitle.length} subtitle`);

  console.log(`4/6 Merender gambar... (${lama()})`);
  const out = path.join(folder, 'out');
  await mkdir(out, { recursive: true });
  const serveUrl = await bundle({ entryPoint: path.join(AKAR, 'engine', 'src', 'index.ts'), publicDir: folder });
  const komposisi = await selectComposition({ serveUrl, id: 'Video', inputProps: props });
  const videoBisu = path.join(out, 'video-tanpa-audio.mp4');
  let persenTerakhir = -10;
  await renderMedia({
    composition: komposisi,
    serveUrl,
    inputProps: props,
    codec: 'h264',
    crf: 18,
    muted: true,
    outputLocation: videoBisu,
    onProgress: ({ progress }) => {
      const p = Math.floor(progress * 100);
      if (p >= persenTerakhir + 10) {
        persenTerakhir = p - (p % 10);
        console.log(`  ${persenTerakhir}% (${lama()})`);
      }
    },
  });

  console.log(`5/6 Menyiapkan audio... (${lama()})`);
  const audio = await siapkanAudio(folder, sb, props.subtitle, props.durasi);

  console.log(`6/6 Menggabungkan & memeriksa... (${lama()})`);
  const akhir = path.join(out, `${namaBerkas(sb.judul)}.mp4`);
  await gabungVideoAudio(videoBisu, audio, akhir);
  await tulisKredit(folder, props, path.join(out, 'kredit.txt'));

  // Pemeriksaan hasil: durasi & kenyaringan.
  const d = await durasiMedia(akhir);
  const k = await kenyaringan(akhir);
  const masalah: string[] = [];
  if (Math.abs(d - props.durasi) > 0.25) masalah.push(`durasi ${d.toFixed(2)} s, seharusnya ${props.durasi.toFixed(2)} s`);
  if (Math.abs(k.lufs - TARGET_LUFS) > 1) masalah.push(`kenyaringan ${k.lufs} LUFS, seharusnya ${TARGET_LUFS}`);
  if (k.puncak > -1) masalah.push(`puncak ${k.puncak} dBTP (batas -1)`);
  await rm(videoBisu, { force: true });

  console.log('');
  console.log(`Selesai dalam ${lama()}: ${akhir}`);
  console.log(`  ${d.toFixed(1)} detik · ${komposisi.width}×${komposisi.height} · ${komposisi.fps} fps · ${k.lufs} LUFS · puncak ${k.puncak} dBTP`);
  console.log(`  Kredit: ${path.join(out, 'kredit.txt')}`);
  if (masalah.length) {
    console.warn(`Perhatian, hasil perlu dicek:\n${masalah.map((m) => `  - ${m}`).join('\n')}`);
    process.exitCode = 2;
  }
}

utama().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
