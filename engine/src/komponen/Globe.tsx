// Globe pembuka, digambar per piksel di kanvas 2D (CPU): tidak perlu GPU/WebGL, hasilnya
// sama di semua komputer. Teksturnya berlapis: peta dunia, peta sekitar, lalu peta dasar
// adegan pertama, supaya gambar tetap tajam sampai tukikan selesai.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cancelRender, continueRender, delayRender, staticFile } from 'remotion';
import { balik, pusatPandang, type Kamera, type Layar } from '../kamera';
import { UBIN, type MetaPeta } from '../proyeksi';
import type { KeadaanGlobe } from '../pembuka';

type Tingkat = { d: Uint8ClampedArray; w: number; h: number };
type Tekstur = Tingkat[]; // tiap tingkat setengah ukuran tingkat sebelumnya

const TINGKAT_MAKS = 7;
const simpanan = new Map<string, Promise<Tekstur>>();

function muat(src: string): Promise<Tekstur> {
  let p = simpanan.get(src);
  if (!p) {
    p = (async () => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const hasil: Tekstur = [];
      let sumber: CanvasImageSource = img;
      let w = img.naturalWidth, h = img.naturalHeight;
      for (let i = 0; i < TINGKAT_MAKS && w > 8 && h > 8; i++) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true })!;
        g.imageSmoothingQuality = 'high';
        g.drawImage(sumber, 0, 0, w, h);
        hasil.push({ d: g.getImageData(0, 0, w, h).data, w, h });
        sumber = c;
        w = Math.floor(w / 2);
        h = Math.floor(h / 2);
      }
      return hasil;
    })();
    simpanan.set(src, p);
  }
  return p;
}

// Warna hasil sampel terakhir (variabel modul supaya tidak membuat objek per piksel).
let R = 0, G = 0, B = 0;
/** Sampel bilinear di (u, v) 0..1. */
function ambil(t: Tingkat, u: number, v: number, ulang: boolean) {
  const { d, w, h } = t;
  let x = u * w - 0.5, y = v * h - 0.5;
  if (y < 0) y = 0;
  else if (y > h - 1) y = h - 1;
  if (!ulang) x = x < 0 ? 0 : x > w - 1 ? w - 1 : x;
  const xf = Math.floor(x), y0 = y | 0;
  const fx = x - xf, fy = y - y0;
  const x0 = ulang ? (xf + w) % w : xf;
  const x1 = ulang ? (x0 + 1) % w : Math.min(w - 1, x0 + 1);
  const b0 = y0 * w, b1 = Math.min(h - 1, y0 + 1) * w;
  const a = (b0 + x0) * 4, b = (b0 + x1) * 4, c = (b1 + x0) * 4, e = (b1 + x1) * 4;
  const wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, we = fx * fy;
  R = d[a] * wa + d[b] * wb + d[c] * wc + d[e] * we;
  G = d[a + 1] * wa + d[b + 1] * wb + d[c + 1] * wc + d[e + 1] * we;
  B = d[a + 2] * wa + d[b + 2] * wb + d[c + 2] * wc + d[e + 2] * we;
}
/** Sampel di antara dua tingkat ketajaman, supaya tidak berkedip saat mendekat. */
function ambilHalus(t: Tekstur, lod: number, u: number, v: number, ulang: boolean) {
  const l = Math.min(t.length - 1, Math.max(0, lod));
  const l0 = Math.floor(l), f = l - l0;
  ambil(t[l0], u, v, ulang);
  if (f < 0.02) return;
  const r = R, g = G, b = B;
  ambil(t[l0 + 1], u, v, ulang);
  R = r + (R - r) * f;
  G = g + (G - g) * f;
  B = b + (B - b) * f;
}

const acak = (n: number) => {
  let h = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967295;
};

