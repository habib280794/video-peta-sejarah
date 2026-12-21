// Kunci kamera satu adegan (dipakai bersama oleh Video.tsx dan alat/peta.ts,
// supaya alat peta tahu persis bagian mana yang akan didekati kamera).
import type { Adegan, Cue, Lokasi, Storyboard, Tempat } from './tipe';
import { bingkaiKeKunci, susunKunci, type Kunci, type KunciMentah, type Layar } from './kamera';
import { latlonKePiksel, type MetaPeta } from './proyeksi';
import { dariSrt, keDetik, mendahului, type RentangAdegan } from './waktu';

/** Penerjemah lokasi: id tempat atau [lintang, bujur]. */
export const buatKeLatlon =
  (tempat: Record<string, Tempat>) =>
  (l: Lokasi): [number, number] => {
    if (Array.isArray(l)) return l;
    const tp = tempat[l];
    if (!tp) throw new Error(`Tempat "${l}" tidak ada di gazetteer (data/tempat.json) maupun di "tempat" storyboard`);
    return tp.latlon;
  };

export function kunciAdegan(
  sb: Storyboard,
  adegan: Adegan,
  r: RentangAdegan,
  subtitle: Cue[],
  meta: Pick<MetaPeta, 'zoom' | 'asalX' | 'asalY' | 'lebar' | 'tinggi'>,
  layar: Layar,
  keLatlon: (l: Lokasi) => [number, number],
): Kunci[] {
  // Sudut berlaku sampai diubah: mulai dari nilai terakhir adegan-adegan sebelumnya.
  const i = sb.adegan.indexOf(adegan);
  let miring = sudutWarisan(sb, i, 'miring');
  let putar = sudutWarisan(sb, i, 'putar');
  const mentah: KunciMentah[] = [...adegan.kamera]
    .map((k) => ({ k, t: keDetik(k.t, subtitle, r) }))
    .sort((a, b) => a.t - b.t)
    .map(({ k, t }) => {
      if (k.miring !== undefined) miring = k.miring;
      if (k.putar !== undefined) putar = k.putar;
      const sudut = { miring: (Math.min(40, Math.max(0, miring)) * Math.PI) / 180, putar: (putar * Math.PI) / 180 };
      const dasar = { t, dariSrt: dariSrt(k.t), lama: k.lama, ...sudut };
      if (k.bingkai?.length) {
        const b = bingkaiKeKunci(k.bingkai.map((l) => latlonKePiksel(keLatlon(l), meta)), meta, layar, sudut);
        return { ...dasar, x: b.x, y: b.y, zoom: Math.max(1, b.zoom * (k.zoom ?? 1)) };
      }
      if (!k.pusat) throw new Error(`Adegan "${adegan.id}": kunci kamera perlu "pusat" atau "bingkai"`);
      const [x, y] = latlonKePiksel(keLatlon(k.pusat), meta);
      return { ...dasar, x, y, zoom: k.zoom ?? 1 };
    });
  return susunKunci(mentah, mendahului(sb), r.mulai);
}

/** Nilai sudut (derajat) terakhir yang ditulis sebelum adegan ke-i; 0 bila belum pernah. */
export function sudutWarisan(sb: Storyboard, i: number, kanal: 'miring' | 'putar'): number {
  for (let j = i - 1; j >= 0; j--) {
    const ks = sb.adegan[j].kamera;
    // urutan tulis = urutan waktu pada storyboard yang wajar; cari dari belakang
    for (let n = ks.length - 1; n >= 0; n--) if (ks[n][kanal] !== undefined) return ks[n][kanal]!;
  }
  return 0;
}

/** Semua lokasi yang disebut sebuah adegan (untuk menghitung wilayah peta). */
export function lokasiAdegan(a: Adegan): Lokasi[] {
  const hasil: Lokasi[] = [];
  for (const k of a.kamera) {
    if (k.pusat) hasil.push(k.pusat);
    if (k.bingkai) hasil.push(...k.bingkai);
  }
  for (const l of a.label ?? []) hasil.push(l.tempat);
  for (const x of [...(a.tokoh ?? []), ...(a.pasukan ?? [])]) {
    hasil.push(x.di);
    for (const g of x.gerak ?? []) hasil.push(g.ke);
  }
  for (const r of a.rute ?? []) hasil.push(r.dari, r.ke, ...(r.via ?? []));
  return hasil;
}
