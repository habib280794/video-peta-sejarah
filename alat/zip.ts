// Ekstrak berkas .zip tanpa program luar (tar/unzip berbeda-beda di Windows, macOS, dan Linux).
import { inflateRawSync } from 'node:zlib';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Ekstrak semua berkas di `zip` ke folder `tujuan`. Mendukung isi tanpa kompresi dan deflate. */
export async function ekstrakZip(zip: string, tujuan: string) {
  const b = await readFile(zip);
  // Catatan penutup (EOCD) ada di 22..65557 byte terakhir.
  let e = b.length - 22;
  const batas = Math.max(0, b.length - 65557);
  while (e >= batas && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < batas) throw new Error(`Berkas zip rusak atau belum lengkap: ${zip}. Hapus berkas itu lalu ulangi.`);
  const jumlah = b.readUInt16LE(e + 10);
  let p = b.readUInt32LE(e + 16);
  const akar = path.resolve(tujuan);
  for (let i = 0; i < jumlah; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error(`Daftar isi zip rusak: ${zip}`);
    const metode = b.readUInt16LE(p + 10);
    const ukuranZip = b.readUInt32LE(p + 20);
    const nNama = b.readUInt16LE(p + 28), nEkstra = b.readUInt16LE(p + 30), nKomentar = b.readUInt16LE(p + 32);
    const lokal = b.readUInt32LE(p + 42);
    const nama = b.toString('utf8', p + 46, p + 46 + nNama);
    p += 46 + nNama + nEkstra + nKomentar;
    if (nama.endsWith('/')) continue;
    const keluar = path.resolve(akar, nama);
    if (!keluar.startsWith(akar + path.sep)) throw new Error(`Nama berkas tidak aman di dalam zip: ${nama}`);
    const awal = lokal + 30 + b.readUInt16LE(lokal + 26) + b.readUInt16LE(lokal + 28);
    const isi = b.subarray(awal, awal + ukuranZip);
    if (metode !== 0 && metode !== 8) throw new Error(`Kompresi zip tidak didukung (${metode}): ${nama}`);
    await mkdir(path.dirname(keluar), { recursive: true });
    await writeFile(keluar, metode === 8 ? inflateRawSync(isi) : isi);
  }
}
