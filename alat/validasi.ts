// Pemeriksa storyboard: bentuk data (Zod) + pemeriksaan makna (tempat, tokoh, kubu, nomor subtitle,
// acuan waktu, tahun wilayah, berkas). Semua masalah dikumpulkan sekaligus, dengan alamat yang jelas,
// supaya bisa diperbaiki dalam satu kali jalan.
//   npm run validasi -- <folder-proyek>
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { bacaSrt } from '../engine/src/srt';
import type { Cue, Storyboard } from '../engine/src/tipe';
import { keDetik, rentangAdegan } from '../engine/src/waktu';
import { lamaPembuka, PUDAR_GLOBE } from '../engine/src/pembuka';
import { ada } from './unduh';
import { bacaGazetteer } from './tempat';

const AKAR = path.resolve(import.meta.dirname, '..');

const Waktu = z.union([z.string(), z.number()]);
const LatLon = z.tuple([z.number().min(-90).max(90), z.number().min(-180).max(180)]);
const Lokasi = z.union([z.string(), LatLon]);
const Gerak = z.object({ ke: Lokasi, mulai: Waktu, lama: z.number().positive().optional() }).strict();
const Simbol = z.enum(['perisai', 'bendera', 'tombak', 'orang', 'unta', 'tenda', 'titik']);

const Adegan = z
  .object({
    id: z.string().min(1),
    srt: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    peta: z.enum(['kuno', 'modern']).optional(),
    transisiPeta: z.number().positive().optional(),
    wilayah: z.number().int().optional(),
    sungai: z.boolean().optional(),
    kamera: z
      .array(
        z
          .object({
            t: Waktu,
            pusat: Lokasi.optional(),
            zoom: z.number().positive().optional(),
            bingkai: z.array(Lokasi).min(1).optional(),
            lama: z.number().positive().optional(),
            miring: z.number().min(0).max(40).optional(),
            putar: z.number().min(-180).max(180).optional(),
          })
          .strict(),
      )
      .min(1),
    label: z
      .array(
        z
          .object({
            tempat: z.string(),
            ukuran: z.enum(['kecil', 'sedang', 'besar']).optional(),
            sisi: z.enum(['kanan', 'kiri', 'atas', 'bawah']).optional(),
            mulai: Waktu.optional(),
          })
          .strict(),
      )
      .optional(),
    pitaTanggal: z.string().optional(),
    tokoh: z
      .array(
        z
          .object({
            id: z.string(),
            di: Lokasi,
            mulai: Waktu.optional(),
            gerak: z.array(Gerak).optional(),
            glow: z.boolean().optional(),
            geser: z.tuple([z.number(), z.number()]).optional(),
          })
          .strict(),
      )
      .optional(),
    pasukan: z
      .array(
        z
          .object({
            id: z.string().optional(),
            kubu: z.string(),
            jumlah: z.number().int().positive(),
            simbol: Simbol.optional(),
            di: Lokasi,
            mulai: Waktu.optional(),
            gerak: z.array(Gerak).optional(),
            buyar: Waktu.optional(),
            arah: z.number().optional(),
            label: z.union([z.boolean(), z.string()]).optional(),
          })
          .strict(),
      )
      .optional(),
    rute: z
      .array(
        z
          .object({
            dari: Lokasi,
            ke: Lokasi,
            via: z.array(Lokasi).optional(),
            kubu: z.string().optional(),
            mulai: Waktu.optional(),
            lama: z.number().positive().optional(),
            lengkung: z.number().optional(),
            jarak: z.boolean().optional(),
          })
          .strict(),
      )
      .optional(),
    efek: z
      .array(
        z.discriminatedUnion('jenis', [
          z
            .object({
              jenis: z.literal('malam'),
              di: Lokasi.optional(),
              kekuatan: z.number().min(0).max(1).optional(),
              mulai: Waktu.optional(),
              selesai: Waktu.optional(),
            })
            .strict(),
          z
            .object({
              jenis: z.literal('hujan'),
              kilat: z.union([z.boolean(), z.array(Waktu)]).optional(),
              deras: z.number().min(0).max(1).optional(),
              mulai: Waktu.optional(),
              selesai: Waktu.optional(),
            })
            .strict(),
          z
            .object({
              jenis: z.literal('guncang'),
              mulai: Waktu.optional(),
              lama: z.number().positive().max(3).optional(),
              kekuatan: z.number().min(0).max(1).optional(),
              selesai: Waktu.optional(),
            })
            .strict(),
          z.object({ jenis: z.literal('cahaya'), di: Lokasi, mulai: Waktu.optional(), selesai: Waktu.optional() }).strict(),
          z
            .object({
              jenis: z.literal('gelembung'),
              tokoh: z.string(),
              teks: z.string().min(1).max(140),
              mulai: Waktu.optional(),
              selesai: Waktu.optional(),
            })
            .strict(),
          z
            .object({
              jenis: z.literal('panel'),
              judul: z.string().optional(),
              arab: z.string().optional(),
              teks: z.string().max(400).optional(),
              posisi: z.enum(['tengah', 'kiri', 'kanan']).optional(),
              mulai: Waktu.optional(),
              selesai: Waktu.optional(),
            })
            .strict(),
        ]),
      )
      .optional(),
  })
  .strict();

