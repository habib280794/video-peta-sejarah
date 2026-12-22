// Label di RUANG LAYAR yang berasal dari data vektor: nama sungai (melengkung mengikuti alur),
// nama negara modern, dan nama wilayah kekuasaan + keterangan "batas perkiraan".
import React from 'react';
import { usePanggung } from './Panggung';
import type { VektorPeta } from '../tipe';
import { FONT, ubahTerang } from '../tema';

/** Batas area aman label (px layar): di bawah pita tanggal & kredit, di atas subtitle. */
const useAreaAman = () => {
  const { layar } = usePanggung();
  return { x0: 70, x1: layar.lebar - 70, y0: 120, y1: layar.tinggi - layar.pita - 30 };
};
const pudarTepi = (x: number, y: number, a: { x0: number; x1: number; y0: number; y1: number }, ramp = 60) =>
  Math.max(0, Math.min(1, (x - a.x0) / ramp, (a.x1 - x) / ramp, (y - a.y0) / ramp, (a.y1 - y) / ramp));

// ---------------- sungai ----------------
const FS_SUNGAI = 30;

/** Cari potongan alur sungai yang terlihat dan cukup panjang untuk namanya; kembalikan path SVG layar. */
function jalurLabel(
  garis: number[][],
  keLayar: (x: number, y: number) => [number, number],
  aman: ReturnType<typeof useAreaAman>,
  panjangTeks: number,
  hindari: [number, number, number, number][] = [],
): string | null {
  // bagian garis yang melewati nama kota (diperlebar setinggi huruf) tidak boleh ditulisi
  const tertutup = (p: [number, number]) =>
    hindari.some((h) => p[0] > h[0] - 30 && p[0] < h[1] + 30 && p[1] > h[2] - 34 && p[1] < h[3] + 34);
  let terbaik: [number, number][] = [];
  let panjangTerbaik = 0;
  for (const g of garis) {
    let run: [number, number][] = [];
    let pj = 0;
    const tutup = () => {
      if (pj > panjangTerbaik) (terbaik = run), (panjangTerbaik = pj);
      run = [];
      pj = 0;
    };
    for (let i = 0; i < g.length; i += 2) {
      const p = keLayar(g[i], g[i + 1]);
      const masuk =
        p[0] > aman.x0 + 20 && p[0] < aman.x1 - 20 && p[1] > aman.y0 + 20 && p[1] < aman.y1 - 20 && !tertutup(p);
      if (!masuk) {
        tutup();
        continue;
      }
      if (run.length) pj += Math.hypot(p[0] - run[run.length - 1][0], p[1] - run[run.length - 1][1]);
      run.push(p);
    }
    tutup();
  }
  // jendela lebih panjang dari teks: penghalusan di bawah memendekkan kedua ujungnya
  const butuh = Math.min(panjangTerbaik, panjangTeks * 1.5 + 120);
  if (butuh < panjangTeks * 1.3) return null;

  // ambil jendela sepanjang `butuh` di tengah potongan, cuplik ulang tiap 8 px, lalu haluskan
  const kum = [0];
  for (let i = 1; i < terbaik.length; i++)
    kum.push(kum[i - 1] + Math.hypot(terbaik[i][0] - terbaik[i - 1][0], terbaik[i][1] - terbaik[i - 1][1]));
  const awal = (panjangTerbaik - butuh) / 2;
  const titikPada = (d: number): [number, number] => {
    let i = 1;
    while (i < kum.length - 1 && kum[i] < d) i++;
    const u = (d - kum[i - 1]) / Math.max(1e-6, kum[i] - kum[i - 1]);
    return [terbaik[i - 1][0] + (terbaik[i][0] - terbaik[i - 1][0]) * u, terbaik[i - 1][1] + (terbaik[i][1] - terbaik[i - 1][1]) * u];
  };
  let pts: [number, number][] = [];
  for (let d = awal; d <= awal + butuh; d += 8) pts.push(titikPada(d));
  for (let ulang = 0; ulang < 3; ulang++) {
    const R = 5;
    pts = pts.map((_, i) => {
      let sx = 0, sy = 0, n = 0;
      for (let j = Math.max(0, i - R); j <= Math.min(pts.length - 1, i + R); j++) (sx += pts[j][0]), (sy += pts[j][1]), n++;
      return [sx / n, sy / n] as [number, number];
    });
  }
  // setelah dihaluskan jalur harus tetap cukup panjang untuk seluruh huruf
  let panjangAkhir = 0;
  for (let i = 1; i < pts.length; i++) panjangAkhir += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (panjangAkhir < panjangTeks * 1.15) return null;
  // arah baca: kiri -> kanan; kalau hampir tegak, dari bawah ke atas
  const a = pts[0], b = pts[pts.length - 1];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (Math.abs(dx) > Math.abs(dy) * 0.5 ? dx < 0 : dy > 0) pts.reverse();
  return 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L');
}

