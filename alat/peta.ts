// Siapkan semua gambar peta untuk satu proyek, OTOMATIS dari storyboard.
//
//   npm run peta -- <folder-proyek>
//
// Langkah:
//  1. Kumpulkan semua tempat yang dipakai tiap adegan (kamera, label, tokoh, pasukan, rute).
//  2. Adegan berurutan yang wilayahnya berdekatan berbagi satu PETA DASAR (w1, w2, ...).
//  3. Kamera tiap adegan "dijalankan" lebih dulu. Bagian yang didekati kamera sampai gambar dasar
//     mulai buram mendapat PETA DETAIL (zoom ubin +2, +4, ...), yang di video muncul halus saat
//     kamera mendekat.
//  4. Gambar dibuat dari: warna darat Natural Earth II, relief + kedalaman laut dari AWS Terrain Tiles,
//     digrading sepia + tekstur kertas. Hasil disimpan di cache (.cache/peta) dan dipakai ulang
//     oleh proyek lain di wilayah yang sama.
//  5. Data vektor (sungai, batas negara, nama, wilayah kekuasaan) dipotong per peta dasar.
//
// Hasil: <proyek>/peta/peta.json (daftar wilayah) + gambar + <id>.vektor.json + manifest.jsonl.
import sharp from 'sharp';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { UBIN, bujurKeX, lintangKeY, xKeBujur, yKeLintang, meterPerPiksel, type MetaPeta } from '../engine/src/proyeksi';
import { ambangDetail, areaPandang, hitungKamera, type Layar } from '../engine/src/kamera';
import { buatKeLatlon, kunciAdegan, lokasiAdegan } from '../engine/src/kameraAdegan';
import { rentangAdegan } from '../engine/src/waktu';
import { bacaSrt } from '../engine/src/srt';
import { aturanSubtitle } from '../engine/src/tema';
import type { Storyboard } from '../engine/src/tipe';
import { ada, paralel, unduh } from './unduh';
import { gabungTempat } from './tempat';
import { ekstrakZip } from './zip';
import { buatVektor } from './vektor';
import { hitungDurasi } from './media';

const AKAR = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(AKAR, '.cache');
/** Naikkan kalau rumus pewarnaan berubah, supaya cache lama tidak dipakai. */
const VERSI_GAMBAR = 7;

const KREDIT = {
  ne2: 'Natural Earth',
  terrain: 'Terrain Tiles: Mapzen/Tilezen (SRTM, GMTED, ETOPO1)',
};

// Batas ukuran
const LEBAR_DASAR_MIN = 2600; // px; peta dasar sekurang-kurangnya selebar ini
const PIKSEL_DETAIL_MAKS = 36e6; // satu peta detail paling banyak ±36 juta piksel
const Z_MAKS = 14;
const Z_GLOBE = 4; // peta dunia untuk pembuka globe: 4096×4096 px
const RENTANG_GRUP = { bujur: 50, lintang: 35 }; // adegan digabung ke satu peta dasar selama masih muat

type Kotak = { z: number; asalX: number; asalY: number; lebar: number; tinggi: number };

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
  const calon = [path.join(dir, 'NE2_50M_SR_W', 'NE2_50M_SR_W.tif'), path.join(dir, 'NE2_50M_SR_W.tif')];
  for (const c of calon) if (await ada(c)) return c;
  const zip = path.join(dir, 'NE2_50M_SR_W.zip');
  console.log('Mengunduh Natural Earth II 50m (±85 MB, sekali saja)...');
  await unduh('https://naciscdn.org/naturalearth/50m/raster/NE2_50M_SR_W.zip', zip, path.join(dir, 'manifest.jsonl'));
  await ekstrakZip(zip, dir);
  for (const c of calon) if (await ada(c)) return c;
  throw new Error('File NE2_50M_SR_W.tif tidak ditemukan setelah ekstrak');
}

