// Pita tanggal kiri atas: pita krem dengan ujung terlipat, teks dua baris huruf poster.
// Muncul dengan "membuka gulungan" (melebar dari kiri). Kalau teksnya sama dengan
// adegan sebelumnya, pita langsung tampil (tidak dianimasikan ulang).
import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { FONT } from '../tema';
import { TeksCampur } from './TeksCampur';

const KREM = '#ecdcb4';
const TINTA = '#3a2a18';

export const PitaTanggal: React.FC<{ teks: string; sejak: number | null }> = ({ teks, sejak }) => {
  const { fps } = useVideoConfig();
  const buka = sejak === null ? 1 : spring({ frame: sejak * fps, fps, config: { damping: 16, stiffness: 120 } });
  if (buka <= 0.001) return null;
  const baris = teks.split('\n');
  const panjang = Math.max(...baris.map((b) => b.length));
  const lebar = Math.max(220, panjang * 17 + 70);
  const tinggi = baris.length > 1 ? 74 : 50;
  const ekor = 26;

  return (
    <div
      style={{
        position: 'absolute',
        left: 26,
        top: 22,
        width: lebar + ekor * 2,
        height: tinggi + 14,
        transformOrigin: '0 50%',
        transform: `scaleX(${buka})`,
        opacity: Math.min(1, buka * 2),
        filter: 'drop-shadow(0 4px 5px rgba(0,0,0,0.5))',
      }}
    >
      <svg width={lebar + ekor * 2} height={tinggi + 14} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* ekor kiri & kanan (di belakang, lebih gelap) */}
        <path d={`M0,14 L${ekor + 6},14 L${ekor + 6},${tinggi + 14} L0,${tinggi + 14} L12,${tinggi / 2 + 14} Z`} fill="#c9b27f" stroke={TINTA} strokeWidth={1.5} />
        <path
          d={`M${lebar + ekor * 2},14 L${lebar + ekor - 6},14 L${lebar + ekor - 6},${tinggi + 14} L${lebar + ekor * 2},${tinggi + 14} L${lebar + ekor * 2 - 12},${tinggi / 2 + 14} Z`}
          fill="#c9b27f"
          stroke={TINTA}
          strokeWidth={1.5}
        />
        {/* lipatan */}
        <path d={`M${ekor + 6},${tinggi + 14} L${ekor + 6},${tinggi + 6} L${ekor + 14},${tinggi + 6} Z`} fill="#8f7a4e" />
        <path d={`M${lebar + ekor - 6},${tinggi + 14} L${lebar + ekor - 6},${tinggi + 6} L${lebar + ekor - 14},${tinggi + 6} Z`} fill="#8f7a4e" />
        {/* badan pita, sedikit melengkung */}
        <path
          d={`M${ekor + 6},6 Q${(lebar + ekor * 2) / 2},0 ${lebar + ekor - 6},6 L${lebar + ekor - 6},${tinggi + 6} Q${(lebar + ekor * 2) / 2},${tinggi} ${ekor + 6},${tinggi + 6} Z`}
          fill={KREM}
          stroke={TINTA}
          strokeWidth={2}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: ekor + 6,
          top: 4,
          width: lebar - 12,
          height: tinggi,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: FONT.poster,
          fontWeight: 800,
          fontSize: 24,
          lineHeight: 1.12,
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          color: TINTA,
          whiteSpace: 'nowrap',
        }}
      >
        {baris.map((b, i) => (
          <div key={i} style={i > 0 ? { fontSize: 20, fontWeight: 700 } : undefined}>
            <TeksCampur teks={b} />
          </div>
        ))}
      </div>
    </div>
  );
};
