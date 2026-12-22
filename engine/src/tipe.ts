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
export type KunciKamera = {
  t: AcuanWaktu;
  pusat?: Lokasi;
  zoom?: number;
  bingkai?: Lokasi[];
  lama?: number;
  /** derajat, 0 = dari atas, maks 40 = rebah ke belakang. Berlaku terus (juga ke adegan berikutnya) sampai diubah. */
  miring?: number;
  /** derajat, positif = peta berputar searah jarum jam. Berlaku terus sampai diubah. */
  putar?: number;
};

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

export type ModePeta = 'kuno' | 'modern';

/**
 * Efek per adegan. `mulai` bawaan = awal adegan; `selesai` bawaan = akhir adegan
 * (gelembung: secukupnya untuk dibaca). Malam/hujan yang berlanjut ke adegan berikutnya
 * (ditulis lagi di adegan itu tanpa `mulai`) menyambung tanpa berkedip.
 */
export type Efek =
  /** Layar gelap kebiruan; `di` = subjek yang tetap diterangi lingkaran cahaya lembut. */
  | { jenis: 'malam'; di?: Lokasi; kekuatan?: number; mulai?: AcuanWaktu; selesai?: AcuanWaktu }
  /** Hujan; `kilat`: true = sambaran sesekali, atau daftar waktu sambaran. */
  | { jenis: 'hujan'; kilat?: boolean | AcuanWaktu[]; deras?: number; mulai?: AcuanWaktu; selesai?: AcuanWaktu }
  /** Guncangan layar singkat (benturan pasukan, gempa). `lama` bawaan 0,6 s, `kekuatan` 0–1 (bawaan 0,6). */
  | { jenis: 'guncang'; mulai?: AcuanWaktu; lama?: number; kekuatan?: number; selesai?: AcuanWaktu }
  /** Pilar cahaya dari langit ke satu titik (momen pertolongan). */
  | { jenis: 'cahaya'; di: Lokasi; mulai?: AcuanWaktu; selesai?: AcuanWaktu }
  /** Gelembung bicara milik tokoh yang tampil di adegan ini. */
  | { jenis: 'gelembung'; tokoh: string; teks: string; mulai?: AcuanWaktu; selesai?: AcuanWaktu }
  /** Panel kertas: ayat/hadis (arab) + terjemah (teks), atau catatan. */
  | {
      jenis: 'panel';
      judul?: string;
      arab?: string;
      teks?: string;
      posisi?: 'tengah' | 'kiri' | 'kanan';
      mulai?: AcuanWaktu;
      selesai?: AcuanWaktu;
    };

export type Adegan = {
  id: string;
  srt: [number, number];
  /** Mode peta: "kuno" (bawaan; tanpa batas negara, nama kuno) atau "modern". */
  peta?: ModePeta;
  /**
   * Transisi dulu-sekarang: lama (detik) peralihan dari mode adegan sebelumnya ke mode adegan ini,
   * mulai di awal adegan. Kamera tetap berjalan; hanya lapisan peta yang berganti.
   */
  transisiPeta?: number;
  /** Tahun lapisan wilayah kekuasaan (data/wilayah/<tahun>.json); hanya tampil di mode kuno. */
  wilayah?: number;
  /** Sungai besar + labelnya (bawaan: tampil). */
  sungai?: boolean;
  kamera: KunciKamera[];
  label?: Label[];
  /** Teks pita tanggal kiri atas; baris baru dengan "\n". */
  pitaTanggal?: string;
  tokoh?: TokohAdegan[];
  pasukan?: PasukanAdegan[];
  rute?: RuteAdegan[];
  efek?: Efek[];
};

/** Tempat (gazetteer data/tempat.json, bisa ditimpa/ditambah di storyboard). */
export type Tempat = {
  nama: string;
  latlon: [number, number];
  /** Nama di mode modern; null = tidak ada padanan (label hilang di peta modern). Bawaan: sama dengan nama. */
  namaModern?: string | null;
  alias?: string[];
  ketelitian?: 'tepat' | 'perkiraan';
  negaraModern?: string;
  berdiri?: number;
  sumber?: string[];
  catatan?: string;
};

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
  /**
   * Tempat tambahan/penimpa. Tempat dari gazetteer (data/tempat.json) tidak perlu ditulis di sini.
   * Wilayah peta dihitung otomatis dari semua tempat & bingkai yang dipakai adegan.
   */
  tempat?: Record<string, Partial<Tempat> & { latlon?: [number, number] }>;
  tokoh?: Record<string, Tokoh>;
  /**
   * Pembuka: bola dunia berputar lalu menukik ke peta adegan pertama. Tampil `lama` detik (bawaan 5)
   * di awal video, bersamaan dengan narasi. `dari` = [lintang, bujur] yang terlihat lebih dulu.
   */
  pembukaGlobe?: { lama?: number; dari?: [number, number] };
  /** Logo transparan kanan bawah (path di folder proyek). */
  logo?: string;
  /** Audio. Path relatif ke folder proyek. */
  audio?: {
    /** Narasi (wajib untuk video akhir): mp3/wav/m4a/flac/ogg. */
    narasi?: string;
    /** Musik latar (opsional), diulang sepanjang video. */
    musik?: string;
    /** Level musik saat ada narasi, relatif terhadap narasi (dB). Bawaan -18 (pedoman: -15 s.d. -20). */
    musikDb?: number;
    /** Musik naik 6 dB di jeda narasi (bawaan: ya). */
    ducking?: boolean;
  };
  adegan: Adegan[];
};

export type Cue = { no: number; mulai: number; selesai: number; teks: string };

/** Data vektor satu wilayah peta, sudah diproyeksikan ke piksel peta dasar. */
export type VektorPeta = {
  /** Sungai: n = nama Natural Earth, r = scalerank, g = garis [x0,y0,x1,y1,...] */
  sungai: { n: string; r: number; g: number[][] }[];
  /** Nama sungai per mode (dari data/sungai.json), dikunci nama Natural Earth. */
  namaSungai: Record<string, { kuno: string; modern: string }>;
  /** Garis batas negara modern (sudut pandang Indonesia, Natural Earth). */
  batas: number[][];
  negara: { nama: string; x: number; y: number; rank: number }[];
  kota: { nama: string; x: number; y: number; rank: number; ibukota: boolean }[];
  /** Lapisan wilayah kekuasaan per tahun. */
  wilayah: Record<
    string,
    {
      judul: string;
      label: string;
      kredit: string;
      daftar: { id: string; nama: string; warna: string; cincin: number[]; label: [number, number][] }[];
    }
  >;
};

/** Satu wilayah peta (beberapa adegan berurutan berbagi peta dasar yang sama). */
export type WilayahPeta = {
  id: string;
  adegan: string[];
  dasar: MetaPeta;
  /** Peta detail (zoom lebih tinggi) untuk bagian yang didekati kamera. */
  detail: MetaPeta[];
  /** Masker darat (PNG, putih = darat) seukuran peta dasar; untuk memotong arsiran wilayah di laut. */
  darat: string;
  vektor: VektorPeta;
};

/** Props yang dikirim ke komposisi Remotion (dibuat oleh alat/props.ts). */
export type PropsVideo = {
  /** Storyboard dengan `tempat` sudah digabung dengan gazetteer. */
  storyboard: Storyboard & { tempat: Record<string, Tempat> };
  subtitle: Cue[];
  peta: WilayahPeta[];
  /** Gambar untuk pembuka globe: peta dunia, lalu (bila perlu) peta sekitar yang lebih tajam. */
  globe?: MetaPeta[];
  /** Durasi total (detik). */
  durasi: number;
};
