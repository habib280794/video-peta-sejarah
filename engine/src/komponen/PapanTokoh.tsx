// Papan tokoh ala poster, berdiri di atas tiang yang menunjuk lokasinya di peta.
// Tokoh TIDAK digambar wajahnya: Nabi ﷺ = kaligrafi dalam lingkaran bercahaya,
// tokoh lain = siluet tanpa wajah (atau ikon dari pengguna).
import React from 'react';
import { Img, spring, staticFile, useVideoConfig } from 'remotion';
import { usePanggung } from './Panggung';
import { Siluet } from '../simbol/Simbol';
import { TeksCampur, panjangSetara } from './TeksCampur';
import { posisiPada, sedangBergerak, type Segmen } from '../gerak';
import type { Tokoh } from '../tipe';
import { FONT, ubahTerang } from '../tema';

export type TokohSiap = {
  kunci: string;
  tokoh: Tokoh;
  awal: [number, number];
  segmen: Segmen[];
  tMulai: number;
  glow: boolean;
  warnaKubu: string | null;
  geser: [number, number];
};

const LEBAR = 148;
const TINGGI_IKON = 96;
const TIANG = 64;
const EMAS = '#b8913f';
const KREM = '#efe2c2';
const TINTA = '#2b2219';

/**
 * Kotak papan di layar, relatif terhadap ujung bawah tiangnya yang sudah digeser (bx, by):
 * papan berdiri TIANG px di atas titik itu. Untuk penata letak.
 */
export function kotakPapan(tokoh: Tokoh, adaBendera: boolean, s = 1): [number, number, number, number] {
  const panjangKet = tokoh.keterangan ? panjangSetara(tokoh.keterangan) * 9.5 + 20 : 0;
  const w = Math.max(LEBAR + 6, panjangKet);
  const h = 152 + (tokoh.keterangan ? 29 : 0) + (adaBendera ? 28 : 0);
  return [(-w / 2) * s, (w / 2) * s, (-TIANG - h) * s, -TIANG * s];
}
export { TIANG };

