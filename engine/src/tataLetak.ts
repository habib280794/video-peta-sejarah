// Penata letak otomatis di ruang layar: papan tokoh, formasi pasukan (+ labelnya) dan label jarak rute
// saling mendorong sampai tidak bertumpuk; nama tempat dan pita tanggal menjadi penghalang tetap.
//
// Dihitung ulang tiap frame dari keadaan frame itu saja (tanpa ingatan), dengan dorongan yang berubah
// MULUS terhadap posisi -> hasilnya ikut bergerak halus bersama kamera dan pasukan, tidak melompat.
// Benda yang sedang muncul/menghilang punya "kekuatan" 0..1, jadi dorongannya juga datang/pergi perlahan.

export type Kotak = [number, number, number, number]; // x0, x1, y0, y1

export type JenisBenda = 'label' | 'pita' | 'pasukan' | 'papan' | 'jarak';

/**
 * Pasangan yang TIDAK saling menghindar. (Dulu pasukan boleh menimpa nama tempat, tapi di video nyata nama
 * jadi tak terbaca di balik formasi yang rapat — kini pasukan bergeser sedikit dari namanya, dibatasi `maks`.)
 */
const ABAIKAN = new Set<string>();

export type Benda = {
  id: string;
  jenis: JenisBenda;
  kotak: Kotak;
  /** 0 = tetap (penghalang). Makin besar makin mudah digeser. */
  gerak: number;
  /** 0..1: seberapa "ada" benda ini sekarang (fade in/out). */
  kuat: number;
  /** Papan tokoh: tepi bawah papan tidak boleh turun melewati y ini (tetap di atas titiknya). */
  bawahMaks?: number;
  /** Geseran terjauh dari posisi aslinya (px). Pasukan dibatasi supaya tetap mewakili lokasinya. */
  maks?: number;
  /** Tetap di dalam kotak ini (layar), dengan bobot 0..1 (bobot turun mulus saat titiknya keluar layar). */
  dalam?: { kotak: Kotak; w: number };
  /**
   * Papan tokoh yang berada di pasukannya sendiri: menempel di atas formasi itu dengan bobot w (0..1)
   * dan bergerak bersamanya, sehingga papan + pasukan ditata sebagai satu kelompok.
   */
  ikut?: { id: string; w: number };
};

export const GERAK = { papan: 1, labelJarak: 1.2, pasukan: 0.3 } as const;

const ITERASI = 60;
const ITERASI_LANJUT = 24;
/** Faktor sisa geseran per langkah simulasi (0,1 s) sebelum diselesaikan ulang. */
const PEGAS_BALIK = 0.85;
const RELAKSASI = 0.5;
/** Jarak aman: kotak dianggap bertabrakan bila lebih dekat dari 2×JEDA px. */
const JEDA = 7;

/**
 * Mengembalikan geseran [dx, dy] per id benda yang bisa bergerak.
 * `awal`: hasil mentah langkah sebelumnya (simulasi berkelanjutan) — susunan lama dipertahankan.
 * `mentah` = geseran sebelum dikali kekuatan (untuk langkah berikutnya), `akhir` = untuk digambar.
 */
