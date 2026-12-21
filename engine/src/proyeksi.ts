// Proyeksi lintang-bujur -> piksel peta.
// Semua gambar peta yang dibuat alat/peta.ts memakai Web Mercator (sama dengan
// ubin terrain/citra), jadi satu rumus berlaku untuk semua sumber.
// Dipakai bersama oleh alat (Node) dan engine (Remotion): jangan impor apa pun di sini.

export const UBIN = 256; // ukuran satu ubin dalam piksel

export type MetaPeta = {
  id: string;
  proyeksi: 'webmercator';
  zoom: number; // level zoom ubin yang dipakai
  asalX: number; // piksel dunia (pada level zoom ini) untuk tepi kiri gambar
  asalY: number; // piksel dunia untuk tepi atas gambar
  lebar: number; // ukuran gambar (px)
  tinggi: number;
  bbox: [number, number, number, number]; // [barat, selatan, timur, utara] derajat
  gambar: string; // path relatif ke folder proyek, mis. "peta/hijaz.jpg"
  kredit: string[]; // baris kredit singkat untuk pojok layar
};

/** Bujur -> piksel dunia X pada level zoom z. */
export const bujurKeX = (bujur: number, z: number) =>
  ((bujur + 180) / 360) * 2 ** z * UBIN;

/** Lintang -> piksel dunia Y pada level zoom z. */
export const lintangKeY = (lintang: number, z: number) => {
  const r = (lintang * Math.PI) / 180;
  return ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * 2 ** z * UBIN;
};

/** Piksel dunia X -> bujur. */
export const xKeBujur = (x: number, z: number) => (x / (2 ** z * UBIN)) * 360 - 180;

/** Piksel dunia Y -> lintang. */
export const yKeLintang = (y: number, z: number) => {
  const n = Math.PI * (1 - (2 * y) / (2 ** z * UBIN));
  return (Math.atan(Math.sinh(n)) * 180) / Math.PI;
};

/** [lintang, bujur] -> [x, y] piksel di dalam gambar peta. */
export const latlonKePiksel = (
  [lintang, bujur]: [number, number],
  meta: Pick<MetaPeta, 'zoom' | 'asalX' | 'asalY'>,
): [number, number] => [
  bujurKeX(bujur, meta.zoom) - meta.asalX,
  lintangKeY(lintang, meta.zoom) - meta.asalY,
];

/** Meter per piksel pada lintang tertentu (untuk relief dan label jarak). */
export const meterPerPiksel = (lintang: number, z: number) =>
  (40075016.686 * Math.cos((lintang * Math.PI) / 180)) / (2 ** z * UBIN);

/** Jarak lingkaran besar (km) antara dua titik [lintang, bujur]. */
export const jarakKm = (a: [number, number], b: [number, number]) => {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
};
