// Nama tempat gaya kapur + titik lokasi. Posisi dari koordinat asli lewat kamera.
// Ukuran huruf tetap di layar (tidak ikut membesar saat zoom), dan label memudar
// kalau masuk pita subtitle atau keluar layar.
import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { usePanggung } from './Panggung';
import { FONT, WARNA } from '../tema';
import { TeksCampur } from './TeksCampur';

const UKURAN = { kecil: 58, sedang: 84, besar: 120 } as const;

export const LabelTempat: React.FC<{
  nama: string;
  latlon: [number, number];
  ukuran?: keyof typeof UKURAN;
  sisi?: 'kanan' | 'kiri' | 'atas' | 'bawah';
  /** detik sejak label mulai muncul (negatif = belum muncul); null = langsung tampil penuh */
  sejak: number | null;
}> = ({ nama, latlon, ukuran = 'sedang', sisi = 'kanan', sejak }) => {
  const { fps } = useVideoConfig();
  const { latlonKeLayar, layar } = usePanggung();
  const [x, y] = latlonKeLayar(latlon);

  const muncul =
    sejak === null ? 1 : sejak < 0 ? 0 : spring({ frame: sejak * fps, fps, config: { damping: 14, mass: 0.6 } });
  const fs = UKURAN[ukuran];
  // Perkiraan kotak teks (Gochi Hand ±0.5 em per huruf) untuk menghitung jarak ke tepi.
  const lebarTeks = nama.length * 0.5 * fs;
  const [kiri, kanan, atas, bawah] =
    sisi === 'kanan'
      ? [x - 10, x + 16 + lebarTeks, y - fs * 0.6, y + fs * 0.5]
      : sisi === 'kiri'
        ? [x - 16 - lebarTeks, x + 10, y - fs * 0.6, y + fs * 0.5]
        : sisi === 'atas'
          ? [x - lebarTeks / 2, x + lebarTeks / 2, y - fs * 1.2, y + 10]
          : [x - lebarTeks / 2, x + lebarTeks / 2, y - 10, y + fs * 1.2];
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
  const opasitas = Math.min(1, muncul) * aman;
  if (opasitas <= 0.001) return null;

  const jarak = 16;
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
