// Data vektor untuk satu wilayah peta: sungai, batas negara, nama negara, kota modern
// (Natural Earth 10m, domain publik) dan wilayah kekuasaan (data/wilayah/<tahun>.json).
// Semua koordinat diproyeksikan ke piksel peta dasar supaya engine tinggal menggambar.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { bujurKeX, lintangKeY, type MetaPeta } from '../engine/src/proyeksi';
import type { VektorPeta } from '../engine/src/tipe';
import { ada, unduh } from './unduh';

const AKAR = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(AKAR, '.cache', 'ne-vektor');
const SUMBER_NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';

type Fitur = { properties: Record<string, unknown>; geometry: { type: string; coordinates: any } | null };

const cacheGeojson = new Map<string, Fitur[]>();
async function bacaNE(nama: string, manifest: string): Promise<Fitur[]> {
  if (cacheGeojson.has(nama)) return cacheGeojson.get(nama)!;
  const file = path.join(CACHE, `${nama}.geojson`);
  if (!(await ada(file))) console.log(`  mengunduh Natural Earth: ${nama} (sekali saja)`);
  const buf = await unduh(`${SUMBER_NE}/${nama}.geojson`, file, manifest);
  const fitur = JSON.parse(buf.toString('utf8')).features as Fitur[];
  cacheGeojson.set(nama, fitur);
  return fitur;
}

/** Ambil properti tanpa peduli huruf besar/kecil. */
const prop = (f: Fitur, k: string): any => f.properties[k] ?? f.properties[k.toLowerCase()] ?? f.properties[k.toUpperCase()];

/** Penyederhanaan Douglas–Peucker (titik datar [x,y,x,y,...]). */
function sederhanakan(p: number[], tol: number): number[] {
  const n = p.length / 2;
  if (n <= 2) return p;
  const simpan = new Uint8Array(n);
  simpan[0] = simpan[n - 1] = 1;
  const tumpuk: [number, number][] = [[0, n - 1]];
  while (tumpuk.length) {
    const [a, b] = tumpuk.pop()!;
    const ax = p[a * 2], ay = p[a * 2 + 1], bx = p[b * 2], by = p[b * 2 + 1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    let maks = -1, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((p[i * 2] - ax) * dy - (p[i * 2 + 1] - ay) * dx) / L;
      if (d > maks) (maks = d), (idx = i);
    }
    if (maks > tol) {
      simpan[idx] = 1;
      tumpuk.push([a, idx], [idx, b]);
    }
  }
  const h: number[] = [];
  for (let i = 0; i < n; i++) if (simpan[i]) h.push(Math.round(p[i * 2] * 10) / 10, Math.round(p[i * 2 + 1] * 10) / 10);
  return h;
}

