// Kamera: interpolasi kunci dengan zoom di ruang logaritmik + kubik monoton,
// lalu drift pelan supaya kamera tidak pernah diam mati.
// Semua posisi dalam piksel peta; semua konversi ke layar lewat `keLayar`.

export type Kunci = { t: number; x: number; y: number; zoom: number; miring?: number; putar?: number };
/**
 * Kamera di satu waktu. `miring` (radian, 0 = tegak lurus dari atas): bidang peta rebah ke belakang,
 * sumbu putarnya garis mendatar lewat pusat pandang. `putar` (radian, searah jarum jam di layar).
 */
export type Kamera = { x: number; y: number; skala: number; miring?: number; putar?: number };

/** Batas sudut supaya cakrawala tidak pernah masuk layar. */
export const MIRING_MAKS = (40 * Math.PI) / 180;
/** Jarak fokus perspektif, relatif tinggi layar (lensa normal, distorsi tepi wajar). */
export const fokus = (layar: Layar) => 1.6 * layar.tinggi;

/** Tangen kubik monoton (Fritsch–Carlson); ujung diberi tangen 0 supaya masuk/keluar halus. */
function tangen(ts: number[], vs: number[]): number[] {
  const n = ts.length;
  const m = new Array(n).fill(0);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((vs[i + 1] - vs[i]) / Math.max(1e-6, ts[i + 1] - ts[i]));
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * (ts[i + 1] - ts[i]) + (ts[i] - ts[i - 1]);
      const w2 = (ts[i + 1] - ts[i]) + 2 * (ts[i] - ts[i - 1]);
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return m;
}

function hermite(ts: number[], vs: number[], ms: number[], t: number): number {
  if (t <= ts[0]) return vs[0];
  const n = ts.length;
  if (t >= ts[n - 1]) return vs[n - 1];
  let i = 0;
  while (i < n - 2 && t > ts[i + 1]) i++;
  const h = ts[i + 1] - ts[i];
  const u = (t - ts[i]) / h;
  const u2 = u * u, u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * vs[i] +
    (u3 - 2 * u2 + u) * h * ms[i] +
    (-2 * u3 + 3 * u2) * vs[i + 1] +
    (u3 - u2) * h * ms[i + 1]
  );
}

/** Nilai kunci (tanpa drift) pada waktu t: x, y, zoom. */
export function nilaiKunci(
  kunci: Kunci[],
  t: number,
): { x: number; y: number; zoom: number; miring: number; putar: number } {
  const ks = [...kunci].sort((a, b) => a.t - b.t);
  const ts = ks.map((k) => k.t);
  const kanal = (f: (k: Kunci) => number) => {
    const vs = ks.map(f);
    return ks.length === 1 ? vs[0] : hermite(ts, vs, tangen(ts, vs), t);
  };
  return {
    x: kanal((k) => k.x),
    y: kanal((k) => k.y),
    zoom: Math.exp(kanal((k) => Math.log(k.zoom))),
    miring: kanal((k) => k.miring ?? 0),
    putar: kanal((k) => k.putar ?? 0),
  };
}

/** Kunci mentah dari storyboard, sudah dalam piksel peta. */
export type KunciMentah = Kunci & { dariSrt: boolean; lama?: number };

/**
 * Susun kunci final. Kunci yang dipicu subtitle ("srt:N") menjadi dua kunci:
 * diam di posisi sebelumnya sampai (t - mendahului), lalu bergerak dan tiba `lama` detik kemudian.
 */
