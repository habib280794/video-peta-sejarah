// Posisi benda (tokoh, pasukan) sepanjang waktu, dari titik awal + daftar langkah gerak.
// Tiap langkah dihaluskan (ease in-out), jadi benda mulai dan berhenti dengan lembut.

export type Segmen = { ke: [number, number]; t0: number; t1: number };

const halus = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** [lintang, bujur] pada waktu t. */
export function posisiPada(awal: [number, number], segmen: Segmen[], t: number): [number, number] {
  let p = awal;
  for (const s of [...segmen].sort((a, b) => a.t0 - b.t0)) {
    if (t <= s.t0) break;
    const u = halus((t - s.t0) / Math.max(0.001, s.t1 - s.t0));
    p = [p[0] + (s.ke[0] - p[0]) * u, p[1] + (s.ke[1] - p[1]) * u];
    if (u < 1) break;
  }
  return p;
}

/** Arah gerak (radian, di layar: 0 = ke kanan) pada waktu t, atau null kalau diam. */
export function sedangBergerak(segmen: Segmen[], t: number) {
  return segmen.some((s) => t > s.t0 && t < s.t1);
}

/** Hash deterministik 0..1 (untuk acak ber-seed). */
export const acak = (a: number, b = 0) => {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2d);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967295;
};
