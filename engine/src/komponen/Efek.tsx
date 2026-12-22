// Efek layar: malam, hujan + kilat, pilar cahaya, gelembung bicara, panel kertas.
// Semua deterministik (acak ber-seed), fungsi dari waktu t saja.
import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { acak } from '../gerak';
import { FONT, WARNA } from '../tema';
import { TeksCampur } from './TeksCampur';
import type { Layar } from '../kamera';

type Dasar = { t0: number; t1: number; masukLanjut: boolean; keluarLanjut: boolean; benih: number };
export type EfekSiap = Dasar &
  (
    | { jenis: 'malam'; xy: [number, number] | null; kekuatan: number }
    | { jenis: 'hujan'; kilat: number[]; deras: number }
    | { jenis: 'guncang'; lama: number; kekuatan: number }
    | { jenis: 'cahaya'; xy: [number, number] }
    | { jenis: 'gelembung'; tokoh: string; teks: string }
    | { jenis: 'panel'; judul?: string; arab?: string; teks?: string; posisi: 'tengah' | 'kiri' | 'kanan' }
  );

const halus = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Selubung 0..1: naik di awal, turun di akhir (dilewati bila menyambung dari/ke adegan lain). */
export function selubung(e: Dasar, t: number, masuk = 0.8, keluar = 0.8) {
  if (t < e.t0 - 0.001 || t > e.t1 + 0.001) return 0;
  const a = e.masukLanjut ? 1 : halus((t - e.t0) / masuk);
  const b = e.keluarLanjut ? 1 : halus((e.t1 - t) / keluar);
  return Math.min(a, b);
}

// ---------------- malam ----------------
export const Malam: React.FC<{ e: Extract<EfekSiap, { jenis: 'malam' }>; t: number }> = ({ e, t }) => {
  const k = selubung(e, t, 1.2, 1.2) * Math.min(1, Math.max(0, e.kekuatan));
  if (k <= 0.001) return null;
  const gelap = (a: number) => `rgba(6, 9, 24, ${(a * k).toFixed(3)})`;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {/* rona biru malam */}
      <div style={{ position: 'absolute', inset: 0, background: `rgba(35, 55, 110, ${0.5 * k})`, mixBlendMode: 'multiply' }} />
      {/* gelap, kecuali lingkaran lembut di sekitar subjek */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: e.xy
            ? `radial-gradient(circle at ${e.xy[0]}px ${e.xy[1]}px, ${gelap(0)} 0px, ${gelap(0.05)} 170px, ${gelap(0.72)} 520px)`
            : `radial-gradient(ellipse at 50% 45%, ${gelap(0.45)} 0%, ${gelap(0.72)} 75%)`,
        }}
      />
    </div>
  );
};

// ---------------- hujan + kilat ----------------
function petir(benih: number, lebar: number, tinggi: number): string {
  let x = lebar * (0.2 + acak(benih, 1) * 0.6), y = -10;
  const titik = [`${x.toFixed(0)},${y}`];
  const ujung = tinggi * (0.45 + acak(benih, 2) * 0.2);
  for (let i = 0; y < ujung; i++) {
    y += 30 + acak(benih, 10 + i) * 45;
    x += (acak(benih, 50 + i) - 0.5) * 70;
    titik.push(`${x.toFixed(0)},${y.toFixed(0)}`);
  }
  return titik.join(' ');
}