export function susunKunci(mentah: KunciMentah[], lead: number, awalAdegan: number): Kunci[] {
  const hasil: Kunci[] = [];
  for (const k of [...mentah].sort((a, b) => a.t - b.t)) {
    const akhirSebelum = hasil.length ? hasil[hasil.length - 1].t : -Infinity;
    if (!k.dariSrt || !hasil.length) {
      // Kunci pertama yang dipicu subtitle: tetap mulai dari awal adegan.
      const t = !hasil.length && k.dariSrt ? awalAdegan : Math.max(k.t, akhirSebelum + 0.05);
      hasil.push({ t, x: k.x, y: k.y, zoom: k.zoom, miring: k.miring, putar: k.putar });
      continue;
    }
    const mulai = Math.max(k.t - lead, akhirSebelum);
    if (mulai > akhirSebelum + 0.05) hasil.push({ t: mulai, ...nilaiKunci(hasil, mulai) });
    hasil.push({ t: mulai + Math.max(0.3, k.lama ?? 2), x: k.x, y: k.y, zoom: k.zoom, miring: k.miring, putar: k.putar });
  }
  return hasil;
}

export type Layar = {
  lebar: number;
  tinggi: number;
  /** Tinggi pita subtitle di bawah; pusat kamera dihitung di area di atasnya. */
  pita: number;
};

/** Pusat area pandang (di atas pita subtitle). */
export const pusatPandang = (l: Layar) => ({ x: l.lebar / 2, y: (l.tinggi - l.pita) / 2 });

export function hitungKamera(
  kunci: Kunci[],
  t: number,
  adegan: { mulai: number; selesai: number },
  peta: { lebar: number; tinggi: number },
  layar: Layar,
): Kamera {
  const n = nilaiKunci(kunci, t);
  let x = n.x;
  let y = n.y;
  let lnZoom = Math.log(n.zoom);

  // Drift: dorong masuk ±3 % sepanjang adegan + geser sangat pelan.
  const dur = Math.max(0.001, adegan.selesai - adegan.mulai);
  const p = Math.min(1, Math.max(0, (t - adegan.mulai) / dur));
  lnZoom += Math.log(1 + 0.03 * p);

  const miring = Math.min(MIRING_MAKS, Math.max(0, n.miring));
  // Putaran ikut bergoyang sangat pelan bila kamera sedang diputar, supaya tidak kaku.
  const putar = n.putar + (Math.abs(n.putar) > 1e-4 ? 0.004 * Math.sin((t * 2 * Math.PI) / 19) : 0);

  // Zoom 1 = peta menutup seluruh layar (cover).
  const cover = Math.max(layar.lebar / peta.lebar, layar.tinggi / peta.tinggi);
  let skala = Math.max(cover, cover * Math.exp(lnZoom));
  const geser = (8 / skala) * Math.sin((t * 2 * Math.PI) / 23);
  x += geser;
  y += 0.6 * geser * Math.cos((t * 2 * Math.PI) / 31);

  // Jepit supaya tepi peta tidak pernah terlihat. Saat miring/berputar, area yang terlihat lebih
  // luas dari persegi layar: pakai kotak hasil proyeksi balik keempat sudut layar.
  let a = areaRelatif({ x, y, skala, miring, putar }, layar);
  const perlu = Math.max((a.x1 - a.x0) / peta.lebar, (a.y1 - a.y0) / peta.tinggi);
  if (perlu > 1) {
    skala *= perlu;
    a = areaRelatif({ x, y, skala, miring, putar }, layar);
  }
  x = Math.min(peta.lebar - a.x1, Math.max(-a.x0, x));
  y = Math.min(peta.tinggi - a.y1, Math.max(-a.y0, y));
  return { x, y, skala, miring, putar };
}

/** Layar -> bidang peta (balikan keLayar tanpa guncang), relatif pusat kamera, dalam piksel peta. */
export function balik(kam: Kamera, layar: Layar, X: number, Y: number): [number, number] {
  const pp = pusatPandang(layar);
  const F = fokus(layar), th = kam.miring ?? 0, ph = kam.putar ?? 0;
  const x = X - pp.x, y = Y - pp.y;
  const v = (y * F) / (F * Math.cos(th) + y * Math.sin(th));
  const s = F / (F - v * Math.sin(th));
  const u = x / s;
  const c = Math.cos(ph), sn = Math.sin(ph);
  // putar balik
  const dx = u * c + v * sn, dy = -u * sn + v * c;
  return [dx / kam.skala, dy / kam.skala];
}

