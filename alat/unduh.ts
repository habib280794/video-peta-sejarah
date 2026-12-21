// Unduh dengan cache + catatan (manifest). Setiap unduhan dicatat URL dan tanggalnya.
import { mkdir, readFile, writeFile, appendFile, access } from 'node:fs/promises';
import path from 'node:path';

const UA = 'video-peta-sejarah/0.1';

export const ada = async (p: string) => {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
};

/** Ambil URL; simpan di `tujuan`. Kalau sudah ada, pakai cache. Catat di `manifest`. */
export async function unduh(url: string, tujuan: string, manifest?: string): Promise<Buffer> {
  const dariCache = await ada(tujuan);
  let isi: Buffer;
  if (dariCache) {
    isi = await readFile(tujuan);
  } else {
    let galat: unknown;
    for (let k = 0; k < 5; k++) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': UA } });
        if (!r.ok) throw new Error(`HTTP ${r.status} untuk ${url}`);
        isi = Buffer.from(await r.arrayBuffer());
        await mkdir(path.dirname(tujuan), { recursive: true });
        await writeFile(tujuan, isi);
        galat = undefined;
        break;
      } catch (e) {
        galat = e;
        await new Promise((ok) => setTimeout(ok, 1500 * (k + 1)));
      }
    }
    if (galat) throw galat;
  }
  if (manifest) {
    await mkdir(path.dirname(manifest), { recursive: true });
    await appendFile(
      manifest,
      JSON.stringify({ url, tanggal: new Date().toISOString().slice(0, 10), cache: dariCache }) + '\n',
    );
  }
  return isi!;
}

/** Jalankan tugas dengan paralel terbatas. */
export async function paralel<T, H>(daftar: T[], n: number, kerja: (x: T) => Promise<H>): Promise<H[]> {
  const hasil: H[] = new Array(daftar.length);
  let i = 0;
  const pekerja = Array.from({ length: Math.min(n, daftar.length) }, async () => {
    while (i < daftar.length) {
      const j = i++;
      hasil[j] = await kerja(daftar[j]);
    }
  });
  await Promise.all(pekerja);
  return hasil;
}