export const Hujan: React.FC<{ e: Extract<EfekSiap, { jenis: 'hujan' }>; t: number; layar: Layar }> = ({ e, t, layar }) => {
  const k = selubung(e, t, 1, 1);
  const W = layar.lebar, H = layar.tinggi;
  // kilatan: dua denyut cepat lalu meredup; petir tampil sekejap
  let kilat = 0;
  let petirAktif: { benih: number; u: number } | null = null;
  for (const w of e.kilat) {
    const u = t - w;
    if (u < 0 || u > 0.7) continue;
    kilat = Math.max(kilat, 0.75 * Math.exp(-u * 14) + (u > 0.11 ? 0.5 * Math.exp(-(u - 0.11) * 12) : 0));
    if (u < 0.28) petirAktif = { benih: Math.round(w * 1000) ^ e.benih, u };
  }
  if (k <= 0.001 && kilat <= 0.001) return null;

  const n = Math.round(140 + 260 * e.deras);
  const miring = Math.tan((12 * Math.PI) / 180);
  const garis: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const cepat = 1500 + acak(e.benih, i) * 700;
    const panjang = 35 + acak(e.benih, i + 3000) * 45;
    const fase = acak(e.benih, i + 6000) * (H + panjang);
    const y = ((fase + t * cepat) % (H + panjang)) - panjang;
    const x = acak(e.benih, i + 9000) * (W + 300) - 150 - y * miring;
    garis.push(<line key={i} x1={x} y1={y} x2={x - panjang * miring} y2={y + panjang} />);
  }
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', inset: 0, background: `rgba(18, 24, 36, ${0.38 * k})` }} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <g stroke={`rgba(215, 225, 238, ${0.38 * k})`} strokeWidth={1.6} strokeLinecap="round">
          {garis}
        </g>
        {petirAktif && (
          <polyline
            points={petir(petirAktif.benih, W, H)}
            fill="none"
            stroke={`rgba(255,255,255,${(1 - petirAktif.u / 0.28).toFixed(3)})`}
            strokeWidth={4}
            strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 0 10px rgba(210,225,255,0.95)) drop-shadow(0 0 26px rgba(170,195,255,0.8))' }}
          />
        )}
      </svg>
      {kilat > 0.001 && <div style={{ position: 'absolute', inset: 0, background: `rgba(235, 240, 255, ${kilat})` }} />}
    </div>
  );
};

// ---------------- pilar cahaya ----------------
export const Cahaya: React.FC<{ e: Extract<EfekSiap, { jenis: 'cahaya' }>; t: number; layar: Layar }> = ({ e, t, layar }) => {
  const k = selubung(e, t, 1, 1.4);
  if (k <= 0.001) return null;
  const [x, y] = e.xy;
  const denyut = 1 + 0.06 * Math.sin(t * 3.1);
  const atas = 50 * denyut, bawah = 190 * denyut;
  const lebarDi = (yy: number) => atas + (bawah - atas) * Math.min(1, Math.max(0, yy / Math.max(1, y)));
  const butir: React.ReactNode[] = [];
  for (let i = 0; i < 46; i++) {
    const kec = 90 + acak(e.benih, i) * 120;
    const yy = (acak(e.benih, i + 100) * y + t * kec) % Math.max(1, y);
    const xx = x + (acak(e.benih, i + 200) - 0.5) * lebarDi(yy) * 0.8;
    const kedip = 0.5 + 0.5 * Math.sin(t * (3 + acak(e.benih, i + 300) * 4) + i);
    butir.push(<circle key={i} cx={xx} cy={yy} r={1.5 + acak(e.benih, i + 400) * 2.5} fill={`rgba(255,250,225,${(0.85 * kedip).toFixed(3)})`} />);
  }
  const id = `pilar-${e.benih}`;
  // Di peta sepia yang terang, cahaya putih saja nyaris tak terlihat ("kabut"). Maka: (1) sekeliling
  // diredupkan dulu supaya ada kontras, (2) sorot digambar biasa (bukan hanya `screen`) dengan inti terang.
  const redup = (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity: k,
        background: `radial-gradient(ellipse 340px 75% at ${x}px ${y * 0.75}px, rgba(25,18,8,0) 0%, rgba(25,18,8,0) 35%, rgba(25,18,8,0.42) 100%)`,
      }}
    />
  );
  return (
    <>
    {redup}
    <svg
      width={layar.lebar}
      height={layar.tinggi}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: k }}
    >
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffbe8" stopOpacity="0.35" />
          <stop offset="0.7" stopColor="#fff6d6" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id={`${id}-r`}>
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#fff3c8" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff3c8" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-b`} x="-50%" y="-10%" width="200%" height="120%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <polygon
        points={`${x - atas / 2},0 ${x + atas / 2},0 ${x + bawah / 2},${y} ${x - bawah / 2},${y}`}
        fill={`url(#${id}-g)`}
        filter={`url(#${id}-b)`}
      />
      <polygon
        points={`${x - atas / 6},0 ${x + atas / 6},0 ${x + bawah / 6},${y} ${x - bawah / 6},${y}`}
        fill={`url(#${id}-g)`}
        filter={`url(#${id}-b)`}
      />
      {/* inti sorot: garis terang tajam di tengah */}
      <polygon
        points={`${x - 4},0 ${x + 4},0 ${x + 14},${y} ${x - 14},${y}`}
        fill="#fffdf2"
        opacity={0.85}
        style={{ filter: 'blur(3px)' }}
      />
      <ellipse cx={x} cy={y} rx={240 * denyut} ry={80 * denyut} fill={`url(#${id}-r)`} />
      {butir}
    </svg>
    </>
  );
};