/** skala: ukuran papan relatif (mengecil saat kamera jauh, lihat skalaBenda di Video.tsx). */
export const PapanTokoh: React.FC<{ p: TokohSiap; t: number; skala?: number }> = ({ p, t, skala: s = 1 }) => {
  const { fps } = useVideoConfig();
  const { latlonKeLayar } = usePanggung();
  if (t < p.tMulai) return null;

  const [x, y] = latlonKeLayar(posisiPada(p.awal, p.segmen, t));
  const bergerak = sedangBergerak(p.segmen, t);
  const u = t - p.tMulai;
  // tiang tumbuh dulu, lalu papan "pop" dengan pegas
  const tiang = spring({ frame: u * fps, fps, config: { damping: 20, stiffness: 180 } });
  const papan = spring({ frame: (u - 0.12) * fps, fps, config: { damping: 10, mass: 0.6, stiffness: 150 } });
  // saat berjalan papan sedikit bergoyang
  const goyang = bergerak ? Math.sin(t * 9) * 3 : 0;

  const nabi = p.tokoh.jenis === 'nabi';
  const cahaya = nabi || p.glow;
  const bx = x + p.geser[0], by = y + p.geser[1];

  return (
    // zIndex: papan tokoh selalu di atas pasukan dan label pasukan
    <div style={{ position: 'absolute', inset: 0, zIndex: 20 }}>
      {/* titik dasar + tiang */}
      <div
        style={{
          position: 'absolute',
          left: x - 6,
          top: y - 6,
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: p.warnaKubu ?? TINTA,
          border: `2px solid ${TINTA}`,
          opacity: Math.min(1, tiang * 2),
        }}
      />
      <svg style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
        <line
          x1={x}
          y1={y}
          x2={bx}
          y2={y + (by - y) - TIANG * s * tiang}
          stroke={TINTA}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </svg>

      {/* papan */}
      <div
        style={{
          position: 'absolute',
          left: bx,
          top: by - TIANG * s,
          transformOrigin: '50% 100%',
          transform: `translate(-50%, -100%) scale(${papan * s}) rotate(${goyang}deg)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          filter: 'drop-shadow(0 5px 5px rgba(0,0,0,0.5))',
        }}
      >
        {/* cahaya di belakang papan */}
        {cahaya && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '58%',
              width: LEBAR * 2.4,
              height: LEBAR * 2.4,
              transform: `translate(-50%, -50%) scale(${1 + 0.04 * Math.sin(t * 2.2)})`,
              borderRadius: '50%',
              background: nabi
                ? 'radial-gradient(circle, rgba(255,252,235,0.85) 0%, rgba(255,246,210,0.45) 35%, rgba(255,240,200,0) 70%)'
                : 'radial-gradient(circle, rgba(255,226,150,0.6) 0%, rgba(255,215,130,0) 65%)',
              zIndex: -1,
            }}
          />
        )}

        {/* bendera kubu */}
        {p.warnaKubu && (
          <svg width={LEBAR * 0.5} height={30} viewBox="0 0 64 30" style={{ alignSelf: 'flex-start', marginLeft: 10, marginBottom: -2 }}>
            <line x1={4} y1={30} x2={4} y2={1} stroke={TINTA} strokeWidth={3} />
            <path
              d={`M5,2 C20,${-2 + Math.sin(t * 5) * 2} 34,${7 + Math.sin(t * 5 + 1) * 2} 58,3 L58,19 C34,${23 + Math.sin(t * 5 + 1) * 2} 20,${15 + Math.sin(t * 5) * 2} 5,18 Z`}
              fill={p.warnaKubu}
              stroke={TINTA}
              strokeWidth={1.8}
            />
          </svg>
        )}

        {/* papan keterangan (kabilah/peran) */}
        {p.tokoh.keterangan && (
          <div
            style={{
              fontFamily: FONT.teks,
              fontWeight: 700,
              fontSize: 15,
              letterSpacing: '0.04em',
              color: '#2a2622',
              background: 'linear-gradient(#dcdcd6, #b9b8b0)',
              border: `1.5px solid ${TINTA}`,
              borderRadius: 2,
              padding: '1px 8px',
              marginBottom: 4,
              whiteSpace: 'nowrap',
            }}
          >
            <TeksCampur teks={p.tokoh.keterangan} />
          </div>
        )}

        {/* badan papan */}
        <div
          style={{
            width: LEBAR,
            background: `linear-gradient(160deg, ${ubahTerang(KREM, 1.25)} 0%, ${KREM} 45%, #d9c79c 100%)`,
            border: `3px solid ${EMAS}`,
            outline: `2px solid ${TINTA}`,
            borderRadius: 3,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '8px 6px 6px',
          }}
        >
          <div
            style={{
              width: TINGGI_IKON,
              height: TINGGI_IKON,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: nabi ? '50%' : 3,
              background: nabi ? 'radial-gradient(circle at 45% 40%, #3f7342 0%, #244a28 75%)' : '#e8dbbb',
              border: nabi ? `3px solid ${EMAS}` : `1.5px solid ${ubahTerang(TINTA, 1.8)}`,
              boxShadow: nabi ? '0 0 14px 4px rgba(255,250,225,0.85), inset 0 0 10px rgba(0,0,0,0.4)' : 'inset 0 0 8px rgba(80,60,30,0.35)',
              overflow: 'hidden',
            }}
          >
            {nabi ? (
              <span
                dir="rtl"
                style={{
                  fontFamily: FONT.arab,
                  fontSize: 50,
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                  color: '#fffbea',
                  textShadow: '0 0 8px rgba(255,250,220,0.9), 0 0 2px rgba(255,255,255,1)',
                  marginTop: -4,
                }}
              >
                محمد
              </span>
            ) : p.tokoh.gambar ? (
              <Img src={staticFile(p.tokoh.gambar)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <Siluet ukuran={TINGGI_IKON * 0.86} />
            )}
          </div>
          <div
            style={{
              marginTop: 6,
              width: '100%',
              textAlign: 'center',
              fontFamily: FONT.poster,
              fontWeight: 800,
              // nama satu baris; nama panjang dikecilkan supaya muat (Cinzel kapital ±0.85 em per huruf)
              fontSize: Math.max(11, Math.min(17, (LEBAR - 20) / (panjangSetara(p.tokoh.nama) * 0.8))),
              whiteSpace: 'nowrap',
              lineHeight: 1.1,
              letterSpacing: '0.03em',
              textTransform: 'uppercase',
              color: TINTA,
              borderTop: `1.5px solid ${EMAS}`,
              paddingTop: 4,
            }}
          >
            <TeksCampur teks={p.tokoh.nama} />
          </div>
        </div>
      </div>
    </div>
  );
};