export async function buatVektor(
  meta: MetaPeta,
  tahunWilayah: number[],
  manifest: string,
): Promise<VektorPeta> {
  const z = meta.zoom;
  const ke = (lon: number, lat: number): [number, number] => [bujurKeX(lon, z) - meta.asalX, lintangKeY(lat, z) - meta.asalY];
  // area potong: peta + margin 15 %
  const mx = meta.lebar * 0.15, my = meta.tinggi * 0.15;
  const didalam = (x: number, y: number) => x > -mx && x < meta.lebar + mx && y > -my && y < meta.tinggi + my;
  const [W, S, E, N] = meta.bbox;
  const dalamBbox = (lon: number, lat: number, m = 0) => lon > W - m && lon < E + m && lat > S - m && lat < N + m;

  /** Proyeksikan garis, potong jadi bagian-bagian yang ada di dalam area. */
  const potongGaris = (coords: [number, number][], tol: number): number[][] => {
    const hasil: number[][] = [];
    let cur: number[] = [];
    let sebelum: [number, number] | null = null;
    for (const [lon, lat] of coords) {
      const [x, y] = ke(lon, lat);
      if (didalam(x, y)) {
        if (!cur.length && sebelum) cur.push(...sebelum);
        cur.push(x, y);
      } else if (cur.length) {
        cur.push(x, y);
        hasil.push(cur);
        cur = [];
      }
      sebelum = [x, y];
    }
    if (cur.length >= 4) hasil.push(cur);
    return hasil.map((g) => sederhanakan(g, tol)).filter((g) => g.length >= 4);
  };
  const garisDari = (g: Fitur['geometry']): [number, number][][] =>
    !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];

  // ---------- sungai ----------
  const daftarSungai = JSON.parse(await readFile(path.join(AKAR, 'data', 'sungai.json'), 'utf8'));
  const namaSungai: VektorPeta['namaSungai'] = {};
  for (const [k, v] of Object.entries<any>(daftarSungai)) {
    if (k.startsWith('_')) continue;
    for (const n of v.ne) namaSungai[n] = { kuno: v.kuno, modern: v.modern };
  }
  const sungai: VektorPeta['sungai'] = [];
  for (const f of await bacaNE('ne_10m_rivers_lake_centerlines', manifest)) {
    const r = Number(prop(f, 'scalerank') ?? 9);
    const n = String(prop(f, 'name') ?? '');
    if (r > 9 && !namaSungai[n]) continue;
    const g = garisDari(f.geometry).flatMap((c) => potongGaris(c, 0.3));
    if (g.length) sungai.push({ n, r, g });
  }

  // ---------- negara: batas (dari tepi bersama poligon) + nama ----------
  const negaraF = await bacaNE('ne_10m_admin_0_countries_idn', manifest);
  const kunciT = (p: number[]) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
  const cincinNegara: { id: number; cincin: [number, number][] }[] = [];
  negaraF.forEach((f, id) => {
    const g = f.geometry;
    if (!g) return;
    const poli: [number, number][][][] = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const pl of poli)
      for (const c of pl) {
        // lewati cincin yang jauh dari area
        let dekat = false;
        for (const [lon, lat] of c) if (dalamBbox(lon, lat, 3)) { dekat = true; break; }
        if (dekat) cincinNegara.push({ id, cincin: c });
      }
  });
  const pemilik = new Map<string, Set<number>>();
  for (const { id, cincin } of cincinNegara)
    for (const p of cincin) {
      const k = kunciT(p);
      if (!pemilik.has(k)) pemilik.set(k, new Set());
      pemilik.get(k)!.add(id);
    }
  const sudah = new Set<string>();
  const batasLonLat: [number, number][][] = [];
  for (const { id, cincin } of cincinNegara) {
    let cur: [number, number][] = [];
    for (let i = 0; i + 1 < cincin.length; i++) {
      const a = cincin[i], b = cincin[i + 1];
      const ka = kunciT(a), kb = kunciT(b);
      const pa = pemilik.get(ka)!, pb = pemilik.get(kb)!;
      // tepi bersama: kedua ujung dimiliki negara lain yang sama
      let bersama = false;
      for (const o of pa) if (o !== id && pb.has(o)) { bersama = true; break; }
      const ks = ka < kb ? ka + '|' + kb : kb + '|' + ka;
      if (bersama && !sudah.has(ks)) {
        sudah.add(ks);
        if (!cur.length) cur.push(a);
        cur.push(b);
      } else if (cur.length) {
        batasLonLat.push(cur);
        cur = [];
      }
    }
    if (cur.length) batasLonLat.push(cur);
  }
  const batas = batasLonLat.flatMap((c) => potongGaris(c, 0.3));

  const negara: VektorPeta['negara'] = [];
  for (const f of negaraF) {
    const lx = Number(prop(f, 'LABEL_X')), ly = Number(prop(f, 'LABEL_Y'));
    if (!dalamBbox(lx, ly)) continue;
    const [x, y] = ke(lx, ly);
    negara.push({ nama: String(prop(f, 'NAME_ID') || prop(f, 'NAME')), x, y, rank: Number(prop(f, 'LABELRANK') ?? 5) });
  }

  // ---------- kota modern ----------
  const kota: VektorPeta['kota'] = [];
  for (const f of await bacaNE('ne_10m_populated_places', manifest)) {
    const lat = Number(prop(f, 'LATITUDE')), lon = Number(prop(f, 'LONGITUDE'));
    if (!dalamBbox(lon, lat)) continue;
    const rank = Number(prop(f, 'SCALERANK') ?? 10);
    const ibukota = Number(prop(f, 'ADM0CAP') ?? 0) === 1;
    if (rank > 3 && !ibukota) continue;
    const [x, y] = ke(lon, lat);
    kota.push({ nama: String(prop(f, 'NAME_ID') || prop(f, 'NAME')), x, y, rank, ibukota });
  }

  // ---------- wilayah kekuasaan ----------
  const wilayah: VektorPeta['wilayah'] = {};
  for (const th of [...new Set(tahunWilayah)]) {
    const file = path.join(AKAR, 'data', 'wilayah', `${th}.json`);
    if (!(await ada(file))) throw new Error(`Data wilayah tahun ${th} belum ada (${path.relative(AKAR, file)})`);
    const d = JSON.parse(await readFile(file, 'utf8'));
    wilayah[th] = {
      judul: d.judul,
      label: d.label ?? 'batas perkiraan',
      kredit: d.kredit ?? `Wilayah ${th}: batas perkiraan`,
      daftar: d.wilayah.map((w: any) => ({
        id: w.id,
        nama: w.nama,
        warna: w.warna,
        cincin: w.cincin.flatMap(([lat, lon]: [number, number]) => ke(lon, lat).map((v) => Math.round(v * 10) / 10)),
        label: w.label.map(([lat, lon]: [number, number]) => ke(lon, lat)),
      })),
    };
  }

  return { sungai, namaSungai, batas, negara, kota, wilayah };
}
