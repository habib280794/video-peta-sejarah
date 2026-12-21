// Panggung: gambar peta yang digerakkan kamera. Semua yang menempel di peta
// (label, tokoh, pasukan, rute) membaca kamera dari konteks ini.
import React, { createContext, useContext } from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { keLayar, pusatPandang, type Kamera, type Layar } from '../kamera';
import { latlonKePiksel, type MetaPeta } from '../proyeksi';

type KonteksPanggung = {
  kam: Kamera;
  layar: Layar;
  meta: MetaPeta;
  /** [lintang, bujur] -> [x, y] layar */
  latlonKeLayar: (ll: [number, number]) => [number, number];
};

const Konteks = createContext<KonteksPanggung | null>(null);

export const usePanggung = () => {
  const k = useContext(Konteks);
  if (!k) throw new Error('Komponen ini harus berada di dalam <Panggung>');
  return k;
};

export const Panggung: React.FC<{
  meta: MetaPeta;
  kam: Kamera;
  layar: Layar;
  children?: React.ReactNode;
}> = ({ meta, kam, layar, children }) => {
  const pp = pusatPandang(layar);
  const tx = pp.x - kam.x * kam.skala;
  const ty = pp.y - kam.y * kam.skala;
  const nilai: KonteksPanggung = {
    kam,
    layar,
    meta,
    latlonKeLayar: (ll) => {
      const [px, py] = latlonKePiksel(ll, meta);
      return keLayar(kam, layar, px, py);
    },
  };
  return (
    <AbsoluteFill style={{ backgroundColor: '#3a2a1a', overflow: 'hidden' }}>
      <Img
        src={staticFile(meta.gambar)}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: meta.lebar,
          height: meta.tinggi,
          maxWidth: 'none',
          transformOrigin: '0 0',
          transform: `translate(${tx}px, ${ty}px) scale(${kam.skala})`,
        }}
      />
      {/* vignette lembut: tepi lebih gelap, menegaskan nuansa peta tua */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(25,15,5,0.45) 100%)',
        }}
      />
      <Konteks.Provider value={nilai}>{children}</Konteks.Provider>
    </AbsoluteFill>
  );
};