export function tataLetak(
  benda: Benda[],
  awal?: Map<string, [number, number]>,
): { mentah: Map<string, [number, number]>; akhir: Map<string, [number, number]> } {
  const n = benda.length;
  const dx = new Float64Array(n), dy = new Float64Array(n);
  benda.forEach((b, i) => {
    const g = awal?.get(b.id);
    if (g && b.gerak > 0) {
      // pegas balik: tanpa penghalang, benda kembali ke posisi aslinya dalam ±1 detik
      dx[i] = g[0] * PEGAS_BALIK;
      dy[i] = g[1] * PEGAS_BALIK;
    }
  });
  const iterasi = awal ? ITERASI_LANJUT : ITERASI;
  const aktif = benda.map((b) => b.kuat > 0.001);
  const indeks = new Map(benda.map((b, i) => [b.id, i]));
  // pemimpin kelompok (pasukan yang ditempeli papan) dan bobot tempelnya
  const pemimpin = benda.map((b) => {
    const j = b.ikut ? indeks.get(b.ikut.id) : undefined;
    return j !== undefined && aktif[j] && b.ikut!.w > 0 ? { j, w: b.ikut!.w * benda[j].kuat } : null;
  });
  // Pasukan yang ditempeli papan: kotaknya diperpanjang ke atas setinggi papan, sehingga
  // "pasukan + papan" ditata sebagai satu kelompok; papan sendiri ikut bobot (1 - w).
  const perpanjang = new Float64Array(n);
  pemimpin.forEach((p, i) => {
    if (!p) return;
    const k = benda[i].kotak;
    perpanjang[p.j] = Math.max(perpanjang[p.j], (k[3] - k[2] + JEDA) * p.w);
  });
  const lepas = (i: number) => 1 - (pemimpin[i]?.w ?? 0);

  for (let it = 0; it < iterasi; it++) {
    for (let i = 0; i < n; i++) {
      if (!aktif[i]) continue;
      for (let j = i + 1; j < n; j++) {
        if (!aktif[j]) continue;
        const A = benda[i], B = benda[j];
        const gA = A.gerak, gB = B.gerak;
        if (gA + gB === 0) continue;
        // Pasukan boleh menimpa nama tempat (nama digambar di atasnya), tapi papan yang menempel di atas
        // pasukan tidak: untuk pasangan itu hanya bagian papan dari kelompok yang dihitung.
        const abaikan = ABAIKAN.has(`${A.jenis}|${B.jenis}`);
        if (abaikan && perpanjang[i] + perpanjang[j] === 0) continue;
        // papan yang menempel diwakili kotak kelompoknya; papan juga tidak menghindari pasukannya sendiri
        const tempel = lepas(i) * lepas(j);
        if (tempel <= 0.001) continue;
        const ax0 = A.kotak[0] + dx[i], ax1 = A.kotak[1] + dx[i], ay0 = A.kotak[2] + dy[i] - perpanjang[i];
        const bx0 = B.kotak[0] + dx[j], bx1 = B.kotak[1] + dx[j], by0 = B.kotak[2] + dy[j] - perpanjang[j];
        const ay1 = abaikan && perpanjang[i] > 0 ? A.kotak[2] + dy[i] : A.kotak[3] + dy[i];
        const by1 = abaikan && perpanjang[j] > 0 ? B.kotak[2] + dy[j] : B.kotak[3] + dy[j];
        const ox = Math.min(ax1, bx1) - Math.max(ax0, bx0) + 2 * JEDA;
        const oy = Math.min(ay1, by1) - Math.max(ay0, by0) + 2 * JEDA;
        if (ox <= 0 || oy <= 0) continue;
        // arah dorong: dari pusat A ke pusat B, dibuat halus (tanh) supaya tidak berbalik mendadak
        const cx = (bx0 + bx1 - ax0 - ax1) / 2, cy = (by0 + by1 - ay0 - ay1) / 2;
        // Pusat (hampir) berimpit -> tanh ~ 0 dan tidak ada dorongan sama sekali; beri arah bawaan yang
        // tetap (urutan id) yang memudar mulus begitu pusatnya terpisah.
        const bawaan = A.id < B.id ? 1 : -1;
        const tx = Math.tanh(cx / 12), ty = Math.tanh(cy / 12);
        const sx = tx + (1 - Math.abs(tx)) * bawaan, sy = ty + (1 - Math.abs(ty)) * bawaan;
        // dorong terutama di sumbu yang tumpangnya lebih tipis (jalan keluar terpendek), dicampur mulus
        const wx = oy / (ox + oy), wy = ox / (ox + oy);
        const k = Math.min(A.kuat, B.kuat) * RELAKSASI * tempel;
        const px = sx * ox * wx * k, py = sy * oy * wy * k;
        const fA = gA / (gA + gB), fB = gB / (gA + gB);
        dx[i] -= px * fA; dy[i] -= py * fA;
        dx[j] += px * fB; dy[j] += py * fB;
      }
    }
    for (let i = 0; i < n; i++) {
      const b = benda[i];
      const p = pemimpin[i];
      // papan menempel: tengahnya mengikuti geseran pasukan, tepi bawahnya duduk di atas formasi
      if (p) {
        const L = benda[p.j];
        dx[i] += (dx[p.j] - dx[i]) * p.w;
        const ty = L.kotak[2] + dy[p.j] - JEDA - b.kotak[3];
        dy[i] += (ty - dy[i]) * p.w;
      }
      // papan tetap di atas titiknya (tiang tidak terbalik); papan yang menempel cukup di atas pasukannya
      if (b.bawahMaks !== undefined && b.kotak[3] + dy[i] > b.bawahMaks) {
        dy[i] += (b.bawahMaks - b.kotak[3] - dy[i]) * (1 - (p?.w ?? 0));
      }
      if (b.dalam && b.dalam.w > 0) {
        const [lx0, lx1, ly0, ly1] = b.dalam.kotak;
        const k: Kotak = [b.kotak[0], b.kotak[1], b.kotak[2] - perpanjang[i], b.kotak[3]];
        let tx = dx[i], ty = dy[i];
        if (k[0] + tx < lx0) tx = lx0 - k[0];
        else if (k[1] + tx > lx1) tx = lx1 - k[1];
        if (k[2] + ty < ly0) ty = ly0 - k[2];
        else if (k[3] + ty > ly1) ty = ly1 - k[3];
        dx[i] += (tx - dx[i]) * b.dalam.w;
        dy[i] += (ty - dy[i]) * b.dalam.w;
      }
      if (b.maks !== undefined) {
        const d = Math.hypot(dx[i], dy[i]);
        if (d > b.maks) {
          dx[i] *= b.maks / d;
          dy[i] *= b.maks / d;
        }
      }
    }
  }

  const mentah = new Map<string, [number, number]>();
  const akhir = new Map<string, [number, number]>();
  benda.forEach((b, i) => {
    if (b.gerak <= 0) return;
    mentah.set(b.id, [dx[i], dy[i]]);
    akhir.set(b.id, [dx[i] * b.kuat, dy[i] * b.kuat]);
  });
  return { mentah, akhir };
}

export const geserKotak = (k: Kotak, x: number, y: number): Kotak => [k[0] + x, k[1] + x, k[2] + y, k[3] + y];