/** Potong NE2 di sekitar bbox; kembalikan fungsi sampel(lintang, bujur) -> RGB. */
async function sampelNE2([W, S, E, N]: [number, number, number, number]) {
  const tif = await siapkanNE2();
  const meta = await sharp(tif, { limitInputPixels: false }).metadata();
  const ppd = meta.width! / 360;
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
    for (let k = 0; k < 3; k++)
      out[k] = campur(campur(data[i00 + k], data[i10 + k], tx), campur(data[i01 + k], data[i11 + k], tx), ty);
    return out;
  };
}
/** Seberapa "air" warna NE2 (laut NE2 ±(112,168,208); darat b < r). */
const keairan = (c: [number, number, number]) => jepit((c[2] - c[0] - 25) / 45);

// ---------- Terrain Tiles ----------
async function mosaikElevasi(k: Kotak, manifest: string): Promise<Float32Array> {
  const { z, asalX, asalY, lebar, tinggi } = k;
  const elev = new Float32Array(lebar * tinggi);
  const tx0 = Math.floor(asalX / UBIN), ty0 = Math.floor(asalY / UBIN);
  const tx1 = Math.floor((asalX + lebar - 1) / UBIN), ty1 = Math.floor((asalY + tinggi - 1) / UBIN);
  const ubin: [number, number][] = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) ubin.push([tx, ty]);
  console.log(`    relief: ${ubin.length} ubin terrain (zoom ${z})`);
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
    if (++selesai % 50 === 0) process.stdout.write(`      ${selesai}/${ubin.length}\r`);
  });
  return elev;
}

/** Blur kotak 3 kali (mendekati Gaussian), di tempat. Waktu tidak bergantung pada radius. */
function blurKotak(a: Float32Array, w: number, h: number, r: number) {
  if (r < 1) return;
  const tmp = new Float32Array(Math.max(w, h));
  const lintas = (n: number, ambil: (i: number) => number, taruh: (i: number, v: number) => void) => {
    let jumlah = 0;
    for (let i = -r; i <= r; i++) jumlah += ambil(Math.min(n - 1, Math.max(0, i)));
    for (let i = 0; i < n; i++) {
      tmp[i] = jumlah / (2 * r + 1);
      jumlah += ambil(Math.min(n - 1, i + r + 1)) - ambil(Math.max(0, i - r));
    }
    for (let i = 0; i < n; i++) taruh(i, tmp[i]);
  };
  for (let ulang = 0; ulang < 3; ulang++) {
    for (let y = 0; y < h; y++) lintas(w, (i) => a[y * w + i], (i, v) => (a[y * w + i] = v));
    for (let x = 0; x < w; x++) lintas(h, (i) => a[i * w + x], (i, v) => (a[i * w + x] = v));
  }
}

const bboxKotak = (k: Kotak): [number, number, number, number] => [
  xKeBujur(k.asalX, k.z),
  yKeLintang(k.asalY + k.tinggi, k.z),
  xKeBujur(k.asalX + k.lebar, k.z),
  yKeLintang(k.asalY, k.z),
];

/**
 * Gambar satu kotak peta. `skalaTekstur` = 2^-d untuk peta detail, supaya tekstur kertas
 * sama besarnya dengan peta dasar (tidak ikut mengecil saat zoom).
 * Hasil di cache; kembalikan path gambar (jpg) dan masker darat (png).
 */
