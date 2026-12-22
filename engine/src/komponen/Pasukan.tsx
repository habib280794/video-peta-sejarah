// Pasukan: banyak simbol kecil dalam formasi grid, warna kubu.
// - Jumlah simbol di layar dibatasi (12–72); angka asli tampil di label.
// - Muncul: tiap simbol "pop" dengan pegas, bergiliran (stagger).
// - Bergerak: barisan belakang sedikit tertinggal; simbol bergoyang kecil seperti berjalan.
// - Buyar (kalah): simbol terpencar ke segala arah, berputar, dan memudar.
import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { usePanggung } from './Panggung';
import { Simbol } from '../simbol/Simbol';
import { acak, posisiPada, sedangBergerak, type Segmen } from '../gerak';
import type { JenisSimbol } from '../tipe';
import { FONT } from '../tema';

export type PasukanSiap = {
  kunci: string;
  awal: [number, number];
  segmen: Segmen[];
  tMulai: number;
  tBuyar: number | null;
  warna: string;
  simbol: JenisSimbol;
  jumlah: number;
  label: string | null;
  arah: number;
};

const UKURAN = 28;
const JARAK = 31;

export const jumlahSimbol = (jumlah: number) => Math.max(12, Math.min(72, Math.round(Math.sqrt(jumlah) * 2.2)));

/** Ukuran formasi + label di layar, relatif terhadap titik pusat pasukan (untuk penata letak). */
export function kotakPasukan(jumlah: number, arah: number, label: string | null, s = 1): [number, number, number, number] {
  const n = jumlahSimbol(jumlah);
  const kolom = Math.ceil(Math.sqrt(n * 1.7));
  const baris = Math.ceil(n / kolom);
  const rad = (arah * Math.PI) / 180;
  const w0 = ((kolom - 0.5) * JARAK + UKURAN) * s, h0 = ((baris - 1) * JARAK * 0.88 + UKURAN) * s;
  const w = Math.abs(w0 * Math.cos(rad)) + Math.abs(h0 * Math.sin(rad));
  const h = Math.abs(w0 * Math.sin(rad)) + Math.abs(h0 * Math.cos(rad));
  let k: [number, number, number, number] = [-w / 2, w / 2, -h / 2, h / 2];
  if (label) {
    const atas = jarakLabel(kolom, baris, rad, s);
    const lw = label.length * 13.5 + 40;
    k = [Math.min(k[0], -lw / 2), Math.max(k[1], lw / 2), k[2], Math.max(k[3], atas + 38)];
  }
  return k;
}

const jarakLabel = (kolom: number, baris: number, rad: number, s: number) =>
  Math.abs(((baris * JARAK * s * 0.88) / 2 + 22) * Math.cos(rad)) + Math.abs(((kolom * JARAK * s) / 2) * Math.sin(rad));

