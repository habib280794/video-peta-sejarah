// Subtitle: satu baris di pita bawah. Tidak pernah dibungkus ke dua baris;
// kalimat yang terlalu panjang dipecah jadi dua cue berurutan (lihat pecahCue).
import React from 'react';
import { interpolate } from 'remotion';
import type { Cue } from '../tipe';
import { FONT, WARNA } from '../tema';
import { TeksCampur, panjangSetara } from './TeksCampur';

const UKURAN_HURUF = 44;
const UKURAN_MIN = 34;
const LEBAR_MAKS = 1720;
// Perkiraan lebar rata-rata satu karakter Noto Sans 600 (dalam em). Sengaja sedikit longgar.
const LEBAR_KARAKTER = 0.56;

const perkiraanLebar = (teks: string, fs: number) => panjangSetara(teks) * LEBAR_KARAKTER * fs;

/** Pecah cue yang tidak muat satu baris (pada ukuran minimum) jadi dua, waktu dibagi sebanding panjang teks. */
export function pecahCue(cues: Cue[]): Cue[] {
  const hasil: Cue[] = [];
  for (const c of cues) {
    if (perkiraanLebar(c.teks, UKURAN_MIN) <= LEBAR_MAKS) {
      hasil.push(c);
      continue;
    }
    const tengah = c.teks.length / 2;
    let iPecah = -1, skor = Infinity;
    for (let i = 1; i < c.teks.length - 1; i++) {
      if (c.teks[i] !== ' ') continue;
      const setelahKoma = /[,;:.]/.test(c.teks[i - 1]) ? 0.5 : 1;
      const s = Math.abs(i - tengah) * setelahKoma;
      if (s < skor) { skor = s; iPecah = i; }
    }
    if (iPecah < 0) { hasil.push(c); continue; }
    const a = c.teks.slice(0, iPecah).trim(), b = c.teks.slice(iPecah + 1).trim();
    const tBagi = c.mulai + ((c.selesai - c.mulai) * a.length) / (a.length + b.length);
    hasil.push(...pecahCue([{ ...c, selesai: tBagi, teks: a }]), ...pecahCue([{ ...c, mulai: tBagi, teks: b }]));
  }
  return hasil;
}

export const Subtitle: React.FC<{ cues: Cue[]; t: number; tinggiPita: number }> = ({ cues, t, tinggiPita }) => {
  const c = cues.find((x) => t >= x.mulai && t < x.selesai);
  if (!c) return null;
  const masuk = interpolate(t, [c.mulai, c.mulai + 0.15, c.selesai - 0.12, c.selesai], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fs = Math.max(UKURAN_MIN, Math.min(UKURAN_HURUF, LEBAR_MAKS / (panjangSetara(c.teks) * LEBAR_KARAKTER)));
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: tinggiPita,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(to top, rgba(22,14,6,0.72) 0%, rgba(22,14,6,0.5) 60%, rgba(22,14,6,0) 100%)',
        opacity: masuk,
      }}
    >
      <div
        style={{
          fontFamily: FONT.teks,
          fontWeight: 600,
          fontSize: fs,
          color: WARNA.subtitle,
          whiteSpace: 'nowrap',
          textShadow: '0 2px 4px rgba(0,0,0,0.8)',
          marginTop: 14,
        }}
      >
        <TeksCampur teks={c.teks} />
      </div>
    </div>
  );
};