export const LabelSungai: React.FC<{ vektor: VektorPeta; modern: number; hindari?: [number, number, number, number][] }> = ({
  vektor,
  modern,
  hindari = [],
}) => {
  const { petaKeLayar } = usePanggung();
  const aman = useAreaAman();
  const perNama = new Map<string, number[][]>();
  for (const r of vektor.sungai) {
    if (!vektor.namaSungai[r.n]) continue;
    perNama.set(r.n, [...(perNama.get(r.n) ?? []), ...r.g]);
  }
  const isi: React.ReactNode[] = [];
  for (const [n, garis] of perNama) {
    const nama = vektor.namaSungai[n];
    const terpanjang = Math.max(nama.kuno.length, nama.modern.length);
    // Cinzel 700 kapital + spasi 0.2em: ±1.05 em per huruf
    const d = jalurLabel(garis, petaKeLayar, aman, terpanjang * FS_SUNGAI * 1.05, hindari);
    if (!d) continue;
    const id = `jalur-sungai-${n.replace(/\W/g, '')}`;
    const teks = (t: string, op: number) =>
      op > 0.001 && (
        <text
          key={t + op}
          opacity={op}
          dy={-9}
          style={{ fontFamily: FONT.poster, fontWeight: 700, fontSize: FS_SUNGAI, letterSpacing: '0.2em' }}
          fill="#22485b"
          stroke="#efe4c9"
          strokeWidth={5}
          strokeOpacity={0.75}
          paintOrder="stroke"
        >
          <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
            {t}
          </textPath>
        </text>
      );
    const sama = nama.kuno === nama.modern;
    isi.push(
      <g key={n}>
        <path id={id} d={d} fill="none" />
        {sama ? teks(nama.kuno, 1) : [teks(nama.kuno, 1 - modern), teks(nama.modern, modern)]}
      </g>,
    );
  }
  return (
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', zIndex: 3 }}>
      {isi}
    </svg>
  );
};

// ---------------- negara modern ----------------
export const LabelNegara: React.FC<{ vektor: VektorPeta; opasitas: number }> = ({ vektor, opasitas }) => {
  const { petaKeLayar } = usePanggung();
  const aman = useAreaAman();
  if (opasitas <= 0.001) return null;
  return (
    <>
      {vektor.negara
        .filter((n) => n.rank <= 5)
        .map((n) => {
          const [x, y] = petaKeLayar(n.x, n.y);
          const fs = n.rank <= 2 ? 46 : n.rank <= 3 ? 40 : n.rank <= 4 ? 34 : 28;
          const op = opasitas * pudarTepi(x, y, aman, 90);
          if (op <= 0.001) return null;
          return (
            <div
              key={n.nama}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                transform: 'translate(-50%, -50%)',
                opacity: op,
                zIndex: 2,
                whiteSpace: 'nowrap',
                fontFamily: FONT.teks,
                fontWeight: 700,
                fontSize: fs,
                letterSpacing: '0.38em',
                textTransform: 'uppercase',
                color: 'rgba(52, 33, 20, 0.82)',
                textShadow: '0 0 6px rgba(244,234,210,0.9), 0 0 2px rgba(244,234,210,0.9)',
              }}
            >
              {n.nama}
            </div>
          );
        })}
    </>
  );
};

// ---------------- wilayah kekuasaan ----------------
export const LabelWilayah: React.FC<{
  vektor: VektorPeta;
  tahun: number | null;
  opasitas: number;
  /** kotak label tempat [kiri, kanan, atas, bawah]; nama wilayah mengalah (memudar) kalau menabraknya */
  hindari?: [number, number, number, number][];
}> = ({ vektor, tahun, opasitas, hindari = [] }) => {
  const { petaKeLayar } = usePanggung();
  const aman = useAreaAman();
  const data = tahun !== null ? vektor.wilayah[tahun] : undefined;
  if (!data || opasitas <= 0.001) return null;
  return (
    <>
      {data.daftar.flatMap((w) =>
        w.label.map(([px, py], j) => {
          const [x, y] = petaKeLayar(px, py);
          // kotak perkiraan: Cinzel 40 px kapital + spasi 0.28em (±1.05 em per huruf), dua baris
          const setengah = (w.nama.length * 40 * 1.05) / 2;
          const kotak = [x - setengah, x + setengah, y - 32, y + 36];
          let tabrak = 0;
          for (const h of hindari) {
            const ix = Math.max(0, Math.min(h[1], kotak[1]) - Math.max(h[0], kotak[0]));
            const iy = Math.max(0, Math.min(h[3], kotak[3]) - Math.max(h[2], kotak[2]));
            tabrak = Math.max(tabrak, (ix * iy) / Math.min((h[1] - h[0]) * (h[3] - h[2]), (kotak[1] - kotak[0]) * (kotak[3] - kotak[2])));
          }
          const op = opasitas * pudarTepi(x, y, aman, 120) * (1 - Math.min(1, Math.max(0, (tabrak - 0.02) / 0.2)));
          if (op <= 0.001) return null;
          const warna = ubahTerang(w.warna, 0.72);
          return (
            <div
              key={`${w.id}-${j}`}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                transform: 'translate(-50%, -50%)',
                opacity: op,
                zIndex: 2,
                textAlign: 'center',
                whiteSpace: 'nowrap',
                color: warna,
                textShadow: '0 0 7px rgba(244,234,210,0.95), 0 0 2px rgba(244,234,210,1)',
              }}
            >
              <div style={{ fontFamily: FONT.poster, fontWeight: 800, fontSize: 40, letterSpacing: '0.28em', textTransform: 'uppercase' }}>
                {w.nama}
              </div>
              <div style={{ fontFamily: FONT.teks, fontStyle: 'italic', fontWeight: 600, fontSize: 20, marginTop: 2 }}>
                ({data.label})
              </div>
            </div>
          );
        }),
      )}
    </>
  );
};