// ---------------- gelembung bicara ----------------
const UKURAN_GELEMBUNG = 30;

export const Gelembung: React.FC<{
  e: Extract<EfekSiap, { jenis: 'gelembung' }>;
  t: number;
  /** kotak papan tokoh di layar [x0, x1, y0, y1] */
  papan: [number, number, number, number];
  layar: Layar;
}> = ({ e, t, papan, layar }) => {
  const { fps } = useVideoConfig();
  if (t < e.t0 || t > e.t1) return null;
  const pop = spring({ frame: (t - e.t0) * fps, fps, config: { damping: 11, mass: 0.5, stiffness: 160 } });
  const pergi = halus((e.t1 - t) / 0.3);

  // ukuran perkiraan (Gochi Hand ±0,48 em per huruf), maks ±26 huruf per baris
  const perBaris = 26;
  const baris = Math.ceil(e.teks.length / perBaris);
  const lebarTeks = Math.min(perBaris, e.teks.length) * UKURAN_GELEMBUNG * 0.5;
  const w = lebarTeks + 96, h = baris * UKURAN_GELEMBUNG * 1.2 + 64;

  // di kanan atas papan; pindah ke kiri bila keluar layar; tetap di dalam layar
  const kanan = papan[1] + 14 + w < layar.lebar - 16;
  const tx = kanan ? papan[1] - 6 : papan[0] + 6; // ujung ekor: sudut atas papan
  const ty = papan[2] + 18;
  let x0 = kanan ? papan[1] + 14 : papan[0] - 14 - w;
  let y0 = papan[2] - h * 0.75;
  x0 = Math.min(layar.lebar - 16 - w, Math.max(16, x0));
  y0 = Math.min(layar.tinggi - layar.pita - 16 - h, Math.max(16, y0));
  // pangkal ekor di tepi bawah gelembung, sisi dekat papan
  const bx = kanan ? x0 + w * 0.22 : x0 + w * 0.78;
  const by = y0 + h * 0.82;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 30,
        opacity: pergi,
        transformOrigin: `${tx}px ${ty}px`,
        transform: `scale(${0.3 + 0.7 * pop})`,
        filter: 'drop-shadow(0 4px 5px rgba(0,0,0,0.45))',
      }}
    >
      <svg width={layar.lebar} height={layar.tinggi} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <path
          d={`M${bx - 22},${by - 6} L${tx},${ty} L${bx + 22},${by - 10} Z`}
          fill="#ecebe5"
          stroke={WARNA.tinta}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: x0,
          top: y0,
          width: w,
          height: h,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at 40% 35%, #f6f5f0 0%, #e4e2da 100%)',
          border: `3px solid ${WARNA.tinta}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '0 44px',
          boxSizing: 'border-box',
          fontFamily: FONT.kapur,
          fontSize: UKURAN_GELEMBUNG,
          lineHeight: 1.2,
          color: WARNA.tinta,
        }}
      >
        <TeksCampur teks={e.teks} />
      </div>
    </div>
  );
};

// ---------------- panel kertas ----------------
/** Tepi sobek: poligon bergerigi ber-seed (dalam %, untuk clip-path). */
function tepiSobek(benih: number): string {
  const p: string[] = [];
  const n = 28;
  const g = (i: number, s: number) => (acak(benih, i + s) * 1.6).toFixed(2);
  for (let i = 0; i <= n; i++) p.push(`${((i / n) * 100).toFixed(2)}% ${g(i, 0)}%`);
  for (let i = 1; i <= n / 2; i++) p.push(`${(100 - +g(i, 100) * 0.6).toFixed(2)}% ${((i / (n / 2)) * 100).toFixed(2)}%`);
  for (let i = n - 1; i >= 0; i--) p.push(`${((i / n) * 100).toFixed(2)}% ${(100 - +g(i, 200)).toFixed(2)}%`);
  for (let i = n / 2 - 1; i >= 1; i--) p.push(`${(+g(i, 300) * 0.6).toFixed(2)}% ${((i / (n / 2)) * 100).toFixed(2)}%`);
  return `polygon(${p.join(', ')})`;
}

export const Panel: React.FC<{ e: Extract<EfekSiap, { jenis: 'panel' }>; t: number; layar: Layar }> = ({ e, t, layar }) => {
  const { fps } = useVideoConfig();
  if (t < e.t0 || t > e.t1) return null;
  const buka = spring({ frame: (t - e.t0) * fps, fps, config: { damping: 18, stiffness: 110 } });
  const pergi = halus((e.t1 - t) / 0.45);
  const isi = halus((t - e.t0 - 0.25) / 0.5);
  const lebar = Math.min(layar.lebar - 60, e.posisi === 'tengah' ? 980 : 760);
  const cxMau = e.posisi === 'kiri' ? layar.lebar * 0.3 : e.posisi === 'kanan' ? layar.lebar * 0.7 : layar.lebar / 2;
  // layar sempit (vertikal): panel digeser ke dalam supaya tidak keluar tepi
  const cx = Math.max(30 + lebar / 2, Math.min(layar.lebar - 30 - lebar / 2, cxMau));
  const cy = (layar.tinggi - layar.pita) / 2 + 10;

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 40, opacity: pergi }}>
      <div style={{ position: 'absolute', inset: 0, background: `rgba(20, 14, 8, ${0.42 * buka})` }} />
      <div
        style={{
          position: 'absolute',
          left: cx,
          top: cy + (1 - pergi) * 30,
          width: lebar,
          transform: `translate(-50%, -50%) rotate(-0.8deg) scaleY(${buka})`,
          filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.55))',
        }}
      >
        <div
          style={{
            clipPath: tepiSobek(e.benih),
            background:
              'radial-gradient(ellipse at 30% 25%, rgba(255,250,230,0.6), rgba(255,250,230,0) 55%),' +
              'radial-gradient(ellipse at 80% 85%, rgba(150,105,50,0.25), rgba(150,105,50,0) 50%),' +
              'linear-gradient(170deg, #f1e3bf 0%, #e6d2a2 60%, #dcc28c 100%)',
            padding: '58px 76px 62px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 18,
            textAlign: 'center',
            opacity: 1,
          }}
        >
          <div style={{ opacity: isi, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
            {e.arab && (
              <div dir="rtl" style={{ fontFamily: FONT.arab, fontSize: 54, lineHeight: 1.85, color: WARNA.tinta }}>
                {e.arab}
              </div>
            )}
            {e.arab && e.teks && <div style={{ width: 220, height: 2, background: 'rgba(90,61,28,0.55)' }} />}
            {e.teks && (
              <div style={{ fontFamily: FONT.teks, fontStyle: 'italic', fontSize: 31, lineHeight: 1.45, color: '#3a2a18' }}>
                <TeksCampur teks={e.teks} />
              </div>
            )}
            {e.judul && (
              <div
                style={{
                  fontFamily: FONT.poster,
                  fontWeight: 700,
                  fontSize: 24,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#5a3d1c',
                  marginTop: 4,
                }}
              >
                <TeksCampur teks={e.judul} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
