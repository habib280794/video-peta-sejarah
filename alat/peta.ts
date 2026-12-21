// Siapkan gambar peta untuk satu proyek.
//
//   npm run peta -- <folder-proyek>            (semua peta di storyboard.json)
//   npm run peta -- <folder-proyek> <id-peta>  (satu peta saja)
//
// Hasil: <proyek>/peta/<id>.jpg + <id>.json (MetaPeta) + manifest.jsonl (catatan unduhan).
//
// Peta "natural-earth-2" (regional) dibuat dari tiga lapis:
//   warna darat   : Natural Earth II 50m (domain publik), diproyeksikan ulang ke Web Mercator
//   relief bukit  : AWS Terrain Tiles (terrarium), dihitung jadi hillshade
//   laut          : kedalaman dari Terrain Tiles, diwarnai biru redup
// lalu digrading sepia dan diberi tekstur kertas halus.
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import {
  UBIN,
  bujurKeX,
  lintangKeY,
  xKeBujur,
  yKeLintang,
  meterPerPiksel,
  type MetaPeta,
} from '../engine/src/proyeksi';
import { ada, paralel, unduh } from './unduh';

const AKAR = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(AKAR, '.cache');

type EntriPeta = {
  id: string;
  sumber: string;
  bbox: [number, number, number, number];
  zoom?: number;
  relief?: number; // pembesaran relief (bawaan 2)
};

const KREDIT = {
  ne2: 'Natural Earth',
  terrain: 'Terrain Tiles: Mapzen/Tilezen (SRTM, GMTED, ETOPO1)',
};