async function gambarKotak(k: Kotak, skalaTekstur: number, manifest: string) {
  const detail = skalaTekstur < 1;
  const kunci = createHash('sha1')
    .update(JSON.stringify({ v: VERSI_GAMBAR, ...k, skalaTekstur }))
    .digest('hex')
    .slice(0, 16);
  // Peta detail: WebP transparan di laut lepas (laut diambil dari peta dasar, karena data
  // kedalaman antar-zoom tidak konsisten); darat + pita pantai tetap padat.
  const jpg = path.join(CACHE, 'peta', `${kunci}.${detail ? 'webp' : 'jpg'}`);
  const darat = path.join(CACHE, 'peta', `${kunci}-darat.png`);
  if ((await ada(jpg)) && (await ada(darat))) {
    console.log(`    dari cache (${kunci})`);
    return { jpg, darat };
  }
  const { z, asalX, asalY, lebar, tinggi } = k;
  const elev = await mosaikElevasi(k, manifest);
  const warnaNE2 = await sampelNE2(bboxKotak(k));
  // Kedalaman laut untuk WARNA saja, dihaluskan: data batimetri antar-ubin kadang bertangga
  // (mis. Laut Kaspia), dan tangga itu terlihat sebagai kotak-kotak.
  const dalamHalus = new Float32Array(lebar * tinggi);
  for (let i = 0; i < dalamHalus.length; i++) dalamHalus[i] = jepit(-elev[i], 0, 2000);
  // radius ±18 px peta dasar, di semua level (peta detail: lebih banyak piksel)
  blurKotak(dalamHalus, lebar, tinggi, Math.round(18 / skalaTekstur));

  const ex = 2;
  const tinggiMatahari = (40 * Math.PI) / 180;
  const azimut = (315 * Math.PI) / 180;
  const Lx = Math.sin(azimut) * Math.cos(tinggiMatahari);
  const Ly = -Math.cos(azimut) * Math.cos(tinggiMatahari);
  const Lz = Math.sin(tinggiMatahari);
  const out = Buffer.alloc(lebar * tinggi * 3);
  const masker = Buffer.alloc(lebar * tinggi);
  const E_ = (x: number, y: number) => elev[jepit(y, 0, tinggi - 1) * lebar + jepit(x, 0, lebar - 1)];
  const G = 0.06; // derajat; tetangga untuk "apakah dekat laut menurut NE2"

  for (let y = 0; y < tinggi; y++) {
    const lintang = yKeLintang(asalY + y + 0.5, z);
    const sel = meterPerPiksel(lintang, z);
    for (let x = 0; x < lebar; x++) {
      const h = E_(x, y);
      const dzdx = ((E_(x + 1, y) - E_(x - 1, y)) / (2 * sel)) * ex;
      const dzdy = ((E_(x, y + 1) - E_(x, y - 1)) / (2 * sel)) * ex;
      const nl = Math.hypot(dzdx, dzdy, 1);
      const bayang = jepit((-dzdx * Lx - dzdy * Ly + Lz) / nl / Lz, 0, 1.6);

      const tx = x * skalaTekstur, ty = y * skalaTekstur;
      const kertas =
        0.95 +
        0.07 * derauNilai(tx, ty, 90) +
        0.03 * derauNilai(tx, ty, 14) +
        0.02 * derauNilai(tx * 0.15, ty * 2.2, 6) +
        0.03 * (hash(x, y) - 0.5);

      const bujur = xKeBujur(asalX + x + 0.5, z);
      const c = warnaNE2(lintang, bujur);
      const [nr, ng, nb] = c;
      const l = (0.299 * nr + 0.587 * ng + 0.114 * nb) / 255;
      const [sr, sg, sb] = sepia(jepit(0.5 + (l * 0.92 - 0.5) * 1.3));
      const m = jepit(0.28 + 0.74 * bayang, 0.22, 1.12);

      // Laut: elevasi < 0 DAN dekat air menurut NE2. Ini mencegah cekungan darat di bawah
      // permukaan laut (Qattara, tepi Kaspia) ikut dicat laut. Laut Mati (±-430 m) tetap air.
      // Pada zoom tinggi, ubin terrain mengisi laut dekat pantai dengan 0 m (bukan kedalaman), jadi
      // "datar di ~0 m + NE2 jelas air" juga dihitung laut.
      let laut = 0;
      if (h < 3) {
        const airLangsung = keairan(c);
        let airDekat = airLangsung;
        if (airDekat < 0.6) {
          airDekat = Math.max(
            airDekat,
            keairan(warnaNE2(lintang + G, bujur)),
            keairan(warnaNE2(lintang - G, bujur)),
            keairan(warnaNE2(lintang, bujur + G)),
            keairan(warnaNE2(lintang, bujur - G)),
          );
        }
        laut = Math.max(
          langkahHalus(1, -6, h) * langkahHalus(0.15, 0.5, airDekat),
          langkahHalus(3, 0, h) * langkahHalus(0.35, 0.7, airLangsung),
          langkahHalus(-250, -320, h),
        );
      }
      // NE2 warna terlalu kebiruan di danau/sungai kecil: jangan dicampur ke darat
      const campurNE2 = 0.2 * (1 - keairan(c));
      const dr = campur(sr, nr, campurNE2) * m;
      const dg = campur(sg, ng, campurNE2) * m;
      const db = campur(sb, nb, campurNE2) * m;

      const kedalaman = jepit(dalamHalus[y * lebar + x] / 1800);
      const tLaut = Math.sqrt(kedalaman);
      const ml = 0.9 + 0.1 * jepit(bayang, 0, 1.4);
      const lr = campur(LAUT_DANGKAL[0], LAUT_DALAM[0], tLaut) * ml;
      const lg = campur(LAUT_DANGKAL[1], LAUT_DALAM[1], tLaut) * ml;
      const lb = campur(LAUT_DANGKAL[2], LAUT_DALAM[2], tLaut) * ml;

      const i = (y * lebar + x) * 3;
      out[i] = jepit(campur(dr, lr, laut) * kertas, 0, 255);
      out[i + 1] = jepit(campur(dg, lg, laut) * kertas, 0, 255);
      out[i + 2] = jepit(campur(db, lb, laut) * kertas, 0, 255);
      masker[y * lebar + x] = Math.round(255 * (1 - laut));
    }
  }
  await mkdir(path.dirname(jpg), { recursive: true });
  if (detail) {
    // alfa = darat, dilebarkan ±10 px ke laut (blur lalu dikuatkan) supaya garis pantai tetap tajam
    const alfa = await sharp(masker, { raw: { width: lebar, height: tinggi, channels: 1 } })
      .blur(5)
      .linear(4, 0)
      .toColourspace('b-w') // sharp mengeluarkan 3 kanal setelah blur; paksa kembali 1 kanal
      .extractChannel(0)
      .raw()
      .toBuffer();
    if (alfa.length !== lebar * tinggi) throw new Error(`Masker alfa salah ukuran (${alfa.length} != ${lebar * tinggi})`);
    await sharp(out, { raw: { width: lebar, height: tinggi, channels: 3 } })
      .joinChannel(alfa, { raw: { width: lebar, height: tinggi, channels: 1 } })
      .webp({ quality: 86, alphaQuality: 70 })
      .toFile(jpg);
  } else {
    await sharp(out, { raw: { width: lebar, height: tinggi, channels: 3 } }).jpeg({ quality: 88, mozjpeg: true }).toFile(jpg);
  }
  await sharp(masker, { raw: { width: lebar, height: tinggi, channels: 1 } }).png({ compressionLevel: 9 }).toFile(darat);
  return { jpg, darat };
}