/** Kotak (piksel peta, relatif pusat kamera) yang mencakup seluruh layar. */
function areaRelatif(kam: Kamera, layar: Layar) {
  const sudut = [
    balik(kam, layar, 0, 0),
    balik(kam, layar, layar.lebar, 0),
    balik(kam, layar, 0, layar.tinggi),
    balik(kam, layar, layar.lebar, layar.tinggi),
  ];
  // sedikit cadangan untuk guncangan
  const c = 24 / kam.skala;
  return {
    x0: Math.min(...sudut.map((p) => p[0])) - c,
    x1: Math.max(...sudut.map((p) => p[0])) + c,
    y0: Math.min(...sudut.map((p) => p[1])) - c,
    y1: Math.max(...sudut.map((p) => p[1])) + c,
  };
}

/** Kotak peta (piksel peta dasar) yang terlihat di layar. */
export function areaPandang(kam: Kamera, layar: Layar) {
  const a = areaRelatif(kam, layar);
  return { x0: kam.x + a.x0, x1: kam.x + a.x1, y0: kam.y + a.y0, y1: kam.y + a.y1 };
}

/** Guncangan layar (px) pada waktu t dari daftar sambaran {t0, lama, kuat}. Deterministik. */
export function guncangan(daftar: { t0: number; lama: number; kuat: number }[], t: number): [number, number] {
  let gx = 0, gy = 0;
  for (const g of daftar) {
    const u = (t - g.t0) / g.lama;
    if (u < 0 || u > 1) continue;
    const amp = g.kuat * 14 * (1 - u) * (1 - u);
    gx += amp * (Math.sin(t * 71.3 + g.t0) * 0.7 + Math.sin(t * 43.1) * 0.3);
    gy += amp * (Math.sin(t * 59.7 + 1.3 + g.t0) * 0.7 + Math.sin(t * 37.9) * 0.3);
  }
  return [gx, gy];
}

/** Transform CSS untuk lapisan "kamera" (miring, putar) di sekitar pusat pandang. */
export function transformKamera(kam: Kamera, layar: Layar) {
  const pp = pusatPandang(layar);
  const th = kam.miring ?? 0, ph = kam.putar ?? 0;
  // tanpa sudut: jangan buat lapisan 3D sama sekali (hasil identik dengan kamera datar)
  if (!th && !ph) return { perspective: 'none', perspectiveOrigin: '50% 50%', transformOrigin: '0 0', transform: 'none' };
  return {
    perspective: th ? `${fokus(layar)}px` : 'none',
    perspectiveOrigin: `${pp.x}px ${pp.y}px`,
    transformOrigin: `${pp.x}px ${pp.y}px`,
    transform: th ? `rotateX(${th}rad) rotate(${ph}rad)` : `rotate(${ph}rad)`,
  };
}

/**
 * Hitung pusat & zoom supaya semua titik (piksel peta) terlihat di area pandang,
 * dengan margin (px layar) agar label di samping titik tidak terpotong.
 */