/** skala: ukuran formasi relatif (mengecil saat kamera jauh, lihat skalaBenda di Video.tsx). */
export const Pasukan: React.FC<{ p: PasukanSiap; t: number; geser?: [number, number]; skala?: number }> = ({
  p,
  t,
  geser = [0, 0],
  skala: s = 1,
}) => {
  const { fps } = useVideoConfig();
  const { latlonKeLayar: llKeLayar } = usePanggung();
  const latlonKeLayar = (ll: [number, number]): [number, number] => {
    const [x, y] = llKeLayar(ll);
    return [x + geser[0], y + geser[1]];
  };
  if (t < p.tMulai) return null;

  const seed = [...p.kunci].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) | 0;
  const n = jumlahSimbol(p.jumlah);
  const kolom = Math.ceil(Math.sqrt(n * 1.7));
  const baris = Math.ceil(n / kolom);
  const rad = (p.arah * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const bergerak = sedangBergerak(p.segmen, t);

  const simbol: React.ReactNode[] = [];

  // Arah gerak di layar (satuan): dari posisi 0,3 s lalu ke sekarang. Dipakai supaya yang tertinggal
  // adalah barisan BELAKANG menurut arah jalan (dulu selalu baris bawah -> formasi memampat saat
  // berjalan ke bawah layar).
  const [hx0, hy0] = latlonKeLayar(posisiPada(p.awal, p.segmen, t - 0.3));
  const [hx1, hy1] = latlonKeLayar(posisiPada(p.awal, p.segmen, t));
  const hp = Math.hypot(hx1 - hx0, hy1 - hy0);
  const [ux, uy] = hp > 0.5 ? [(hx1 - hx0) / hp, (hy1 - hy0) / hp] : [0, -1];
  const rentang = Math.max(1, (Math.max(kolom, baris) * JARAK * s) / 2);

  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / kolom), c = i % kolom;
    const diBarisIni = r === baris - 1 ? n - r * kolom : kolom;
    // grid dengan baris selang-seling sedikit bergeser + ketidakrapian kecil
    let ox = ((c - (diBarisIni - 1) / 2 + (r % 2 ? 0.25 : -0.25)) * JARAK + (acak(seed, i) - 0.5) * 5) * s;
    let oy = ((r - (baris - 1) / 2) * JARAK * 0.88 + (acak(seed, i + 999) - 0.5) * 5) * s;
    [ox, oy] = [ox * cos - oy * sin, ox * sin + oy * cos];

    // barisan belakang (menurut arah gerak) tertinggal sedikit: depan 0 s, paling belakang ±0,3 s
    const belakang = Math.min(1, Math.max(0, (1 - (ox * ux + oy * uy) / rentang) / 2));
    const tunda = belakang * 0.3 + acak(seed, i + 77) * 0.05;
    const [x0, y0] = latlonKeLayar(posisiPada(p.awal, p.segmen, t - tunda));
    let x = x0 + ox, y = y0 + oy;
    if (bergerak) y += Math.sin(t * 13 + i * 1.7) * 1.6;

    // muncul bergiliran dengan pegas
    const tunggu = (i / n) * 0.7 + acak(seed, i + 5) * 0.15;
    const skala = spring({ frame: (t - p.tMulai - tunggu) * fps, fps, config: { damping: 11, mass: 0.5, stiffness: 140 } });
    if (skala <= 0.001) continue;

    let putar = 0, opasitas = 1;
    if (p.tBuyar !== null && t > p.tBuyar) {
      const u = t - p.tBuyar - acak(seed, i + 3) * 0.25;
      if (u > 0) {
        const sudut = acak(seed, i + 11) * Math.PI * 2;
        const jauh = (60 + acak(seed, i + 13) * 150) * s;
        const k = 1 - Math.exp(-u * 2.4);
        x += Math.cos(sudut) * jauh * k + ox * 0.6 * k;
        y += Math.sin(sudut) * jauh * k + oy * 0.6 * k;
        putar = (acak(seed, i + 17) - 0.5) * 240 * k;
        const tersisa = acak(seed, i + 19) < 0.25; // sebagian kecil tetap terlihat (tercerai-berai)
        opasitas = tersisa ? Math.max(0.45, 1 - u * 0.4) : Math.max(0, 1 - u / 1.3);
      }
    }
    if (opasitas <= 0.01) continue;
    simbol.push(
      <div
        key={i}
        style={{
          position: 'absolute',
          left: x - UKURAN / 2,
          top: y - UKURAN / 2,
          transform: `scale(${skala * s}) rotate(${putar}deg)`,
          opacity: opasitas,
          filter: 'drop-shadow(0 2px 1.5px rgba(0,0,0,0.55))',
        }}
      >
        <Simbol jenis={p.simbol} warna={p.warna} ukuran={UKURAN} />
      </div>,
    );
  }

  // label jumlah di bawah formasi (hilang saat buyar)
  const [lx, ly] = latlonKeLayar(posisiPada(p.awal, p.segmen, t));
  const labelMasuk = Math.min(
    1,
    spring({ frame: (t - p.tMulai - 0.8) * fps, fps, config: { damping: 14 } }),
    p.tBuyar !== null ? Math.max(0, 1 - (t - p.tBuyar) / 0.6) : 1,
  );

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {simbol}
      {p.label && labelMasuk > 0.01 && (
        <div
          style={{
            position: 'absolute',
            left: lx,
            top: ly + jarakLabel(kolom, baris, rad, s),
            transform: `translateX(-50%) scale(${0.85 + 0.15 * labelMasuk})`,
            opacity: labelMasuk,
            zIndex: 10, // di atas simbol pasukan mana pun (tapi di bawah papan tokoh)
            whiteSpace: 'nowrap',
            fontFamily: FONT.teks,
            fontWeight: 700,
            fontSize: 24,
            color: '#2b2219',
            background: '#f1e6cc',
            border: '2px solid #2b2219',
            borderLeft: `10px solid ${p.warna}`,
            borderRadius: 4,
            padding: '2px 12px 3px 10px',
            boxShadow: '0 3px 6px rgba(0,0,0,0.45)',
          }}
        >
          {p.label}
        </div>
      )}
    </div>
  );
};