// ---------- utilitas warna ----------
const jepit = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const campur = (a: number, b: number, t: number) => a + (b - a) * t;
const langkahHalus = (a: number, b: number, x: number) => {
  const t = jepit((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const derauNilai = (x: number, y: number, skala: number) => {
  const gx = x / skala, gy = y / skala;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
  return campur(campur(a, b, sx), campur(c, d, sx), sy);
};

// Palet sepia (gelap -> terang) dan laut biru redup.
const SEPIA: [number, [number, number, number]][] = [
  [0.0, [48, 32, 19]],
  [0.45, [136, 94, 55]],
  [0.75, [190, 148, 96]],
  [1.0, [222, 196, 150]],
];
const LAUT_DANGKAL: [number, number, number] = [122, 152, 160];
const LAUT_DALAM: [number, number, number] = [56, 84, 102];

const sepia = (l: number): [number, number, number] => {
  for (let i = 1; i < SEPIA.length; i++) {
    const [t1, c1] = SEPIA[i];
    const [t0, c0] = SEPIA[i - 1];
    if (l <= t1) {
      const u = (l - t0) / (t1 - t0);
      return [campur(c0[0], c1[0], u), campur(c0[1], c1[1], u), campur(c0[2], c1[2], u)];
    }
  }
  return SEPIA[SEPIA.length - 1][1];
};

// ---------- Natural Earth II ----------
async function siapkanNE2(): Promise<string> {
  const dir = path.join(CACHE, 'ne2');
  // Zip resminya menaruh tif di subfolder; beberapa salinan langsung di akar.
  const calon = [path.join(dir, 'NE2_50M_SR_W', 'NE2_50M_SR_W.tif'), path.join(dir, 'NE2_50M_SR_W.tif')];
  for (const c of calon) if (await ada(c)) return c;
  const zip = path.join(dir, 'NE2_50M_SR_W.zip');
  console.log('Mengunduh Natural Earth II 50m (±85 MB, sekali saja)...');
  await unduh('https://naciscdn.org/naturalearth/50m/raster/NE2_50M_SR_W.zip', zip, path.join(dir, 'manifest.jsonl'));
  // tar bawaan Windows 10+ (bsdtar) bisa membuka zip.
  execFileSync('tar', ['-xf', zip, '-C', dir]);
  for (const c of calon) if (await ada(c)) return c;
  throw new Error('File NE2_50M_SR_W.tif tidak ditemukan setelah ekstrak');
}

/** Potong NE2 di sekitar bbox; kembalikan fungsi sampel(lintang, bujur) -> RGB. */
async function sampelNE2(bbox: EntriPeta['bbox']) {
  const tif = await siapkanNE2();
  const meta = await sharp(tif, { limitInputPixels: false }).metadata();
  const ppd = meta.width! / 360; // piksel per derajat
  const [W, S, E, N] = bbox;
  const kiri = Math.max(0, Math.floor((W - 1 + 180) * ppd));
  const atas = Math.max(0, Math.floor((90 - (N + 1)) * ppd));
  const kanan = Math.min(meta.width!, Math.ceil((E + 1 + 180) * ppd));
  const bawah = Math.min(meta.height!, Math.ceil((90 - (S - 1)) * ppd));
  const lebar = kanan - kiri, tinggi = bawah - atas;
  const { data, info } = await sharp(tif, { limitInputPixels: false })
    .extract({ left: kiri, top: atas, width: lebar, height: tinggi })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  return (lintang: number, bujur: number): [number, number, number] => {
    const fx = jepit((bujur + 180) * ppd - kiri - 0.5, 0, lebar - 1.001);
    const fy = jepit((90 - lintang) * ppd - atas - 0.5, 0, tinggi - 1.001);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const i00 = (y0 * lebar + x0) * ch, i10 = i00 + ch, i01 = i00 + lebar * ch, i11 = i01 + ch;
    const out: [number, number, number] = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      out[k] = campur(campur(data[i00 + k], data[i10 + k], tx), campur(data[i01 + k], data[i11 + k], tx), ty);
    }
    return out;
  };
}

// ---------- Terrain Tiles ----------
async function mosaikElevasi(
  z: number, asalX: number, asalY: number, lebar: number, tinggi: number, manifest: string,
): Promise<Float32Array> {
  const elev = new Float32Array(lebar * tinggi);
  const tx0 = Math.floor(asalX / UBIN), ty0 = Math.floor(asalY / UBIN);
  const tx1 = Math.floor((asalX + lebar - 1) / UBIN), ty1 = Math.floor((asalY + tinggi - 1) / UBIN);
  const ubin: [number, number][] = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) ubin.push([tx, ty]);
  console.log(`  relief: ${ubin.length} ubin terrain (zoom ${z})`);
  let selesai = 0;
  await paralel(ubin, 8, async ([tx, ty]) => {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`;
    const buf = await unduh(url, path.join(CACHE, 'terrarium', `${z}`, `${tx}`, `${ty}.png`), manifest);
    const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const ch = info.channels;
    for (let py = 0; py < UBIN; py++) {
      const oy = ty * UBIN + py - asalY;
      if (oy < 0 || oy >= tinggi) continue;
      for (let px = 0; px < UBIN; px++) {
        const ox = tx * UBIN + px - asalX;
        if (ox < 0 || ox >= lebar) continue;
        const i = (py * UBIN + px) * ch;
        elev[oy * lebar + ox] = data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768;
      }
    }
    if (++selesai % 25 === 0) process.stdout.write(`    ${selesai}/${ubin.length}\r`);
  });
  return elev;
}

// ---------- peta regional ----------
async function petaRegional(e: EntriPeta, folder: string): Promise<MetaPeta> {
  const [W, S, E, N] = e.bbox;
  // Zoom bawaan: yang terkecil dengan lebar gambar >= 3000 px (cukup tajam untuk zoom kamera ~2x).
  let z = e.zoom ?? 5;
  if (!e.zoom) while (bujurKeX(E, z) - bujurKeX(W, z) < 3000 && z < 12) z++;
  const rasio = (bujurKeX(E, z) - bujurKeX(W, z)) / (lintangKeY(S, z) - lintangKeY(N, z));
  if (rasio < 1.5)
    console.warn(
      `  Perhatian: peta "${e.id}" kurang melebar (rasio ${rasio.toFixed(2)}). Layar 16:9 hanya memuat sebagian ` +
        `lintangnya pada zoom 1; lebarkan bbox ke timur/barat kalau perlu gambar seluruh wilayah.`,
    );
  const asalX = Math.floor(bujurKeX(W, z));
  const asalY = Math.floor(lintangKeY(N, z));
  const lebar = Math.ceil(bujurKeX(E, z)) - asalX;
  const tinggi = Math.ceil(lintangKeY(S, z)) - asalY;
  console.log(`Peta "${e.id}": ${lebar}×${tinggi} px, zoom ${z}`);

  const manifest = path.join(folder, 'peta', 'manifest.jsonl');
  const elev = await mosaikElevasi(z, asalX, asalY, lebar, tinggi, manifest);
  const warnaNE2 = await sampelNE2(e.bbox);
  await writeFile(manifest, JSON.stringify({ url: 'https://naciscdn.org/naturalearth/50m/raster/NE2_50M_SR_W.zip', tanggal: new Date().toISOString().slice(0, 10), cache: true }) + '\n', { flag: 'a' });

  const ex = e.relief ?? 2;
  const tinggiMatahari = (40 * Math.PI) / 180;
  const azimut = (315 * Math.PI) / 180; // dari barat laut
  const Lx = Math.sin(azimut) * Math.cos(tinggiMatahari);
  const Ly = -Math.cos(azimut) * Math.cos(tinggiMatahari); // sumbu y gambar mengarah ke selatan
  const Lz = Math.sin(tinggiMatahari);

  const out = Buffer.alloc(lebar * tinggi * 3);
  const E_ = (x: number, y: number) =>
    elev[jepit(y, 0, tinggi - 1) * lebar + jepit(x, 0, lebar - 1)];

  for (let y = 0; y < tinggi; y++) {
    const lintang = yKeLintang(asalY + y + 0.5, z);
    const sel = meterPerPiksel(lintang, z);
    for (let x = 0; x < lebar; x++) {
      const h = E_(x, y);
      // hillshade
      const dzdx = ((E_(x + 1, y) - E_(x - 1, y)) / (2 * sel)) * ex;
      const dzdy = ((E_(x, y + 1) - E_(x, y - 1)) / (2 * sel)) * ex;
      const nl = Math.hypot(dzdx, dzdy, 1);
      const bayang = jepit((-dzdx * Lx - dzdy * Ly + Lz) / nl / Lz, 0, 1.6); // datar = 1

      // Tekstur kertas tua: bercak besar + serat memanjang + bintik halus.
      const kertas =
        0.95 +
        0.07 * derauNilai(x, y, 90) +
        0.03 * derauNilai(x, y, 14) +
        0.02 * derauNilai(x * 0.15, y * 2.2, 6) +
        0.03 * (hash(x, y) - 0.5);
      let r: number, g: number, b: number;

      // darat
      const bujur = xKeBujur(asalX + x + 0.5, z);
      const [nr, ng, nb] = warnaNE2(lintang, bujur);
      const l = (0.299 * nr + 0.587 * ng + 0.114 * nb) / 255;
      // kontras darat dinaikkan (kurva di sekitar nilai tengah)
      const [sr, sg, sb] = sepia(jepit(0.5 + (l * 0.92 - 0.5) * 1.3));
      // relief lebih tegas; bagian terang tetap dibatasi supaya label putih terbaca
      const m = jepit(0.28 + 0.74 * bayang, 0.22, 1.12);
      const dr = campur(sr, nr, 0.2) * m;
      const dg = campur(sg, ng, 0.2) * m;
      const db = campur(sb, nb, 0.2) * m;

      // laut (biru redup, makin dalam makin gelap)
      const kedalaman = jepit(-h / 1800);
      const tLaut = Math.sqrt(kedalaman);
      const ml = 0.9 + 0.1 * jepit(bayang, 0, 1.4);
      const lr = campur(LAUT_DANGKAL[0], LAUT_DALAM[0], tLaut) * ml;
      const lg = campur(LAUT_DANGKAL[1], LAUT_DALAM[1], tLaut) * ml;
      const lb = campur(LAUT_DANGKAL[2], LAUT_DALAM[2], tLaut) * ml;

      const s = langkahHalus(1, -6, h); // 1 = laut, 0 = darat, halus di garis pantai
      r = campur(dr, lr, s) * kertas;
      g = campur(dg, lg, s) * kertas;
      b = campur(db, lb, s) * kertas;

      const i = (y * lebar + x) * 3;
      out[i] = jepit(r, 0, 255);
      out[i + 1] = jepit(g, 0, 255);
      out[i + 2] = jepit(b, 0, 255);
    }
  }

  await mkdir(path.join(folder, 'peta'), { recursive: true });
  const gambar = `peta/${e.id}.jpg`;
  await sharp(out, { raw: { width: lebar, height: tinggi, channels: 3 } })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(folder, gambar));

  const meta: MetaPeta = {
    id: e.id,
    proyeksi: 'webmercator',
    zoom: z,
    asalX,
    asalY,
    lebar,
    tinggi,
    bbox: e.bbox,
    gambar,
    kredit: [KREDIT.ne2, KREDIT.terrain],
  };
  await writeFile(path.join(folder, 'peta', `${e.id}.json`), JSON.stringify(meta, null, 2));
  console.log(`  selesai: ${gambar}`);
  return meta;
}

// ---------- utama ----------
async function utama() {
  const [folderArg, hanya] = process.argv.slice(2);
  if (!folderArg) {
    console.error('Pakai: npm run peta -- <folder-proyek> [id-peta]');
    process.exit(1);
  }
  const folder = path.resolve(folderArg);
  const sb = JSON.parse(await readFile(path.join(folder, 'storyboard.json'), 'utf8'));
  const daftar: EntriPeta[] = sb.peta ?? [];
  for (const e of daftar) {
    if (hanya && e.id !== hanya) continue;
    if (e.sumber === 'natural-earth-2') await petaRegional(e, folder);
    else console.warn(`Lewati "${e.id}": sumber "${e.sumber}" belum didukung (menyusul).`);
  }
}

utama().catch((e) => {
  console.error(e);
  process.exit(1);
});
