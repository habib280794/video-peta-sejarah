// Muat font lokal (OFL) sebelum frame pertama digambar.
import { continueRender, delayRender } from 'remotion';
import gochi from './font/GochiHand-Regular.ttf';
import noto from './font/NotoSans.ttf';
import amiri from './font/Amiri-Regular.ttf';
import cinzel from './font/Cinzel.ttf';

const daftar: [string, string, FontFaceDescriptors?][] = [
  ['GochiHand', gochi],
  ['NotoSans', noto, { weight: '100 900' }],
  // Amiri: huruf Arab, ﷺ, dan kaligrafi. Juga fallback untuk teks Latin yang memuat ﷺ.
  ['Amiri', amiri],
  // Cinzel: huruf kapital gaya poster untuk nama tokoh dan pita tanggal.
  ['Cinzel', cinzel, { weight: '400 900' }],
];

let sudah = false;
export function muatFont() {
  if (sudah || typeof document === 'undefined') return;
  sudah = true;
  const h = delayRender('Memuat font');
  Promise.all(
    daftar.map(([nama, url, d]) => {
      const f = new FontFace(nama, `url(${url})`, d);
      return f.load().then((x) => document.fonts.add(x));
    }),
  )
    .then(() => continueRender(h))
    .catch((e) => {
      console.error('Gagal memuat font', e);
      continueRender(h);
    });
}
