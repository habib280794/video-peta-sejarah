// Audio video: narasi dinormalkan ke -16 LUFS, musik latar (opsional) di bawah narasi dengan
// "ducking" yang mengikuti waktu bicara dari SRT, lalu dicampur dan dinormalkan sekali lagi.
// Semua memakai ffmpeg bawaan Remotion (lihat media.ts).
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { Cue, Storyboard } from '../engine/src/tipe';
import { jalankan } from './media';

export const TARGET_LUFS = -16;
export const PUNCAK_DBTP = -1.5;
const LRA = 11;
/** Musik naik sebesar ini di jeda narasi. */
const NAIK_JEDA_DB = 6;
/** Jeda lebih pendek dari ini dianggap masih bicara (musik tidak naik-turun terlalu sering). */
const JEDA_MIN = 1.2;
/** Lama musik naik/turun (detik). */
const LANDAI = 0.35;

type Ukur = { input_i: string; input_tp: string; input_lra: string; input_thresh: string; target_offset: string };

/** Ukur kenyaringan (pass 1 loudnorm). `pra` = filter sebelum loudnorm, mis. volume. */
async function ukur(input: string[], target: number, pra = ''): Promise<Ukur> {
  const { stderr } = await jalankan('ffmpeg', [
    '-hide_banner', '-nostats', ...input,
    '-af', `${pra}loudnorm=I=${target}:TP=${PUNCAK_DBTP}:LRA=${LRA}:print_format=json`,
    '-f', 'null', '-',
  ]);
  const json = stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1);
  return JSON.parse(json);
}

/** Filter loudnorm pass 2 (linear, memakai hasil ukur) + kembali ke 48 kHz. */
const normal = (u: Ukur, target: number) =>
  `loudnorm=I=${target}:TP=${PUNCAK_DBTP}:LRA=${LRA}:measured_I=${u.input_i}:measured_TP=${u.input_tp}` +
  `:measured_LRA=${u.input_lra}:measured_thresh=${u.input_thresh}:offset=${u.target_offset}:linear=true,aresample=48000`;

/** Rentang bicara dari SRT; jeda pendek digabung. */
export function rentangBicara(subtitle: Cue[], jedaMin = JEDA_MIN): [number, number][] {
  const r: [number, number][] = [];
  for (const c of [...subtitle].sort((a, b) => a.mulai - b.mulai)) {
    const akhir = r[r.length - 1];
    if (akhir && c.mulai - akhir[1] < jedaMin) akhir[1] = Math.max(akhir[1], c.selesai);
    else r.push([c.mulai, c.selesai]);
  }
  return r;
}

/**
 * Ekspresi volume musik (ffmpeg, dievaluasi per frame audio):
 * 1 saat bicara, naik ke +6 dB di jeda, landai 0,35 s; fade in 1,5 s & fade out 3 s.
 */
function ekspresiMusik(subtitle: Cue[], durasi: number, ducking: boolean): string {
  const naik = (10 ** (NAIK_JEDA_DB / 20) - 1).toFixed(4);
  const fade = `clip(t/1.5,0,1)*clip((${durasi.toFixed(2)}-t)/3,0,1)`;
  if (!ducking) return fade;
  // Perpanjang ambang penggabungan sampai ekspresi cukup pendek untuk baris perintah.
  let jedaMin = JEDA_MIN, bicara = '';
  for (;;) {
    const r = rentangBicara(subtitle, jedaMin);
    const f = (x: number) => x.toFixed(2);
    bicara = r.map(([a, b]) => `clip(min((t-${f(a - LANDAI)})/${LANDAI},(${f(b + LANDAI)}-t)/${LANDAI}),0,1)`).join('+') || '0';
    if (bicara.length < 20000) break;
    jedaMin *= 1.5;
  }
  return `${fade}*(1+${naik}*(1-clip(${bicara},0,1)))`;
}

