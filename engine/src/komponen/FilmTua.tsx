// Lapisan "film tua" di atas peta: vignette halus, sapuan warna sepia, dan grain.
// Grain berasal dari satu ubin derau (dibuat sekali, ber-seed) yang digeser
// tiap frame dengan posisi dari hash nomor frame: bergerak, tapi deterministik.
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';

const UBIN = 256;

function buatUbinGrain(): string {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = c.height = UBIN;
  const g = c.getContext('2d')!;
  const img = g.createImageData(UBIN, UBIN);
  let s = 0x9e3779b9; // mulberry32, seed tetap
  const acak = () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < UBIN * UBIN; i++) {
    const v = Math.round(128 + (acak() + acak() - 1) * 110);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

const hash = (n: number) => {
  let h = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967295;
};

export const FilmTua: React.FC<{ grain?: number }> = ({ grain = 0.09 }) => {
  const frame = useCurrentFrame();
  const ubin = useMemo(buatUbinGrain, []);
  const gx = Math.floor(hash(frame) * UBIN), gy = Math.floor(hash(frame + 7919) * UBIN);
  return (
    <>
      {/* sapuan warna sepia tipis menyatukan peta, label, dan elemen lain */}
      <AbsoluteFill style={{ backgroundColor: '#7a4f22', mixBlendMode: 'soft-light', opacity: 0.22 }} />
      {/* vignette: tepi dan sudut lebih gelap, lembut */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 80% 75% at 50% 46%, rgba(0,0,0,0) 50%, rgba(28,16,6,0.32) 80%, rgba(20,11,4,0.62) 100%)',
        }}
      />
      {/* grain */}
      {ubin && grain > 0 && (
        <AbsoluteFill
          style={{
            backgroundImage: `url(${ubin})`,
            backgroundRepeat: 'repeat',
            backgroundPosition: `${gx}px ${gy}px`,
            mixBlendMode: 'overlay',
            opacity: grain,
          }}
        />
      )}
    </>
  );
};