/** `tekstur[0]` = peta dunia; berikutnya makin sempit dan makin tajam, sesuai `lapis`. */
function gambar(cv: HTMLCanvasElement, tekstur: Tekstur[], lapis: MetaPeta[], g: KeadaanGlobe, kam: Kamera, meta: MetaPeta, layar: Layar) {
  const { lebar: W, tinggi: H } = layar;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const o = img.data;
  const pp = pusatPandang(layar);
  const DUA_PI = 2 * Math.PI;
  const lebarDunia = 2 ** meta.zoom * UBIN;
  const sf = Math.sin(g.lintang), cf = Math.cos(g.lintang);
  const m = g.datar, jari = g.jari;
  const L = lapis.map((p, i) => {
    const wd = 2 ** p.zoom * UBIN;
    return {
      t: tekstur[i], lod: Math.log2(wd / DUA_PI / cf / jari) + (i ? 0.1 : 0.25),
      x: p.asalX / wd, y: p.asalY / wd, w: p.lebar / wd, h: p.tinggi / wd,
    };
  });
  const bobot = new Float64Array(L.length);
  // bujur pusat dalam satuan lebar dunia; peta datar memakai satuan yang sama
  const mx0 = g.bujur / DUA_PI + 0.5;
  const px0 = meta.asalX / lebarDunia, py0 = meta.asalY / lebarDunia;
  const tepi = 0.22 * (1 - m) + 1e-6; // sambungan peta dasar ke peta dunia dihaluskan
  const bersudut = !!(kam.miring || kam.putar); // kamera miring/berputar: mendarat dengan sudut yang sama
  const bayang = 1 - m; // pencahayaan bola hilang saat mendatar

  for (let y = 0; y < H; y++) {
    const ys = (pp.y - y - 0.5) / jari;
    const dyDatar = (kam.y + (y + 0.5 - pp.y) / kam.skala) / lebarDunia + py0;
    for (let x = 0; x < W; x++) {
      const xs = (x + 0.5 - pp.x) / jari;
      const i = (y * W + x) * 4;
      const r2 = xs * xs + ys * ys;
      // latar: langit malam kecoklatan + pendar tipis di tepi bola
      const rho = Math.sqrt(r2);
      const pendar = rho > 1 ? Math.exp(-(rho - 1) * 11) * 0.62 : 0.62;
      let r = 20 + 150 * pendar, gg = 14 + 118 * pendar, b = 10 + 78 * pendar;
      const tutup = Math.min(1, Math.max(0, (1 - rho) * jari + 0.5));
      if (tutup > 0 || m > 0) {
        let mx: number, my: number, zs = 0;
        let dx = (kam.x + (x + 0.5 - pp.x) / kam.skala) / lebarDunia + px0;
        let dy = dyDatar;
        if (bersudut && m > 0) {
          const [bx, by] = balik(kam, layar, x + 0.5, y + 0.5);
          dx = (kam.x + bx) / lebarDunia + px0;
          dy = (kam.y + by) / lebarDunia + py0;
        }
        if (tutup > 0) {
          zs = Math.sqrt(Math.max(0, 1 - r2));
          const s = Math.min(0.99627, Math.max(-0.99627, zs * sf + ys * cf)); // sin lintang, batas peta ±85°
          mx = mx0 + Math.atan2(xs, zs * cf - ys * sf) / DUA_PI;
          my = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
          if (m > 0) {
            mx += (dx - mx) * m;
            my += (dy - my) * m;
          }
        } else {
          mx = dx;
          my = dy;
        }
        // cari lapis paling tajam yang menutup penuh titik ini, lalu tumpuk lapis di atasnya
        let bawah = L.length - 1;
        for (; bawah > 0; bawah--) {
          const p = L[bawah];
          const u = (mx - p.x - Math.floor(mx - p.x)) / p.w, v = (my - p.y) / p.h;
          const kePinggir = Math.min(u, 1 - u, v, 1 - v);
          const w = kePinggir <= 0 ? 0 : Math.min(1, kePinggir / tepi);
          bobot[bawah] = w * w * (3 - 2 * w);
          if (w >= 1) break;
        }
        let cr = 0, cg = 0, cb = 0;
        for (let q = bawah; q < L.length; q++) {
          const w = q === bawah ? 1 : bobot[q];
          if (w <= 0) continue;
          const p = L[q];
          ambilHalus(p.t, p.lod, (mx - p.x - Math.floor(mx - p.x)) / p.w, (my - p.y) / p.h, q === 0);
          cr += (R - cr) * w; cg += (G - cg) * w; cb += (B - cb) * w;
        }
        // cahaya dari kiri atas, tepi bola lebih gelap
        const terang = tutup > 0 ? 0.3 + 0.82 * Math.max(0, -0.38 * xs + 0.34 * ys + 0.86 * zs) : 1;
        const k = 1 + (Math.min(1.12, terang) - 1) * bayang;
        const a = tutup + (1 - tutup) * m;
        r += (cr * k - r) * a; gg += (cg * k - gg) * a; b += (cb * k - b) * a;
      }
      o[i] = r; o[i + 1] = gg; o[i + 2] = b; o[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // bintang samar, hanya di luar bola dan pendarnya
  if (jari < Math.hypot(W, H) / 2) {
    for (let n = 0; n < 170; n++) {
      const sx = acak(n * 3 + 1) * W, sy = acak(n * 3 + 2) * H, a = acak(n * 3 + 3);
      const jarak = Math.hypot(sx - pp.x, sy - pp.y) / jari - 1;
      if (jarak < 0.12) continue;
      ctx.fillStyle = `rgba(244, 226, 190, ${(0.12 + 0.5 * a * a) * Math.min(1, (jarak - 0.12) * 5)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.8 + 1.1 * a, 0, DUA_PI);
      ctx.fill();
    }
  }
}

export const Globe: React.FC<{ lapis: MetaPeta[]; g: KeadaanGlobe; kam: Kamera; meta: MetaPeta; layar: Layar }> = ({ lapis, g, kam, meta, layar }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tekstur, setTekstur] = useState<Tekstur[] | null>(null);
  const [pegangan] = useState(() => delayRender('memuat gambar globe', { timeoutInMilliseconds: 60000 }));
  const semua = [...lapis, meta];
  const kunci = semua.map((p) => p.gambar).join('|');
  useEffect(() => {
    Promise.all(kunci.split('|').map((f) => muat(staticFile(f))))
      .then(setTekstur)
      .catch((e) => cancelRender(new Error(`Gagal memuat gambar globe: ${e?.message ?? e}`)));
    return () => simpanan.clear(); // tekstur besar: lepaskan setelah pembuka selesai
  }, [kunci]);
  useLayoutEffect(() => {
    if (!tekstur || !ref.current) return;
    gambar(ref.current, tekstur, semua, g, kam, meta, layar);
    continueRender(pegangan);
  });
  return (
    <canvas
      ref={ref}
      width={layar.lebar}
      height={layar.tinggi}
      style={{ position: 'absolute', left: 0, top: 0, width: layar.lebar, height: layar.tinggi, opacity: g.opasitas }}
    />
  );
};
