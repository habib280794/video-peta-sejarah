// Alat bantu media: ffmpeg/ffprobe bawaan Remotion (tidak perlu memasang ffmpeg sendiri),
// durasi berkas audio, dan durasi video.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Cue, Storyboard } from '../engine/src/tipe';

const require = createRequire(import.meta.url);

/** Folder binari compositor Remotion untuk sistem ini (berisi ffmpeg & ffprobe). */
function folderBinari(): string {
  const nama: Record<string, string> = {
    'win32-x64': '@remotion/compositor-win32-x64-msvc',
    'darwin-x64': '@remotion/compositor-darwin-x64',
    'darwin-arm64': '@remotion/compositor-darwin-arm64',
    'linux-x64': '@remotion/compositor-linux-x64-gnu',
    'linux-arm64': '@remotion/compositor-linux-arm64-gnu',
  };
  const paket = nama[`${process.platform}-${process.arch}`];
  if (!paket) throw new Error(`Sistem ${process.platform}-${process.arch} belum didukung`);
  return path.dirname(require.resolve(`${paket}/package.json`));
}

const exe = (n: string) => path.join(folderBinari(), process.platform === 'win32' ? `${n}.exe` : n);

/** Jalankan ffmpeg/ffprobe; hasil: stdout + stderr. Gagal -> galat berisi akhir stderr. */
export function jalankan(alat: 'ffmpeg' | 'ffprobe', args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((selesai, gagal) => {
    const p = spawn(exe(alat), args, { cwd: folderBinari(), windowsHide: true });
    let stdout = '', stderr = '';
    p.stdout.on('data', (d) => (stdout += d));
    p.stderr.on('data', (d) => (stderr += d));
    p.on('error', gagal);
    p.on('close', (kode) =>
      kode === 0 ? selesai({ stdout, stderr }) : gagal(new Error(`${alat} gagal (kode ${kode}):\n${stderr.slice(-1500)}`)),
    );
  });
}

/** Durasi berkas audio/video (detik). */
export async function durasiMedia(file: string): Promise<number> {
  const { stdout } = await jalankan('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  const d = parseFloat(stdout.trim());
  if (!isFinite(d)) throw new Error(`Durasi tidak terbaca: ${file}`);
  return d;
}

/**
 * Durasi video: sepanjang narasi (+0,5 detik ekor) bila ada berkas narasi,
 * dan paling sedikit sampai subtitle terakhir selesai + 1 detik.
 */
export async function hitungDurasi(folder: string, sb: Storyboard, subtitle: Cue[]): Promise<number> {
  const dariSrt = subtitle[subtitle.length - 1].selesai + 1;
  const narasi = sb.audio?.narasi;
  if (!narasi) return dariSrt;
  try {
    return Math.max(dariSrt, (await durasiMedia(path.join(folder, narasi))) + 0.5);
  } catch {
    return dariSrt; // berkas narasi belum ada: cukup untuk gambar uji
  }
}
