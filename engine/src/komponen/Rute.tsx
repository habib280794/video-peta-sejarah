// Rute: panah lengkung yang tergambar perlahan, lalu label jarak (km) di tengahnya.
// Lengkungan dihitung di piksel peta (lalu diproyeksikan), jadi ikut kamera dengan benar.
// Jarak = panjang lintasan yang digambar, diukur dengan rumus lingkaran besar.
import React, { useMemo } from 'react';
import { interpolate, spring, useVideoConfig } from 'remotion';
import { usePanggung } from './Panggung';
import { jarakKm, latlonKePiksel, xKeBujur, yKeLintang, type MetaPeta } from '../proyeksi';
import { keLayar, type Kamera, type Layar } from '../kamera';
import { FONT, WARNA } from '../tema';

export type RuteSiap = {
  kunci: string;
  titik: [number, number][]; // [lintang, bujur]: dari, via..., ke
  warna: string | null;
  tMulai: number;
  lama: number;
  lengkung: number;
  jarak: boolean;
};

const N = 80; // titik sampel sepanjang lintasan

/** Lintasan halus dalam piksel peta: satu titik kontrol tiap ruas (lengkung), atau Catmull-Rom lewat `via`. */
function lintasan(titik: [number, number][], meta: MetaPeta, lengkung: number): [number, number][] {
  const px = titik.map((ll) => latlonKePiksel(ll, meta));
  if (px.length === 2) {
    const [a, b] = px;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const kx = mx - dy * lengkung, ky = my + dx * lengkung; // titik kontrol tegak lurus
    return Array.from({ length: N + 1 }, (_, i) => {
      const u = i / N;
      return [
        (1 - u) ** 2 * a[0] + 2 * (1 - u) * u * kx + u * u * b[0],
        (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * ky + u * u * b[1],
      ];
    });
  }
  // Catmull-Rom melalui semua titik
  const hasil: [number, number][] = [];
  const per = Math.ceil(N / (px.length - 1));
  for (let s = 0; s < px.length - 1; s++) {
    const p0 = px[Math.max(0, s - 1)], p1 = px[s], p2 = px[s + 1], p3 = px[Math.min(px.length - 1, s + 2)];
    for (let i = 0; i < per; i++) {
      const u = i / per, u2 = u * u, u3 = u2 * u;
      hasil.push([0, 1].map((k) =>
        0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3),
      ) as [number, number]);
    }
  }
  hasil.push(px[px.length - 1]);
  return hasil;
}

function panjangKm(jalur: [number, number][], meta: MetaPeta) {
  let total = 0;
  for (let i = 1; i < jalur.length; i++) {
    const a: [number, number] = [yKeLintang(jalur[i - 1][1] + meta.asalY, meta.zoom), xKeBujur(jalur[i - 1][0] + meta.asalX, meta.zoom)];
    const b: [number, number] = [yKeLintang(jalur[i][1] + meta.asalY, meta.zoom), xKeBujur(jalur[i][0] + meta.asalX, meta.zoom)];
    total += jarakKm(a, b);
  }
  return total;
}

const UKURAN_JARAK = 44;

/** Posisi & ukuran label jarak di layar (pusat label), juga dipakai penata letak. */
export function labelJarak(r: RuteSiap, meta: MetaPeta, kam: Kamera, layar: Layar) {
  const jalur = lintasan(r.titik, meta, r.lengkung);
  const tengah = jalur[Math.floor(jalur.length / 2)];
  const sebelah = jalur[Math.floor(jalur.length / 2) + 1];
  const [mx, my] = keLayar(kam, layar, tengah[0], tengah[1]);
  const [sx, sy] = keLayar(kam, layar, sebelah[0], sebelah[1]);
  const nx = -(sy - my), ny = sx - mx;
  const nl = Math.hypot(nx, ny) || 1;
  const sisi = r.lengkung >= 0 ? -1 : 1;
  const teks = `± ${Math.max(5, Math.round(panjangKm(jalur, meta) / 5) * 5)} km`;
  return {
    x: mx + (nx / nl) * 46 * sisi,
    y: my + (ny / nl) * 46 * sisi,
    teks,
    lebar: teks.length * UKURAN_JARAK * 0.42 + 10,
    tinggi: UKURAN_JARAK * 1.15,
  };
}

export const Rute: React.FC<{ r: RuteSiap; t: number; geserLabel?: [number, number] }> = ({ r, t, geserLabel = [0, 0] }) => {
  const { fps } = useVideoConfig();
  const { kam, layar, meta } = usePanggung();
  const jalur = useMemo(() => lintasan(r.titik, meta, r.lengkung), [r.titik, meta, r.lengkung]);

  if (t < r.tMulai) return null;
  const maju = interpolate(t, [r.tMulai, r.tMulai + r.lama], [0, 1], {
    extrapolateRight: 'clamp',
    easing: (u) => 1 - (1 - u) ** 2.2,
  });
  const nTampil = Math.max(2, Math.round(maju * (jalur.length - 1)) + 1);
  const layarJalur = jalur.slice(0, nTampil).map(([x, y]) => keLayar(kam, layar, x, y));
  const d = layarJalur.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  // kepala panah di ujung yang sedang digambar
  const [ux, uy] = layarJalur[layarJalur.length - 1];
  const [vx, vy] = layarJalur[Math.max(0, layarJalur.length - 4)];
  const sudut = (Math.atan2(uy - vy, ux - vx) * 180) / Math.PI;
  const warna = r.warna ?? WARNA.kapur;

  // label jarak di tengah lintasan, sedikit menjauh dari garis (digeser penata letak bila menabrak)
  const lj = labelJarak(r, meta, kam, layar);
  const lx = lj.x + geserLabel[0], ly = lj.y + geserLabel[1];
  const labelMasuk = r.jarak ? spring({ frame: (t - r.tMulai - r.lama) * fps, fps, config: { damping: 13 } }) : 0;
  const teksJarak = lj.teks;

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
        {/* garis gelap di bawah supaya terbaca di peta terang */}
        <path d={d} fill="none" stroke="rgba(30,20,10,0.55)" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} fill="none" stroke={warna} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'url(#kapur)' }} />
        <g transform={`translate(${ux},${uy}) rotate(${sudut})`}>
          <path d="M8,0 L-16,-13 L-10,0 L-16,13 Z" fill="rgba(30,20,10,0.6)" transform="translate(1.5,2)" />
          <path d="M8,0 L-16,-13 L-10,0 L-16,13 Z" fill={warna} stroke="rgba(30,20,10,0.7)" strokeWidth={1.5} />
        </g>
      </svg>
      {r.jarak && labelMasuk > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: lx,
            top: ly,
            transform: `translate(-50%, -50%) scale(${labelMasuk})`,
            zIndex: 15, // di atas pasukan, di bawah papan tokoh
            fontFamily: FONT.kapur,
            fontSize: UKURAN_JARAK,
            color: warna,
            whiteSpace: 'nowrap',
            textShadow: '0 2px 6px rgba(30,20,10,0.85)',
          }}
        >
          {teksJarak}
        </div>
      )}
    </div>
  );
};
