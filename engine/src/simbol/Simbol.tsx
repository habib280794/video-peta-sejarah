// Simbol pasukan. Semua digambar dalam kotak -12..12, diwarnai warna kubu,
// dengan garis tinta gelap dan sorotan kecil supaya terlihat seperti potongan cetak.
import React from 'react';
import type { JenisSimbol } from '../tipe';
import { ubahTerang } from '../tema';

const TINTA = '#1d140b';

const Bentuk: Record<JenisSimbol, (w: string, terang: string, gelap: string) => React.ReactNode> = {
  titik: (w, terang) => (
    <>
      <circle r={9.5} fill={w} stroke={TINTA} strokeWidth={1.6} />
      <circle cx={-3} cy={-3.5} r={3.2} fill={terang} opacity={0.55} />
    </>
  ),
  perisai: (w, terang, gelap) => (
    <>
      <path d="M0,-11 L9,-7.5 L9,0 C9,6.5 4.5,9.8 0,11.5 C-4.5,9.8 -9,6.5 -9,0 L-9,-7.5 Z" fill={w} stroke={TINTA} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M0,-7.5 L0,8.5" stroke={gelap} strokeWidth={1.4} />
      <path d="M-5.5,-5.5 L-1.5,-6.8 L-1.5,1 C-3.5,0.5 -5,-1 -5.5,-3 Z" fill={terang} opacity={0.5} />
    </>
  ),
  bendera: (w, terang) => (
    <>
      <path d="M-6,11 L-6,-11" stroke={TINTA} strokeWidth={2} strokeLinecap="round" />
      <path d="M-5,-10.5 C0,-12 3,-8 9.5,-9 L9.5,0 C3,1 0,-3 -5,-1.5 Z" fill={w} stroke={TINTA} strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M-4,-8.5 C-1,-9.3 1,-7.5 4,-7.6" stroke={terang} strokeWidth={1.4} fill="none" opacity={0.6} />
    </>
  ),
  tombak: (w, terang) => (
    <>
      <path d="M6,11 L6,-5" stroke="#5a3f22" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M6,-12 L9,-4.5 L6,-5.5 L3,-4.5 Z" fill="#cfc6b4" stroke={TINTA} strokeWidth={1} />
      <circle cx={-2.5} cy={2} r={8} fill={w} stroke={TINTA} strokeWidth={1.6} />
      <circle cx={-5} cy={-1} r={2.6} fill={terang} opacity={0.55} />
    </>
  ),
  orang: (w, terang) => (
    <>
      <circle cy={-6.5} r={4.6} fill={w} stroke={TINTA} strokeWidth={1.5} />
      <path d="M-8,11 C-8,1.5 -4,-0.5 0,-0.5 C4,-0.5 8,1.5 8,11 Z" fill={w} stroke={TINTA} strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={-1.5} cy={-8} r={1.6} fill={terang} opacity={0.6} />
    </>
  ),
  unta: (w, terang) => (
    <>
      <path
        d="M-11,3 C-11,-2 -8,-4 -5.5,-2.5 C-4.5,-8 0,-8 1.5,-2.5 C2.5,-3.5 5,-3 6,-6 L6.5,-10.5 L10.5,-9.5 L9.5,-6 C9.5,-1 8,2.5 6.5,3.5 L6.5,11 L4.5,11 L4.5,4.5 L-6.5,4.5 L-6.5,11 L-8.5,11 L-8.5,4 C-10,3.8 -11,3.5 -11,3 Z"
        fill={w}
        stroke={TINTA}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path d="M-4,-3.5 C-3,-6 -0.5,-6 0.5,-3.5" stroke={terang} strokeWidth={1.3} fill="none" opacity={0.6} />
    </>
  ),
  tenda: (w, terang, gelap) => (
    <>
      <path d="M0,-11 L11.5,9.5 L-11.5,9.5 Z" fill={w} stroke={TINTA} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M0,-3 L3.8,9.5 L-3.8,9.5 Z" fill={gelap} />
      <path d="M-2,-7 L-7.5,5" stroke={terang} strokeWidth={1.4} opacity={0.55} />
    </>
  ),
};

/** Simbol tunggal; `ukuran` = lebar di layar (px). */
export const Simbol: React.FC<{ jenis: JenisSimbol; warna: string; ukuran: number }> = ({ jenis, warna, ukuran }) => (
  <svg width={ukuran} height={ukuran} viewBox="-12 -12 24 24" style={{ overflow: 'visible', display: 'block' }}>
    {Bentuk[jenis](warna, ubahTerang(warna, 1.6), ubahTerang(warna, 0.55))}
  </svg>
);

/** Ikon siluet tanpa wajah (kepala + bahu) untuk papan tokoh. */
export const Siluet: React.FC<{ ukuran: number }> = ({ ukuran }) => (
  <svg width={ukuran} height={ukuran} viewBox="-12 -12 24 24" style={{ display: 'block' }}>
    <defs>
      <radialGradient id="siluet-g" cx="40%" cy="30%" r="80%">
        <stop offset="0%" stopColor="#4a3a2a" />
        <stop offset="100%" stopColor="#1f160e" />
      </radialGradient>
    </defs>
    <path d="M-4.6,-7.2 C-4.6,-10.4 -2.4,-12 0,-12 C2.4,-12 4.6,-10.4 4.6,-7.2 C4.6,-3.8 2.6,-1.6 0,-1.6 C-2.6,-1.6 -4.6,-3.8 -4.6,-7.2 Z" fill="url(#siluet-g)" />
    <path d="M-11,12 C-11,3.8 -6.5,0.2 0,0.2 C6.5,0.2 11,3.8 11,12 Z" fill="url(#siluet-g)" />
    <path d="M-5.2,-8.5 C-4.5,-12.5 4.5,-12.5 5.2,-8.5 C3,-10 -3,-10 -5.2,-8.5 Z" fill="#14100a" />
  </svg>
);
