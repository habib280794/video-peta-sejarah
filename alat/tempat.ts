// Gabungkan gazetteer (data/tempat.json) dengan tempat tambahan/penimpa di storyboard.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Storyboard, Tempat } from '../engine/src/tipe';

const AKAR = path.resolve(import.meta.dirname, '..');

export async function bacaGazetteer(): Promise<Record<string, Tempat>> {
  const isi = JSON.parse(await readFile(path.join(AKAR, 'data', 'tempat.json'), 'utf8'));
  delete isi._tentang;
  return isi;
}

export async function gabungTempat(sb: Storyboard): Promise<Record<string, Tempat>> {
  const hasil = await bacaGazetteer();
  for (const [id, t] of Object.entries(sb.tempat ?? {})) {
    const lama = hasil[id];
    const baru = { ...lama, ...t } as Tempat;
    if (!baru.nama || !baru.latlon)
      throw new Error(`Tempat "${id}" di storyboard perlu "nama" dan "latlon" (tidak ada di gazetteer)`);
    hasil[id] = baru;
  }
  return hasil;
}
