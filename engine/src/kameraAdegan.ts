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
  const mentah: KunciMentah[] = adegan.kamera.map((k) => {
    const t = keDetik(k.t, subtitle, r);
    const dasar = { t, dariSrt: dariSrt(k.t), lama: k.lama };
    if (k.bingkai?.length) {
      const b = bingkaiKeKunci(k.bingkai.map((l) => latlonKePiksel(keLatlon(l), meta)), meta, layar);
      return { ...dasar, x: b.x, y: b.y, zoom: Math.max(1, b.zoom * (k.zoom ?? 1)) };
    }
    if (!k.pusat) throw new Error(`Adegan "${adegan.id}": kunci kamera perlu "pusat" atau "bingkai"`);
    const [x, y] = latlonKePiksel(keLatlon(k.pusat), meta);
    return { ...dasar, x, y, zoom: k.zoom ?? 1 };
  });
  return susunKunci(mentah, mendahului(sb), r.mulai);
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
