// Pembuka globe: bola dunia berputar, lalu kamera menukik ke peta adegan pertama.
// Fungsi murni (tanpa React): kedudukan globe pada waktu t.
import type { Kamera, Layar } from './kamera';
import { UBIN, xKeBujur, yKeLintang, type MetaPeta } from './proyeksi';
import type { Storyboard } from './tipe';

export const LAMA_GLOBE = 5;
/** Detik terakhir pembuka: globe (sudah berimpit dengan peta) memudar ke peta sebenarnya. */
export const PUDAR_GLOBE = 0.6;

/** Lama pembuka globe (detik); 0 = tanpa pembuka. */
export const lamaPembuka = (sb: Pick<Storyboard, 'pembukaGlobe'>) =>
  sb.pembukaGlobe ? sb.pembukaGlobe.lama ?? LAMA_GLOBE : 0;

const RAD = Math.PI / 180;
const halus = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * u * (u * (6 * u - 15) + 10);
};

export type KeadaanGlobe = {
  /** pusat pandang (radian) */
  lintang: number;
  bujur: number;
  /** jari-jari bola di layar (px) */
  jari: number;
  /** 0 = bola, 1 = berimpit persis dengan peta datar */
  datar: number;
  opasitas: number;
};

/**
 * Globe pada waktu t. Tujuannya selalu kamera peta saat itu juga (`kam`), jadi di akhir
 * tukikan gambar globe berimpit dengan peta adegan pertama tanpa lompatan.
 */
export function hitungGlobe(sb: Storyboard, t: number, kam: Kamera, meta: MetaPeta, layar: Layar): KeadaanGlobe | null {
  const lama = lamaPembuka(sb);
  if (!lama || t >= lama) return null;
  const u = Math.min(1, t / (lama - PUDAR_GLOBE));
  const lt1 = yKeLintang(kam.y + meta.asalY, meta.zoom) * RAD;
  const bj1 = xKeBujur(kam.x + meta.asalX, meta.zoom) * RAD;
  // piksel layar per radian permukaan bumi di pusat peta
  const jari1 = ((2 ** meta.zoom * UBIN) / (2 * Math.PI)) * kam.skala / Math.cos(lt1);
  const jari0 = Math.min(layar.lebar, layar.tinggi - layar.pita) * 0.4;

  const dari = sb.pembukaGlobe?.dari;
  const lt0 = dari ? dari[0] * RAD : 12 * RAD;
  // berputar lewat jalan terpendek; bawaan: mulai 100 derajat di timur tujuan
  let beda = dari ? dari[1] * RAD - bj1 : 100 * RAD;
  if (beda > Math.PI) beda -= 2 * Math.PI;
  if (beda < -Math.PI) beda += 2 * Math.PI;
  const putar = 1 - halus(-0.12, 0.72, u); // sudah bergerak sejak frame pertama
  const dekat = halus(0.22, 1, u);
  return {
    lintang: lt1 + (lt0 - lt1) * putar,
    bujur: bj1 + beda * putar,
    jari: Math.exp(Math.log(jari0) + (Math.log(jari1) - Math.log(jari0)) * dekat),
    datar: halus(0.66, 1, u),
    opasitas: 1 - halus(lama - PUDAR_GLOBE, lama, t),
  };
}