/**
 * Siapkan audio akhir (WAV 48 kHz stereo) sepanjang `durasi`.
 * Hasil: <proyek>/out/audio/campur.wav
 */
export async function siapkanAudio(folder: string, sb: Storyboard, subtitle: Cue[], durasi: number): Promise<string> {
  const a = sb.audio ?? {};
  if (!a.narasi) throw new Error('storyboard.audio.narasi belum diisi (berkas narasi wajib untuk video akhir)');
  const keluar = path.join(folder, 'out', 'audio');
  await mkdir(keluar, { recursive: true });
  const D = durasi.toFixed(3);

  // 1. Narasi -> -16 LUFS, diperpanjang hening sampai durasi video.
  const fNarasi = path.join(folder, a.narasi);
  console.log('  narasi: mengukur kenyaringan...');
  const uN = await ukur(['-i', fNarasi], TARGET_LUFS);
  console.log(`  narasi: ${uN.input_i} LUFS, puncak ${uN.input_tp} dBTP -> ${TARGET_LUFS} LUFS`);
  const narasi = path.join(keluar, 'narasi.wav');
  await jalankan('ffmpeg', [
    '-hide_banner', '-y', '-i', fNarasi,
    '-af', `${normal(uN, TARGET_LUFS)},apad=whole_dur=${D},atrim=0:${D}`,
    '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', narasi,
  ]);

  // 2. Musik (opsional): diulang, -18 dB (bawaan) di bawah narasi, naik di jeda.
  let campur = narasi;
  if (a.musik) {
    const fMusik = path.join(folder, a.musik);
    const targetMusik = TARGET_LUFS + (a.musikDb ?? -18);
    const uM = await ukur(['-i', fMusik], targetMusik);
    console.log(`  musik: ${uM.input_i} LUFS -> ${targetMusik} LUFS saat narasi${a.ducking !== false ? `, +${NAIK_JEDA_DB} dB di jeda` : ''}`);
    const musik = path.join(keluar, 'musik.wav');
    await jalankan('ffmpeg', [
      '-hide_banner', '-y', '-stream_loop', '-1', '-i', fMusik, '-t', D,
      '-af', `${normal(uM, targetMusik)},volume='${ekspresiMusik(subtitle, durasi, a.ducking !== false)}':eval=frame`,
      '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', musik,
    ]);
    campur = path.join(keluar, 'campur-mentah.wav');
    await jalankan('ffmpeg', [
      '-hide_banner', '-y', '-i', narasi, '-i', musik,
      '-filter_complex', `[0:a][1:a]amix=inputs=2:duration=first:normalize=0[a]`,
      '-map', '[a]', '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', campur,
    ]);
  }

  // 3. Normalisasi akhir: -16 LUFS, puncak -1,5 dBTP.
  const uC = await ukur(['-i', campur], TARGET_LUFS);
  const akhir = path.join(keluar, 'campur.wav');
  await jalankan('ffmpeg', [
    '-hide_banner', '-y', '-i', campur,
    '-af', `${normal(uC, TARGET_LUFS)},atrim=0:${D}`,
    '-ac', '2', '-ar', '48000', '-c:a', 'pcm_s16le', akhir,
  ]);
  return akhir;
}

/** Gabungkan video (tanpa audio) + audio -> MP4 akhir (H.264 disalin, AAC 192 kb/s). */
export async function gabungVideoAudio(video: string, audio: string, keluar: string): Promise<void> {
  await jalankan('ffmpeg', [
    '-hide_banner', '-y', '-i', video, '-i', audio,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-shortest', '-movflags', '+faststart', keluar,
  ]);
}

/** Ukur kenyaringan berkas akhir (untuk laporan). */
export async function kenyaringan(file: string): Promise<{ lufs: number; puncak: number }> {
  const u = await ukur(['-i', file, '-vn'], TARGET_LUFS);
  return { lufs: +u.input_i, puncak: +u.input_tp };
}
