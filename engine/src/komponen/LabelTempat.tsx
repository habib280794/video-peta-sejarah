// Nama tempat gaya kapur + titik lokasi. Posisi dari koordinat asli lewat kamera.
// Ukuran huruf tetap di layar (tidak ikut membesar saat zoom), dan label memudar
// kalau masuk pita subtitle atau keluar layar.
import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { usePanggung } from './Panggung';
import { FONT, WARNA } from '../tema';
import { TeksCampur } from './TeksCampur';

const UKURAN = { kecil: 58, sedang: 84, besar: 120 } as const;
/** Gaya modern: huruf cetak bersih, lebih kecil (seperti atlas modern). */
const UKURAN_MODERN = { kecil: 24, sedang: 34, besar: 46 } as const;

type Sisi = 'kanan' | 'kiri' | 'atas' | 'bawah';

/** Perkiraan kotak label di layar [kiri, kanan, atas, bawah] (termasuk titiknya). */
export function kotakLabel(
  x: number,
  y: number,
  nama: string,
  ukuran: keyof typeof UKURAN = 'sedang',
  sisi: Sisi = 'kanan',
  gaya: 'kapur' | 'modern' = 'kapur',
): [number, number, number, number] {
  const modern = gaya === 'modern';
  const fs = modern ? UKURAN_MODERN[ukuran] : UKURAN[ukuran];
  // Gochi Hand ±0.5 em per huruf; Noto Sans ±0.56
  const lebarTeks = nama.length * (modern ? 0.56 : 0.5) * fs;
  return sisi === 'kanan'
    ? [x - 10, x + 16 + lebarTeks, y - fs * 0.6, y + fs * 0.5]
    : sisi === 'kiri'
      ? [x - 16 - lebarTeks, x + 10, y - fs * 0.6, y + fs * 0.5]
      : sisi === 'atas'
        ? [x - lebarTeks / 2, x + lebarTeks / 2, y - fs * 1.2, y + 10]
        : [x - lebarTeks / 2, x + lebarTeks / 2, y - 10, y + fs * 1.2];
}

export const LabelTempat: React.FC<{
  nama: string;
  latlon: [number, number];
  ukuran?: keyof typeof UKURAN;
  sisi?: Sisi;
  /** detik sejak label mulai muncul (negatif = belum muncul); null = langsung tampil penuh */
  sejak: number | null;
  /** "kapur" (peta kuno, bawaan) atau "modern" */
  gaya?: 'kapur' | 'modern';
  /** pengali opasitas dari luar (transisi dulu-sekarang) */
  opasitasLuar?: number;
}> = ({ nama, latlon, ukuran = 'sedang', sisi = 'kanan', sejak, gaya = 'kapur', opasitasLuar = 1 }) => {
  const { fps } = useVideoConfig();
  const { latlonKeLayar, layar } = usePanggung();
  const [x, y] = latlonKeLayar(latlon);
  const modern = gaya === 'modern';

  const muncul =
    sejak === null ? 1 : sejak < 0 ? 0 : spring({ frame: sejak * fps, fps, config: { damping: 14, mass: 0.6 } });
  const fs = modern ? UKURAN_MODERN[ukuran] : UKURAN[ukuran];
  // Perkiraan kotak teks untuk menghitung jarak ke tepi.
  const [kiri, kanan, atas, bawah] = kotakLabel(x, y, nama, ukuran, sisi, gaya);
  // Pudar sebelum terpotong tepi layar, masuk pita subtitle, atau menabrak kredit di atas.
  // Kredit peta ada di kanan atas (±760 px); di luar area itu label boleh dekat ke tepi atas.
  const BATAS_ATAS = kanan > layar.lebar - 760 ? 52 : 8;
  // Bagian atas pita subtitle transparan; label boleh masuk sedikit (±30 px) sebelum memudar.
  const BATAS_BAWAH = layar.tinggi - layar.pita + (layar.pita ? 30 : -8);
  const RAMP = 20;
  const aman = Math.min(
    1,
    Math.max(0, (BATAS_BAWAH - bawah) / RAMP),
    Math.max(0, (atas - BATAS_ATAS) / RAMP),
    Math.max(0, (kiri - 8) / RAMP),
    Math.max(0, (layar.lebar - 8 - kanan) / RAMP),
  );
  const opasitas = Math.min(1, muncul) * aman * opasitasLuar;
  if (opasitas <= 0.001) return null;

  const jarak = modern ? 12 : 16;
  const posisi: React.CSSProperties =
    sisi === 'kanan'
      ? { left: x + jarak, top: y, transform: 'translateY(-55%)' }
      : sisi === 'kiri'
        ? { right: layar.lebar - x + jarak, top: y, transform: 'translateY(-55%)' }
        : sisi === 'atas'
          ? { left: x, bottom: layar.tinggi - y + jarak * 0.6, transform: 'translateX(-50%)' }
          : { left: x, top: y + jarak * 0.6, transform: 'translateX(-50%)' };

  const teks: React.CSSProperties = {
    position: 'absolute',
    ...posisi,
    fontFamily: FONT.kapur,
    fontSize: fs,
    lineHeight: 1,
    whiteSpace: 'nowrap',
    letterSpacing: '0.02em',
  };

  if (modern)
    return (
      <div style={{ position: 'absolute', inset: 0, opacity: opasitas, zIndex: 5 }}>
        {/* titik kota modern: kotak kecil */}
        <div
          style={{
            position: 'absolute',
            left: x - 6,
            top: y - 6,
            width: 12,
            height: 12,
            background: '#2b1d12',
            boxShadow: '0 0 0 2px #fbf5e6, 0 1px 4px rgba(0,0,0,0.6)',
          }}
        />
        <div
          style={{
            ...teks,
            fontFamily: FONT.teks,
            fontWeight: 600,
            letterSpacing: '0.01em',
            color: '#fbf6ea',
            textShadow:
              '0 0 3px rgba(30,20,12,0.95), 0 0 6px rgba(30,20,12,0.8), 1px 1px 0 rgba(30,20,12,0.9), -1px -1px 0 rgba(30,20,12,0.9)',
          }}
        >
          <TeksCampur teks={nama} />
        </div>
      </div>
    );

  return (
    // zIndex: nama tempat di atas simbol pasukan, di bawah label pasukan & papan tokoh
    <div style={{ position: 'absolute', inset: 0, opacity: opasitas, zIndex: 5 }}>
      {/* titik lokasi */}
      <div
        style={{
          position: 'absolute',
          left: x - 9,
          top: y - 9,
          width: 18,
          height: 18,
          borderRadius: '50%',
          background: '#1c140c',
          boxShadow: `0 0 0 2.5px ${WARNA.krem}, 0 2px 6px rgba(0,0,0,0.6)`,
          transform: `scale(${0.6 + 0.4 * Math.min(1, muncul)})`,
        }}
      />
      {/* bayangan lembut di bawah huruf supaya terbaca di peta terang */}
      <div
        style={{ ...teks, color: WARNA.bayangan, filter: `blur(${fs * 0.07}px)`, marginTop: fs * 0.05, marginLeft: fs * 0.03 }}
      >
        <TeksCampur teks={nama} />
      </div>
      {/* huruf kapur (ditebalkan dengan garis tepi warna sama, lalu dikasarkan filter) */}
      <div
        style={{
          ...teks,
          color: WARNA.kapur,
          WebkitTextStroke: `${Math.max(1.5, fs * 0.03)}px ${WARNA.kapur}`,
          filter: 'url(#kapur)',
        }}
      >
        <TeksCampur teks={nama} />
      </div>
    </div>
  );
};