export function bingkaiKeKunci(
  titik: [number, number][],
  peta: { lebar: number; tinggi: number },
  layar: Layar,
  sudut: { miring: number; putar: number } = { miring: 0, putar: 0 },
  // Atas lebih lega: papan tokoh berdiri ±300 px di atas titiknya. Bawah: label pasukan.
  margin = { x: 260, atas: 320, bawah: 140 },
): { x: number; y: number; zoom: number } {
  // Ukur sebaran titik dalam arah layar (peta diputar `putar`).
  const c = Math.cos(sudut.putar), s = Math.sin(sudut.putar);
  const keL = ([x, y]: [number, number]): [number, number] => [x * c - y * s, x * s + y * c];
  const dariL = ([u, v]: [number, number]): [number, number] => [u * c + v * s, -u * s + v * c];
  const rot = titik.map(keL);
  const us = rot.map((p) => p[0]), vs = rot.map((p) => p[1]);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const cover = Math.max(layar.lebar / peta.lebar, layar.tinggi / peta.tinggi);
  const lebarPandang = layar.lebar - 2 * margin.x;
  const tinggiPandang = layar.tinggi - layar.pita - margin.atas - margin.bawah;
  const skala = Math.min(lebarPandang / Math.max(1, u1 - u0), tinggiPandang / Math.max(1, v1 - v0));
  // Satu titik saja: pakai zoom sedang. Batas atas besar: peta detail dibuat otomatis untuk zoom dekat.
  let zoom = titik.length === 1 ? 2 : Math.min(64, Math.max(1, skala / cover));
  // Geser pusat ke bawah (arah layar) agar sisa ruang atas (untuk papan) seimbang dengan bawah.
  const geserV = (margin.atas - margin.bawah) / 2 / (cover * zoom);
  let [x, y] = dariL([(u0 + u1) / 2, (v0 + v1) / 2 - geserV]);
  if (!sudut.miring || titik.length < 2) return { x, y, zoom };

  // Miring: bagian dekat (bawah) membesar, bagian jauh mengecil. Setel ulang dengan memproyeksikan
  // titik sungguhan sampai semuanya masuk area sasaran.
  const sasaran = { x0: margin.x, x1: layar.lebar - margin.x, y0: margin.atas, y1: layar.tinggi - layar.pita - margin.bawah };
  for (let i = 0; i < 5; i++) {
    const kam: Kamera = { x, y, skala: cover * zoom, miring: sudut.miring, putar: sudut.putar };
    const p = titik.map(([px, py]) => keLayar(kam, layar, px, py));
    const X0 = Math.min(...p.map((q) => q[0])), X1 = Math.max(...p.map((q) => q[0]));
    const Y0 = Math.min(...p.map((q) => q[1])), Y1 = Math.max(...p.map((q) => q[1]));
    const f = Math.min((sasaran.x1 - sasaran.x0) / Math.max(1, X1 - X0), (sasaran.y1 - sasaran.y0) / Math.max(1, Y1 - Y0));
    zoom = Math.min(64, Math.max(1, zoom * Math.min(1.25, f)));
    // geser pusat supaya kotak titik berada di tengah sasaran (perkiraan linear)
    const dX = (sasaran.x0 + sasaran.x1) / 2 - (X0 + X1) / 2, dY = (sasaran.y0 + sasaran.y1) / 2 - (Y0 + Y1) / 2;
    const [mx, my] = dariL([-dX / kam.skala, -dY / Math.cos(sudut.miring) / kam.skala]);
    x += mx;
    y += my;
  }
  return { x, y, zoom };
}

/**
 * Peta detail level d (zoom ubin dasar + d) mulai muncul saat skala layar (px layar per px peta dasar)
 * mencapai ambang ini, dan tampil penuh di 4/3 kalinya. Dipakai alat/peta.ts (untuk tahu kapan
 * detail dibutuhkan) dan Panggung (untuk memudarkannya masuk).
 */
export const ambangDetail = (d: number) => 0.75 * 2 ** (d - 1);

/** Satu-satunya fungsi dunia -> layar. Semua yang menempel di peta lewat sini. */
export const keLayar = (kam: Kamera, layar: Layar, px: number, py: number): [number, number] => {
  const pp = pusatPandang(layar);
  const dx = (px - kam.x) * kam.skala, dy = (py - kam.y) * kam.skala;
  const th = kam.miring ?? 0, ph = kam.putar ?? 0;
  if (!th && !ph) return [pp.x + dx, pp.y + dy];
  // sama persis dengan transformKamera: putar di bidang, lalu rebahkan (perspektif)
  const c = Math.cos(ph), s = Math.sin(ph);
  const u = dx * c - dy * s, v = dx * s + dy * c;
  const F = fokus(layar);
  const k = F / (F - v * Math.sin(th));
  return [pp.x + u * k, pp.y + v * Math.cos(th) * k];
};