const SkemaStoryboard = z
  .object({
    versi: z.literal(1),
    judul: z.string().min(1),
    fps: z.number().int().min(24).max(60),
    ukuran: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    subtitle: z.boolean().optional(),
    srt: z.string().optional(),
    kameraMendahului: z.number().min(0).max(3).optional(),
    audio: z
      .object({
        narasi: z.string().optional(),
        musik: z.string().optional(),
        musikDb: z.number().min(-30).max(-6).optional(),
        ducking: z.boolean().optional(),
      })
      .strict()
      .optional(),
    kubu: z.record(z.string(), z.object({ warna: z.string().regex(/^#[0-9a-fA-F]{6}$/), label: z.string() }).strict()).optional(),
    tempat: z
      .record(
        z.string(),
        z
          .object({
            nama: z.string().optional(),
            latlon: LatLon.optional(),
            namaModern: z.string().nullable().optional(),
            alias: z.array(z.string()).optional(),
            ketelitian: z.enum(['tepat', 'perkiraan']).optional(),
            negaraModern: z.string().optional(),
            berdiri: z.number().int().optional(),
            sumber: z.array(z.string()).optional(),
            catatan: z.string().optional(),
          })
          .strict(),
      )
      .optional(),
    tokoh: z
      .record(
        z.string(),
        z
          .object({
            nama: z.string(),
            jenis: z.enum(['nabi', 'tokoh']).optional(),
            kubu: z.string().optional(),
            keterangan: z.string().optional(),
            gambar: z.string().optional(),
          })
          .strict(),
      )
      .optional(),
    pembukaGlobe: z.object({ lama: z.number().min(3).max(12).optional(), dari: LatLon.optional() }).strict().optional(),
    logo: z.string().optional(),
    adegan: z.array(Adegan).min(1),
  })
  .strict();

const POLA_WAKTU = /^(awal|akhir|srt:(\d+)(\s*[+-]\s*\d+(\.\d+)?)?)$/;

/** Periksa storyboard di folder proyek. `akhir` = juga wajibkan berkas narasi (untuk video akhir). */
export async function validasi(folder: string, akhir = false): Promise<{ masalah: string[]; peringatan: string[] }> {
  const masalah: string[] = [];
  const peringatan: string[] = [];
  let mentah: unknown;
  try {
    mentah = JSON.parse((await readFile(path.join(folder, 'storyboard.json'), 'utf8')).replace(/^\uFEFF/, ''));
  } catch (e) {
    return { masalah: [`storyboard.json tidak terbaca: ${(e as Error).message}`], peringatan };
  }
  const hasil = SkemaStoryboard.safeParse(mentah);
  if (!hasil.success) {
    for (const i of hasil.error.issues) masalah.push(`${i.path.join('.') || '(akar)'}: ${i.message}`);
    return { masalah, peringatan };
  }
  const sb = hasil.data as Storyboard;

  // ---- berkas ----
  const fileSrt = sb.srt ?? 'input/subtitle.srt';
  let subs: Cue[] = [];
  if (!(await ada(path.join(folder, fileSrt)))) masalah.push(`srt: berkas "${fileSrt}" tidak ada`);
  else {
    subs = bacaSrt(await readFile(path.join(folder, fileSrt), 'utf8'));
    if (!subs.length) masalah.push(`srt: "${fileSrt}" kosong atau formatnya tidak terbaca`);
  }
  for (const [kunci, f] of [['logo', sb.logo], ['audio.narasi', sb.audio?.narasi], ['audio.musik', sb.audio?.musik]] as const)
    if (f && !(await ada(path.join(folder, f)))) masalah.push(`${kunci}: berkas "${f}" tidak ada`);
  if (akhir && !sb.audio?.narasi) masalah.push('audio.narasi: wajib diisi untuk membuat video akhir');
  for (const [id, tk] of Object.entries(sb.tokoh ?? {}))
    if (tk.gambar && !(await ada(path.join(folder, tk.gambar)))) masalah.push(`tokoh.${id}.gambar: berkas "${tk.gambar}" tidak ada`);

  // ---- tempat, kubu, tokoh ----
  const gaz = await bacaGazetteer();
  const idTempat = new Set([...Object.keys(gaz), ...Object.keys(sb.tempat ?? {})]);
  for (const [id, t] of Object.entries(sb.tempat ?? {}))
    if (!gaz[id] && (!t.nama || !t.latlon)) masalah.push(`tempat.${id}: tempat baru wajib punya "nama" dan "latlon"`);
  const idKubu = new Set(Object.keys(sb.kubu ?? {}));
  const idTokoh = new Set(Object.keys(sb.tokoh ?? {}));
  for (const [id, tk] of Object.entries(sb.tokoh ?? {}))
    if (tk.kubu && !idKubu.has(tk.kubu)) masalah.push(`tokoh.${id}.kubu: "${tk.kubu}" tidak ada di "kubu"`);
  const saran = (x: string) => {
    const mirip = [...idTempat].filter((t) => t.includes(x) || x.includes(t)).slice(0, 3);
    return mirip.length ? ` (maksudnya ${mirip.map((m) => `"${m}"`).join(' / ')}?)` : '';
  };
  const cekLokasi = (alamat: string, l: unknown) => {
    if (typeof l === 'string' && !idTempat.has(l))
      masalah.push(`${alamat}: tempat "${l}" tidak ada di gazetteer maupun storyboard.tempat${saran(l)}`);
  };
  const noSrt = new Set(subs.map((c) => c.no));
  const cekWaktu = (alamat: string, w: unknown) => {
    if (w === undefined || typeof w === 'number') return;
    const m = String(w).trim().match(POLA_WAKTU);
    if (!m) return masalah.push(`${alamat}: acuan waktu "${w}" tidak dikenal (pakai "awal", "akhir", "srt:N", "srt:N+1.5" atau angka)`);
    if (m[2] && subs.length && !noSrt.has(+m[2])) masalah.push(`${alamat}: subtitle nomor ${m[2]} tidak ada di SRT`);
  };

  // ---- adegan ----
  const idAdegan = new Set<string>();
  let srtSebelum = 0;
  const tahunWilayah = new Set<number>();
  sb.adegan.forEach((a, i) => {
    const A = `adegan[${i}] (${a.id})`;
    if (idAdegan.has(a.id)) masalah.push(`${A}: id adegan dipakai dua kali`);
    idAdegan.add(a.id);
    const [s0, s1] = a.srt;
    if (s1 < s0) masalah.push(`${A}.srt: [${s0}, ${s1}] terbalik`);
    if (subs.length) for (const s of [s0, s1]) if (!noSrt.has(s)) masalah.push(`${A}.srt: subtitle nomor ${s} tidak ada di SRT`);
    if (s0 <= srtSebelum) masalah.push(`${A}.srt: mulai di subtitle ${s0}, padahal adegan sebelumnya sampai ${srtSebelum} (harus berurutan, tidak tumpang-tindih)`);
    srtSebelum = Math.max(srtSebelum, s1);
    if (a.transisiPeta && i === 0) peringatan.push(`${A}.transisiPeta: adegan pertama tidak punya adegan sebelumnya untuk ditransisikan`);
    if (a.wilayah !== undefined) tahunWilayah.add(a.wilayah);
    if (a.wilayah !== undefined && a.peta === 'modern')
      peringatan.push(`${A}: "wilayah" hanya tampil di peta kuno; di peta modern diabaikan`);

    a.kamera.forEach((k, j) => {
      const K = `${A}.kamera[${j}]`;
      cekWaktu(`${K}.t`, k.t);
      if (!k.pusat && !k.bingkai) masalah.push(`${K}: isi "pusat" (+ "zoom") atau "bingkai"`);
      if (k.pusat) cekLokasi(`${K}.pusat`, k.pusat);
      k.bingkai?.forEach((l, n) => cekLokasi(`${K}.bingkai[${n}]`, l));
    });
    a.label?.forEach((l, j) => {
      if (!idTempat.has(l.tempat)) masalah.push(`${A}.label[${j}]: tempat "${l.tempat}" tidak ada${saran(l.tempat)}`);
      cekWaktu(`${A}.label[${j}].mulai`, l.mulai);
    });
    a.tokoh?.forEach((x, j) => {
      const T = `${A}.tokoh[${j}]`;
      if (!idTokoh.has(x.id)) masalah.push(`${T}: tokoh "${x.id}" tidak ada di daftar "tokoh"`);
      cekLokasi(`${T}.di`, x.di);
      cekWaktu(`${T}.mulai`, x.mulai);
      x.gerak?.forEach((g, n) => (cekLokasi(`${T}.gerak[${n}].ke`, g.ke), cekWaktu(`${T}.gerak[${n}].mulai`, g.mulai)));
    });
    a.pasukan?.forEach((x, j) => {
      const P = `${A}.pasukan[${j}]`;
      if (!idKubu.has(x.kubu)) masalah.push(`${P}.kubu: "${x.kubu}" tidak ada di "kubu"`);
      cekLokasi(`${P}.di`, x.di);
      cekWaktu(`${P}.mulai`, x.mulai);
      cekWaktu(`${P}.buyar`, x.buyar);
      x.gerak?.forEach((g, n) => (cekLokasi(`${P}.gerak[${n}].ke`, g.ke), cekWaktu(`${P}.gerak[${n}].mulai`, g.mulai)));
    });
    a.rute?.forEach((x, j) => {
      const R = `${A}.rute[${j}]`;
      cekLokasi(`${R}.dari`, x.dari);
      cekLokasi(`${R}.ke`, x.ke);
      x.via?.forEach((v, n) => cekLokasi(`${R}.via[${n}]`, v));
      if (x.kubu && !idKubu.has(x.kubu)) masalah.push(`${R}.kubu: "${x.kubu}" tidak ada di "kubu"`);
      cekWaktu(`${R}.mulai`, x.mulai);
    });
    a.efek?.forEach((e, j) => {
      const E = `${A}.efek[${j}] (${e.jenis})`;
      cekWaktu(`${E}.mulai`, e.mulai);
      cekWaktu(`${E}.selesai`, e.selesai);
      if ((e.jenis === 'malam' || e.jenis === 'cahaya') && e.di) cekLokasi(`${E}.di`, e.di);
      if (e.jenis === 'hujan' && Array.isArray(e.kilat)) e.kilat.forEach((w, n) => cekWaktu(`${E}.kilat[${n}]`, w));
      if (e.jenis === 'gelembung' && !a.tokoh?.some((x) => x.id === e.tokoh))
        masalah.push(`${E}.tokoh: "${e.tokoh}" tidak tampil di adegan ini (tambahkan di "tokoh" adegan)`);
      if (e.jenis === 'panel' && !e.arab && !e.teks) masalah.push(`${E}: panel perlu "arab" dan/atau "teks"`);
    });
  });
  // ---- pembuka globe: adegan pertama harus cukup lama, dan isinya jangan muncul saat masih tertutup globe ----
  if (sb.pembukaGlobe && subs.length && !masalah.length) {
    const lama = lamaPembuka(sb);
    const r = rentangAdegan(sb, subs, subs[subs.length - 1].selesai + 1)[0];
    if (r.selesai < lama + 1)
      masalah.push(`pembukaGlobe: adegan pertama hanya ${r.selesai.toFixed(1)} s; perlu paling sedikit ${lama + 1} s (globe ${lama} s + 1 s). Perpanjang adegan pertama atau kecilkan "lama" (min. 3)`);
    const a = sb.adegan[0];
    const cekTertutup = (alamat: string, w: unknown) => {
      if (w === undefined) return;
      const d = keDetik(w as string | number, subs, r);
      if (d < lama - PUDAR_GLOBE) peringatan.push(`adegan[0] (${a.id}).${alamat}: mulai di detik ${d.toFixed(1)}, masih tertutup globe (sampai detik ${lama})`);
    };
    a.label?.forEach((x, j) => cekTertutup(`label[${j}]`, x.mulai));
    a.rute?.forEach((x, j) => cekTertutup(`rute[${j}]`, x.mulai));
    a.efek?.forEach((x, j) => cekTertutup(`efek[${j}]`, x.mulai));
    for (const [n, d] of [['tokoh', a.tokoh], ['pasukan', a.pasukan]] as const)
      d?.forEach((x, j) => (cekTertutup(`${n}[${j}]`, x.mulai), x.gerak?.forEach((g, i) => cekTertutup(`${n}[${j}].gerak[${i}]`, g.mulai))));
    a.kamera.forEach((k, j) => j > 0 && cekTertutup(`kamera[${j}]`, k.t));
  }
  for (const th of tahunWilayah)
    if (!(await ada(path.join(AKAR, 'data', 'wilayah', `${th}.json`))))
      masalah.push(`wilayah ${th}: data/wilayah/${th}.json belum ada (tahun tersedia: lihat folder data/wilayah)`);
  if (subs.length && srtSebelum < subs[subs.length - 1].no)
    peringatan.push(`subtitle ${srtSebelum + 1}–${subs[subs.length - 1].no} tidak masuk adegan mana pun (tetap tampil di adegan terakhir)`);
  return { masalah, peringatan };
}

/** Cetak hasil; lempar galat bila ada masalah. */
export async function validasiAtauGagal(folder: string, akhir = false) {
  const { masalah, peringatan } = await validasi(folder, akhir);
  for (const p of peringatan) console.warn(`Perhatian: ${p}`);
  if (masalah.length) throw new Error(`Storyboard bermasalah (${masalah.length}):\n${masalah.map((m) => `  - ${m}`).join('\n')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const folder = process.argv[2];
  if (!folder) {
    console.error('Pakai: npm run validasi -- <folder-proyek> [--akhir]');
    process.exit(1);
  }
  validasiAtauGagal(path.resolve(folder), process.argv.includes('--akhir'))
    .then(() => console.log('Storyboard lolos pemeriksaan.'))
    .catch((e) => {
      console.error(e.message ?? e);
      process.exit(1);
    });
}
