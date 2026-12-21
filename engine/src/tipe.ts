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

/** Satu langkah gerak: pindah ke `ke`, mulai pada `mulai`, selama `lama` detik (bawaan 3). */
export type Gerak = { ke: Lokasi; mulai: AcuanWaktu; lama?: number };

/** Kemunculan tokoh di adegan. */
export type TokohAdegan = {
  id: string; // kunci di `tokoh`
  di: Lokasi;
  mulai?: AcuanWaktu; // kapan papan muncul (bawaan: awal adegan)
  gerak?: Gerak[];
  glow?: boolean; // cahaya lembut (Nabi ﷺ selalu bercahaya)
  geser?: [number, number]; // geser papan (px layar), mis. agar tidak bertumpuk
};

export type JenisSimbol = 'perisai' | 'bendera' | 'tombak' | 'orang' | 'unta' | 'tenda' | 'titik';

export type PasukanAdegan = {
  id?: string;
  kubu: string;
  jumlah: number; // angka sejarah; jumlah simbol di layar dibatasi
  simbol?: JenisSimbol; // bawaan: perisai
  di: Lokasi;
  mulai?: AcuanWaktu;
  gerak?: Gerak[];
  buyar?: AcuanWaktu; // kalah: formasi buyar mulai saat ini
  arah?: number; // putaran formasi (derajat); 0 = baris mendatar
  label?: boolean | string; // label jumlah (bawaan: tampil)
};

export type RuteAdegan = {
  dari: Lokasi;
  ke: Lokasi;
  via?: Lokasi[];
  kubu?: string; // warna garis; bawaan putih kapur
  mulai?: AcuanWaktu;
  lama?: number; // durasi menggambar (bawaan 2.5)
  lengkung?: number; // kelengkungan (bawaan 0.18; negatif = ke sisi lain)
  jarak?: boolean; // label jarak (bawaan: tampil)
};

export type Adegan = {
  id: string;
  srt: [number, number];
  peta: string;
  kamera: KunciKamera[];
  label?: Label[];
  /** Teks pita tanggal kiri atas; baris baru dengan "\n". */
  pitaTanggal?: string;
  tokoh?: TokohAdegan[];
  pasukan?: PasukanAdegan[];
  rute?: RuteAdegan[];
};

export type Tempat = { nama: string; latlon: [number, number] };

export type Tokoh = {
  nama: string;
  jenis?: 'nabi' | 'tokoh';
  kubu?: string;
  keterangan?: string; // papan kecil di atas (kabilah/peran)
  gambar?: string; // ikon sendiri (path di folder proyek); bawaan: siluet tanpa wajah
};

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
  tokoh?: Record<string, Tokoh>;
  /** Logo transparan kanan bawah (path di folder proyek). */
  logo?: string;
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
