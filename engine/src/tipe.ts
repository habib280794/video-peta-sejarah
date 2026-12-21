// Tipe data storyboard dan props video.
// Skema lengkap (dengan validasi Zod) menyusul di alat/validasi.ts; di sini
// baru bagian yang sudah dipakai mesin.
import type { MetaPeta } from './proyeksi';

/** Acuan waktu: "awal" | "akhir" | "srt:3" | "srt:3+1.5" | "srt:3-0.5" | detik dari awal adegan. */
export type AcuanWaktu = string | number;

/** Lokasi: id tempat (lihat `tempat`) atau [lintang, bujur]. */
export type Lokasi = string | [number, number];

/**
 * Kunci kamera. Dua cara:
 *  - `pusat` + `zoom` (zoom 1 = peta menutup layar; 2 = dua kali lebih dekat), atau
 *  - `bingkai`: daftar lokasi yang harus terlihat semua; pusat & zoom dihitung otomatis.
 *    `zoom` boleh ditambahkan sebagai pengali (mis. 0.8 = sedikit lebih jauh).
 *
 * Arti `t`:
 *  - "srt:N" (tempat disebut di subtitle N): kamera MULAI bergerak `kameraMendahului` detik
 *    (bawaan 1) sebelum subtitle N, dan TIBA setelah `lama` detik (bawaan 2).
 *  - "awal" / "akhir" / angka: kamera TIBA tepat pada waktu itu.
 */
export type KunciKamera = { t: AcuanWaktu; pusat?: Lokasi; zoom?: number; bingkai?: Lokasi[]; lama?: number };

export type Label = {
  tempat: string;
  ukuran?: 'kecil' | 'sedang' | 'besar';
  /** Sisi teks terhadap titik. Bawaan: kanan. */
  sisi?: 'kanan' | 'kiri' | 'atas' | 'bawah';
  mulai?: AcuanWaktu;
};

export type Adegan = {
  id: string;
  srt: [number, number];
  peta: string;
  kamera: KunciKamera[];
  label?: Label[];
};

export type Tempat = { nama: string; latlon: [number, number] };

export type Storyboard = {
  versi: number;
  judul: string;
  fps: number;
  ukuran: [number, number];
  subtitle?: boolean;
  srt?: string;
  /** Detik gambar mendahului narasi (gerak kamera & pergantian adegan). Bawaan 1. */
  kameraMendahului?: number;
  kubu?: Record<string, { warna: string; label: string }>;
  peta: { id: string; sumber: string; bbox: [number, number, number, number]; zoom?: number }[];
  tempat: Record<string, Tempat>;
  adegan: Adegan[];
};

export type Cue = { no: number; mulai: number; selesai: number; teks: string };

/** Props yang dikirim ke komposisi Remotion (dibuat oleh alat/props.ts). */
export type PropsVideo = {
  storyboard: Storyboard;
  subtitle: Cue[];
  peta: Record<string, MetaPeta>;
  /** Durasi total (detik). */
  durasi: number;
};