// ---------- perencanaan ----------
type BBox = [number, number, number, number]; // [barat, selatan, timur, utara]

const gabungBbox = (a: BBox | null, b: BBox): BBox =>
  !a ? b : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];

/** Kotak peta dasar: bbox + margin, rasio disamakan dengan layar, lebar >= LEBAR_DASAR_MIN. */
function kotakDasar(b: BBox, rasioLayar: number): Kotak {
  const [W, S, E, N] = b;
  const padBujur = Math.max((E - W) * 0.35, 1.2);
  const padLintang = Math.max((N - S) * 0.35, 1.0);
  const Z0 = 10;
  let x0 = bujurKeX(W - padBujur, Z0), x1 = bujurKeX(E + padBujur, Z0);
  let y0 = lintangKeY(Math.min(80, N + padLintang), Z0), y1 = lintangKeY(Math.max(-80, S - padLintang), Z0);
  const w = x1 - x0, h = y1 - y0;
  if (w / h < rasioLayar) {
    const tambah = (h * rasioLayar - w) / 2;
    x0 -= tambah;
    x1 += tambah;
  } else {
    const tambah = (w / rasioLayar - h) / 2;
    y0 -= tambah;
    y1 += tambah;
  }
  const z = Math.max(3, Math.min(Z_MAKS - 4, Z0 + Math.ceil(Math.log2(LEBAR_DASAR_MIN / (x1 - x0)))));
  const f = 2 ** (z - Z0);
  const asalX = Math.floor(x0 * f), asalY = Math.floor(y0 * f);
  return { z, asalX, asalY, lebar: Math.ceil(x1 * f) - asalX, tinggi: Math.ceil(y1 * f) - asalY };
}

