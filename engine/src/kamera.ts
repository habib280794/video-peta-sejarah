// Kamera: interpolasi kunci dengan zoom di ruang logaritmik + kubik monoton,
// lalu drift pelan supaya kamera tidak pernah diam mati.
// Semua posisi dalam piksel peta; semua konversi ke layar lewat `keLayar`.

export type Kunci = { t: number; x: number; y: number; zoom: number };
export type Kamera = { x: number; y: number; skala: number };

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
export function nilaiKunci(kunci: Kunci[], t: number): { x: number; y: number; zoom: number } {
  const ks = [...kunci].sort((a, b) => a.t - b.t);
  const ts = ks.map((k) => k.t);
  const kanal = (f: (k: Kunci) => number) => {
    const vs = ks.map(f);
    return ks.length === 1 ? vs[0] : hermite(ts, vs, tangen(ts, vs), t);
  };
  return { x: kanal((k) => k.x), y: kanal((k) => k.y), zoom: Math.exp(kanal((k) => Math.log(k.zoom))) };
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
      hasil.push({ t, x: k.x, y: k.y, zoom: k.zoom });
      continue;
    }
    const mulai = Math.max(k.t - lead, akhirSebelum);
    if (mulai > akhirSebelum + 0.05) hasil.push({ t: mulai, ...nilaiKunci(hasil, mulai) });
    hasil.push({ t: mulai + Math.max(0.3, k.lama ?? 2), x: k.x, y: k.y, zoom: k.zoom });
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

  // Zoom 1 = peta menutup seluruh layar (cover).
  const cover = Math.max(layar.lebar / peta.lebar, layar.tinggi / peta.tinggi);
  const skala = Math.max(cover, cover * Math.exp(lnZoom));
  const geser = (8 / skala) * Math.sin((t * 2 * Math.PI) / 23);
  x += geser;
  y += 0.6 * geser * Math.cos((t * 2 * Math.PI) / 31);

  // Jepit supaya tepi peta tidak pernah terlihat.
  const pp = pusatPandang(layar);
  const kiri = pp.x / skala, kanan = (layar.lebar - pp.x) / skala;
  const atas = pp.y / skala, bawah = (layar.tinggi - pp.y) / skala;
  x = Math.min(peta.lebar - kanan, Math.max(kiri, x));
  y = Math.min(peta.tinggi - bawah, Math.max(atas, y));
  return { x, y, skala };
}

/**
 * Hitung pusat & zoom supaya semua titik (piksel peta) terlihat di area pandang,
 * dengan margin (px layar) agar label di samping titik tidak terpotong.
 */
export function bingkaiKeKunci(
  titik: [number, number][],
  peta: { lebar: number; tinggi: number },
  layar: Layar,
  // Atas lebih lega: papan tokoh berdiri ±300 px di atas titiknya. Bawah: label pasukan.
  margin = { x: 260, atas: 320, bawah: 140 },
): { x: number; y: number; zoom: number } {
  const xs = titik.map((p) => p[0]), ys = titik.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cover = Math.max(layar.lebar / peta.lebar, layar.tinggi / peta.tinggi);
  const lebarPandang = layar.lebar - 2 * margin.x;
  const tinggiPandang = layar.tinggi - layar.pita - margin.atas - margin.bawah;
  const skala = Math.min(lebarPandang / Math.max(1, x1 - x0), tinggiPandang / Math.max(1, y1 - y0));
  // Satu titik saja: pakai zoom sedang. Batas atas besar: peta detail dibuat otomatis untuk zoom dekat.
  const zoom = titik.length === 1 ? 2 : Math.min(64, Math.max(1, skala / cover));
  // Geser pusat ke bawah agar sisa ruang atas (untuk papan) seimbang dengan bawah.
  const skalaAkhir = cover * zoom;
  const geserY = (margin.atas - margin.bawah) / 2 / skalaAkhir;
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - geserY, zoom };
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
  return [pp.x + (px - kam.x) * kam.skala, pp.y + (py - kam.y) * kam.skala];
};
