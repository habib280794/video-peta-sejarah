// Panggung: peta yang digerakkan kamera. Semua yang menempel di peta
// (label, tokoh, pasukan, rute) membaca kamera dari konteks ini.
//
// Dua ruang gambar:
//  - RUANG PETA (piksel peta dasar, ikut transform kamera): gambar dasar, peta detail, dan
//    `lapisPeta` (garis sungai, batas, arsiran wilayah).
//  - RUANG LAYAR (children): label, tokoh, pasukan, ... diposisikan lewat latlonKeLayar.
import React, { createContext, useContext } from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { ambangDetail, keLayar, pusatPandang, type Kamera, type Layar } from '../kamera';
import { latlonKePiksel, type MetaPeta } from '../proyeksi';
import type { WilayahPeta } from '../tipe';

type KonteksPanggung = {
  kam: Kamera;
  layar: Layar;
  meta: MetaPeta;
  /** [lintang, bujur] -> [x, y] layar */
  latlonKeLayar: (ll: [number, number]) => [number, number];
  /** piksel peta dasar -> [x, y] layar */
  petaKeLayar: (px: number, py: number) => [number, number];
};

const Konteks = createContext<KonteksPanggung | null>(null);

export const usePanggung = () => {
  const k = useContext(Konteks);
  if (!k) throw new Error('Komponen ini harus berada di dalam <Panggung>');
  return k;
};

const halus = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Tepi peta detail dihaluskan supaya sambungannya dengan peta dasar tidak terlihat. */
const TEPI_HALUS =
  'linear-gradient(to right, transparent 0, #000 6%, #000 94%, transparent 100%), ' +
  'linear-gradient(to bottom, transparent 0, #000 6%, #000 94%, transparent 100%)';

export const Panggung: React.FC<{
  wilayah: WilayahPeta;
  kam: Kamera;
  layar: Layar;
  lapisPeta?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ wilayah, kam, layar, lapisPeta, children }) => {
  const meta = wilayah.dasar;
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
    petaKeLayar: (px, py) => keLayar(kam, layar, px, py),
  };

  // area pandang dalam piksel peta dasar (untuk melewati peta detail yang tidak terlihat)
  const v0x = kam.x - pp.x / kam.skala, v1x = kam.x + (layar.lebar - pp.x) / kam.skala;
  const v0y = kam.y - pp.y / kam.skala, v1y = kam.y + (layar.tinggi - pp.y) / kam.skala;

  return (
    <AbsoluteFill style={{ backgroundColor: '#3a2a1a', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: meta.lebar,
          height: meta.tinggi,
          transformOrigin: '0 0',
          transform: `translate(${tx}px, ${ty}px) scale(${kam.skala})`,
        }}
      >
        <Img
          src={staticFile(meta.gambar)}
          style={{ position: 'absolute', left: 0, top: 0, width: meta.lebar, height: meta.tinggi, maxWidth: 'none' }}
        />
        {[...wilayah.detail]
          .sort((a, b) => a.zoom - b.zoom)
          .map((d) => {
            const lv = d.zoom - meta.zoom;
            const op = halus(ambangDetail(lv), ambangDetail(lv) * (4 / 3), kam.skala);
            const f = 2 ** lv;
            const x = d.asalX / f - meta.asalX, y = d.asalY / f - meta.asalY;
            const w = d.lebar / f, h = d.tinggi / f;
            const terlihat = x < v1x && x + w > v0x && y < v1y && y + h > v0y;
            if (op <= 0.001 || !terlihat) return null;
            return (
              <Img
                key={d.id}
                src={staticFile(d.gambar)}
                style={{
                  position: 'absolute',
                  left: x,
                  top: y,
                  width: w,
                  height: h,
                  maxWidth: 'none',
                  opacity: op,
                  maskImage: TEPI_HALUS,
                  maskComposite: 'intersect',
                  WebkitMaskImage: TEPI_HALUS,
                  WebkitMaskComposite: 'source-in',
                }}
              />
            );
          })}
        {lapisPeta}
      </div>
      <Konteks.Provider value={nilai}>{children}</Konteks.Provider>
    </AbsoluteFill>
  );
};