const metaDari = (id: string, k: Kotak, gambar: string): MetaPeta => ({
  id,
  proyeksi: 'webmercator',
  zoom: k.z,
  asalX: k.asalX,
  asalY: k.asalY,
  lebar: k.lebar,
  tinggi: k.tinggi,
  bbox: bboxKotak(k),
  gambar,
  kredit: [KREDIT.ne2, KREDIT.terrain],
});

// ---------- utama ----------
export async function buatPeta(folder: string) {
  const sb: Storyboard = JSON.parse((await readFile(path.join(folder, 'storyboard.json'), 'utf8')).replace(/^\uFEFF/, ''));
  const tempat = await gabungTempat(sb);
  const keLatlon = buatKeLatlon(tempat);
  const subtitle = bacaSrt(await readFile(path.join(folder, sb.srt ?? 'input/subtitle.srt'), 'utf8'));
  const durasi = await hitungDurasi(folder, sb, subtitle);
  const rentang = rentangAdegan(sb, subtitle, durasi);
  const [lebarL, tinggiL] = sb.ukuran ?? [1920, 1080];
  const layar: Layar = { lebar: lebarL, tinggi: tinggiL, pita: sb.subtitle !== false ? aturanSubtitle(lebarL, tinggiL).pita : 0 };
  const manifest = path.join(folder, 'peta', 'manifest.jsonl');
  await mkdir(path.join(folder, 'peta'), { recursive: true });

  // 1-2. kelompokkan adegan
  const grup: { adegan: number[]; bbox: BBox }[] = [];
  sb.adegan.forEach((a, i) => {
    const titik = lokasiAdegan(a).map(keLatlon);
    if (!titik.length) throw new Error(`Adegan "${a.id}" tidak menyebut tempat apa pun`);
    const b: BBox = [
      Math.min(...titik.map((p) => p[1])),
      Math.min(...titik.map((p) => p[0])),
      Math.max(...titik.map((p) => p[1])),
      Math.max(...titik.map((p) => p[0])),
    ];
    const g = grup[grup.length - 1];
    if (g) {
      const u = gabungBbox(g.bbox, b);
      if (u[2] - u[0] <= RENTANG_GRUP.bujur && u[3] - u[1] <= RENTANG_GRUP.lintang) {
        g.adegan.push(i);
        g.bbox = u;
        return;
      }
    }
    grup.push({ adegan: [i], bbox: b });
  });

  const indeks: any[] = [];
  for (const [gi, g] of grup.entries()) {
    const id = `w${gi + 1}`;
    const kd = kotakDasar(g.bbox, layar.lebar / layar.tinggi);
    const dasar = metaDari(id, kd, `peta/${id}.jpg`);
    const [W, S, E, N] = dasar.bbox;
    console.log(
      `Peta dasar ${id} (adegan ${g.adegan.map((i) => sb.adegan[i].id).join(', ')}): ` +
        `${kd.lebar}×${kd.tinggi} px, zoom ${kd.z}, ${W.toFixed(1)}..${E.toFixed(1)}°BT, ${S.toFixed(1)}..${N.toFixed(1)}°LU`,
    );

    // 3. jalankan kamera tiap adegan -> butuh peta detail di mana?
    const detailKotak: { k: Kotak; d: number; adegan: string }[] = [];
    for (const i of g.adegan) {
      const a = sb.adegan[i];
      const r = rentang[i];
      const kunci = kunciAdegan(sb, a, r, subtitle, dasar, layar, keLatlon);
      const sampel: { s: number; x0: number; y0: number; x1: number; y1: number }[] = [];
      for (let t = r.mulai; t <= r.selesai; t += 1 / 10) {
        const kam = hitungKamera(kunci, t, r, dasar, layar);
        // area terlihat (lebih luas saat kamera miring/berputar)
        sampel.push({ s: kam.skala, ...areaPandang(kam, layar) });
      }
      for (let d = 2; kd.z + d <= Z_MAKS; d += 2) {
        const pakai = sampel.filter((p) => p.s >= ambangDetail(d));
        if (!pakai.length) break;
        const pad = 0.06;
        let x0 = Math.min(...pakai.map((p) => p.x0)), x1 = Math.max(...pakai.map((p) => p.x1));
        let y0 = Math.min(...pakai.map((p) => p.y0)), y1 = Math.max(...pakai.map((p) => p.y1));
        const px = (x1 - x0) * pad, py = (y1 - y0) * pad;
        x0 = Math.max(0, x0 - px);
        x1 = Math.min(kd.lebar, x1 + px);
        y0 = Math.max(0, y0 - py);
        y1 = Math.min(kd.tinggi, y1 + py);
        let dd = d;
        while (dd > 1 && (x1 - x0) * (y1 - y0) * 4 ** dd > PIKSEL_DETAIL_MAKS) dd--;
        if (dd < d) console.warn(`  adegan ${a.id}: area detail terlalu luas, zoom detail diturunkan ke +${dd}`);
        const f = 2 ** dd;
        const asalX = Math.floor((kd.asalX + x0) * f), asalY = Math.floor((kd.asalY + y0) * f);
        detailKotak.push({
          d: dd,
          adegan: a.id,
          k: { z: kd.z + dd, asalX, asalY, lebar: Math.ceil((kd.asalX + x1) * f) - asalX, tinggi: Math.ceil((kd.asalY + y1) * f) - asalY },
        });
      }
    }
    // gabungkan detail yang hampir sama (adegan berurutan dengan kamera serupa)
    const detailUnik: typeof detailKotak = [];
    for (const dk of detailKotak) {
      const sama = detailUnik.find((u) => {
        if (u.k.z !== dk.k.z) return false;
        const ix = Math.max(0, Math.min(u.k.asalX + u.k.lebar, dk.k.asalX + dk.k.lebar) - Math.max(u.k.asalX, dk.k.asalX));
        const iy = Math.max(0, Math.min(u.k.asalY + u.k.tinggi, dk.k.asalY + dk.k.tinggi) - Math.max(u.k.asalY, dk.k.asalY));
        return ix * iy > 0.6 * Math.min(u.k.lebar * u.k.tinggi, dk.k.lebar * dk.k.tinggi);
      });
      if (!sama) {
        detailUnik.push(dk);
        continue;
      }
      const x0 = Math.min(sama.k.asalX, dk.k.asalX), y0 = Math.min(sama.k.asalY, dk.k.asalY);
      const x1 = Math.max(sama.k.asalX + sama.k.lebar, dk.k.asalX + dk.k.lebar);
      const y1 = Math.max(sama.k.asalY + sama.k.tinggi, dk.k.asalY + dk.k.tinggi);
      if ((x1 - x0) * (y1 - y0) <= PIKSEL_DETAIL_MAKS) {
        sama.k = { ...sama.k, asalX: x0, asalY: y0, lebar: x1 - x0, tinggi: y1 - y0 };
        sama.adegan += ',' + dk.adegan;
      } else detailUnik.push(dk);
    }

    // 4. gambar
    console.log(`  menggambar peta dasar ${id}...`);
    const hasilDasar = await gambarKotak(kd, 1, manifest);
    await copyFile(hasilDasar.jpg, path.join(folder, dasar.gambar));
    const darat = `peta/${id}-darat.png`;
    await copyFile(hasilDasar.darat, path.join(folder, darat));

    const detail: MetaPeta[] = [];
    for (const [j, dk] of detailUnik.entries()) {
      const did = `${id}-d${j + 1}`;
      console.log(
        `  menggambar peta detail ${did} (zoom ${dk.k.z} = dasar +${dk.d}, untuk adegan ${dk.adegan}): ${dk.k.lebar}×${dk.k.tinggi} px`,
      );
      const h = await gambarKotak(dk.k, 2 ** -dk.d, manifest);
      const m = metaDari(did, dk.k, `peta/${did}.webp`);
      await copyFile(h.jpg, path.join(folder, m.gambar));
      detail.push(m);
    }

    // 5. vektor
    const tahun = g.adegan.map((i) => sb.adegan[i].wilayah).filter((x): x is number => typeof x === 'number');
    const vektor = await buatVektor(dasar, tahun, manifest);
    const fileVektor = `peta/${id}.vektor.json`;
    await writeFile(path.join(folder, fileVektor), JSON.stringify(vektor));
    console.log(
      `  vektor: ${vektor.sungai.length} sungai, ${vektor.batas.length} garis batas, ${vektor.negara.length} negara, ` +
        `${vektor.kota.length} kota, wilayah tahun [${Object.keys(vektor.wilayah).join(', ')}]`,
    );

    indeks.push({ id, adegan: g.adegan.map((i) => sb.adegan[i].id), dasar, detail, darat, vektor: fileVektor });
  }
  // 6. peta dunia untuk pembuka globe (sama untuk semua proyek, jadi berikutnya dari cache)
  let globe: MetaPeta[] | undefined;
  if (sb.pembukaGlobe) {
    console.log('Peta dunia untuk pembuka globe...');
    const sisi = 2 ** Z_GLOBE * UBIN;
    const h = await gambarKotak({ z: Z_GLOBE, asalX: 0, asalY: 0, lebar: sisi, tinggi: sisi }, 1, manifest);
    globe = [metaDari('globe', { z: Z_GLOBE, asalX: 0, asalY: 0, lebar: sisi, tinggi: sisi }, 'peta/globe.jpg')];
    await copyFile(h.jpg, path.join(folder, globe[0].gambar));
    // peta antara: 4x lebih luas dari peta dasar pertama, supaya sekelilingnya tetap tajam saat menukik
    const d: MetaPeta = indeks[0].dasar;
    const z = d.zoom - 2;
    if (z > Z_GLOBE) {
      const dunia = 2 ** z * UBIN;
      const cx = (d.asalX + d.lebar / 2) / 4, cy = (d.asalY + d.tinggi / 2) / 4;
      const asalX = Math.max(0, Math.floor(cx - d.lebar / 2)), asalY = Math.max(0, Math.floor(cy - d.tinggi / 2));
      const k = {
        z, asalX, asalY,
        lebar: Math.min(dunia, Math.floor(cx + d.lebar / 2)) - asalX,
        tinggi: Math.min(dunia, Math.floor(cy + d.tinggi / 2)) - asalY,
      };
      const a = await gambarKotak(k, 1, manifest);
      globe.push(metaDari('globe-antara', k, 'peta/globe-antara.jpg'));
      await copyFile(a.jpg, path.join(folder, globe[1].gambar));
    }
  }
  await writeFile(path.join(folder, 'peta', 'peta.json'), JSON.stringify({ versi: 2, wilayah: indeks, globe }, null, 2));
  console.log(`Selesai: ${path.relative(AKAR, path.join(folder, 'peta', 'peta.json'))}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const folderArg = process.argv[2];
  if (!folderArg) {
    console.error('Pakai: npm run peta -- <folder-proyek>');
    process.exit(1);
  }
  buatPeta(path.resolve(folderArg)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
