// Lapisan vektor di RUANG PETA (ikut transform kamera): arsiran wilayah kekuasaan,
// sungai, dan batas negara modern. Tebal garis dibagi skala kamera supaya tetap
// sama tebalnya di layar berapa pun zoom-nya.
import React, { useEffect, useMemo, useState } from 'react';
import { cancelRender, continueRender, delayRender, staticFile } from 'remotion';
import type { VektorPeta } from '../tipe';
import { ubahTerang } from '../tema';

const titikKePath = (g: number[]) => {
  let d = `M${g[0]} ${g[1]}`;
  for (let i = 2; i < g.length; i += 2) d += `L${g[i]} ${g[i + 1]}`;
  return d;
};

/** Tunggu gambar selesai dimuat sebelum frame diambil (dipakai untuk masker darat di dalam SVG). */
const gambarSiap = new Set<string>();
function useGambarSiap(src: string) {
  const [pegangan] = useState(() => (gambarSiap.has(src) ? null : delayRender(`memuat ${src}`)));
  useEffect(() => {
    if (pegangan === null) return;
    const img = new Image();
    img.onload = () => {
      img
        .decode()
        .catch(() => undefined)
        .then(() => {
          gambarSiap.add(src);
          continueRender(pegangan);
        });
    };
    img.onerror = () => cancelRender(new Error(`Gagal memuat ${src}`));
    img.src = src;
  }, [pegangan, src]);
}

export type KeadaanLapis = {
  /** skala kamera (px layar per px peta dasar) */
  s: number;
  /** 0..1 bagian garis batas negara yang sudah tergambar */
  batas: number;
  /** opasitas lapisan wilayah kekuasaan */
  wilayah: number;
  /** tahun wilayah yang tampil (kunci di vektor.wilayah) */
  tahun: number | null;
  sungai: boolean;
};

export const LapisPeta: React.FC<{
  vektor: VektorPeta;
  lebar: number;
  tinggi: number;
  darat: string;
  k: KeadaanLapis;
}> = ({ vektor, lebar, tinggi, darat, k }) => {
  const srcDarat = staticFile(darat);
  useGambarSiap(srcDarat);
  const s = k.s;

  const sungai = useMemo(() => {
    const kelas: Record<string, string[]> = { besar: [], sedang: [], kecil: [] };
    for (const r of vektor.sungai) {
      const c = vektor.namaSungai[r.n] || r.r <= 5 ? 'besar' : r.r <= 7 ? 'sedang' : 'kecil';
      for (const g of r.g) kelas[c].push(titikKePath(g));
    }
    return { besar: kelas.besar.join(''), sedang: kelas.sedang.join(''), kecil: kelas.kecil.join('') };
  }, [vektor]);
  const batas = useMemo(() => vektor.batas.map(titikKePath), [vektor]);
  const data = k.tahun !== null ? vektor.wilayah[k.tahun] : undefined;

  return (
    <svg
      width={lebar}
      height={tinggi}
      viewBox={`0 0 ${lebar} ${tinggi}`}
      style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}
    >
      <defs>
        <mask id="masker-darat" maskUnits="userSpaceOnUse" x={0} y={0} width={lebar} height={tinggi}>
          <image href={srcDarat} x={0} y={0} width={lebar} height={tinggi} preserveAspectRatio="none" />
        </mask>
        {data?.daftar.map((w) => (
          <pattern
            key={w.id}
            id={`arsir-${w.id}`}
            patternUnits="userSpaceOnUse"
            width={15 / s}
            height={15 / s}
            patternTransform="rotate(40)"
          >
            <rect width={15 / s} height={15 / s} fill={w.warna} fillOpacity={0.13} />
            <line x1={0} y1={0} x2={0} y2={15 / s} stroke={w.warna} strokeWidth={3.2 / s} strokeOpacity={0.42} />
          </pattern>
        ))}
      </defs>

      {/* wilayah kekuasaan: arsiran samar + tepi putus-putus, dipotong garis pantai */}
      {data && k.wilayah > 0.001 && (
        <g mask="url(#masker-darat)" opacity={k.wilayah}>
          {data.daftar.map((w) => (
            <path key={w.id} d={titikKePath(w.cincin) + 'Z'} fill={`url(#arsir-${w.id})`} />
          ))}
          {data.daftar.map((w) => (
            <path
              key={`tepi-${w.id}`}
              d={titikKePath(w.cincin) + 'Z'}
              fill="none"
              stroke={ubahTerang(w.warna, 0.75)}
              strokeOpacity={0.85}
              strokeWidth={2.6 / s}
              strokeDasharray={`${11 / s} ${7 / s}`}
              strokeLinejoin="round"
            />
          ))}
        </g>
      )}

      {/* sungai */}
      {k.sungai && (
        <g fill="none" stroke="#4a7385" strokeLinecap="round" strokeLinejoin="round" opacity={0.92}>
          <path d={sungai.kecil} strokeWidth={1.2 / s} strokeOpacity={0.6} />
          <path d={sungai.sedang} strokeWidth={1.9 / s} strokeOpacity={0.8} />
          <path d={sungai.besar} strokeWidth={2.8 / s} />
        </g>
      )}

      {/* batas negara modern: tergambar seperti goresan pena saat transisi */}
      {k.batas > 0.001 && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {batas.map((d, i) => (
            <path
              key={`h${i}`}
              d={d}
              pathLength={1}
              strokeDasharray={`${k.batas} 1`}
              stroke="#f3e8cf"
              strokeOpacity={0.5}
              strokeWidth={6 / s}
            />
          ))}
          {batas.map((d, i) => (
            <path
              key={`b${i}`}
              d={d}
              pathLength={1}
              strokeDasharray={`${k.batas} 1`}
              stroke="#3a2618"
              strokeOpacity={0.9}
              strokeWidth={2.3 / s}
            />
          ))}
        </g>
      )}
    </svg>
  );
};
