// Warna dan font bersama.
export const WARNA = {
  kapur: '#f6f0e2', // nama tempat
  tinta: '#2b2219', // tinta gelap
  krem: '#f1e6cc', // papan, panel
  bayangan: 'rgba(30, 20, 10, 0.65)',
  subtitle: '#f7f0de',
};

export const FONT = {
  // Amiri tetap di daftar sebagai jaring pengaman; potongan Arab diberi Amiri eksplisit oleh <TeksCampur>.
  kapur: 'GochiHand, Amiri, cursive',
  teks: 'NotoSans, Amiri, sans-serif',
  arab: 'Amiri',
  poster: 'Cinzel, Amiri, serif',
};

/** Warna bawaan kubu kalau storyboard tidak menyebut warna. */
export const WARNA_KUBU_BAWAAN = ['#3f7a3a', '#9b2d24', '#2f5f8a', '#8a6a1f'];

/** Gelapkan/terangkan warna hex (f < 1 gelap, f > 1 terang). */
export const ubahTerang = (hex: string, f: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const k = (v: number) => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1))));
  const r = k((n >> 16) & 255), g = k((n >> 8) & 255), b = k(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
};

/** Tinggi pita subtitle (px pada 1080p). Peta & label menghindari area ini. */
export const PITA_SUBTITLE = 130;
