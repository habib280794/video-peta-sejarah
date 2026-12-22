// Subtitle di pita bawah. Layar lebar: satu baris. Layar vertikal/persegi: paling banyak dua baris
// yang panjangnya seimbang. Kalimat yang tetap tidak muat dipecah jadi cue berurutan (lihat pecahCue).
import React from 'react';
import { interpolate } from 'remotion';
import type { Cue } from '../tipe';
import { FONT, WARNA, type AturanSubtitle } from '../tema';
import { TeksCampur, panjangSetara } from './TeksCampur';

// Perkiraan lebar rata-rata satu karakter Noto Sans 600 (dalam em). Sengaja sedikit longgar.
const LEBAR_KARAKTER = 0.56;

/** Boleh memotong di spasi ke-i? Tidak bila sesudahnya ﷺ dan sejenisnya: harus menempel pada namanya. */
const bolehPotong = (teks: string, i: number) => teks[i] === ' ' && !/[\uFDF0-\uFDFF]/.test(teks[i + 1]);

/** Bagi teks menjadi baris (sesuai barisMaks) sehingga baris terpanjangnya sependek mungkin. */
function bagiBaris(teks: string, a: AturanSubtitle): { baris: string[]; terpanjang: number } {
  const utuh = panjangSetara(teks);
  let hasil = { baris: [teks], terpanjang: utuh };
  if (a.barisMaks === 1 || utuh * LEBAR_KARAKTER * a.hurufMaks <= a.lebarMaks) return hasil;
  for (let i = 1; i < teks.length - 1; i++) {
    if (!bolehPotong(teks, i)) continue;
    const b = [teks.slice(0, i).trim(), teks.slice(i + 1).trim()];
    const p = Math.max(panjangSetara(b[0]), panjangSetara(b[1]));
    if (p < hasil.terpanjang) hasil = { baris: b, terpanjang: p };
  }
  return hasil;
}

/** Pecah cue yang tidak muat (pada ukuran huruf minimum) jadi dua, waktu dibagi sebanding panjang teks. */
export function pecahCue(cues: Cue[], aturan: AturanSubtitle): Cue[] {
  const hasil: Cue[] = [];
  for (const c of cues) {
    if (bagiBaris(c.teks, aturan).terpanjang * LEBAR_KARAKTER * aturan.hurufMin <= aturan.lebarMaks) {
      hasil.push(c);
      continue;
    }
    const tengah = c.teks.length / 2;
    let iPecah = -1, skor = Infinity;
    for (let i = 1; i < c.teks.length - 1; i++) {
      if (!bolehPotong(c.teks, i)) continue;
      const setelahKoma = /[,;:.]/.test(c.teks[i - 1]) ? 0.5 : 1;
      const s = Math.abs(i - tengah) * setelahKoma;
      if (s < skor) { skor = s; iPecah = i; }
    }
    if (iPecah < 0) { hasil.push(c); continue; }
    const a = c.teks.slice(0, iPecah).trim(), b = c.teks.slice(iPecah + 1).trim();
    const tBagi = c.mulai + ((c.selesai - c.mulai) * a.length) / (a.length + b.length);
    hasil.push(...pecahCue([{ ...c, selesai: tBagi, teks: a }, { ...c, mulai: tBagi, teks: b }], aturan));
  }
  return hasil;
}

export const Subtitle: React.FC<{ cues: Cue[]; t: number; aturan: AturanSubtitle }> = ({ cues, t, aturan }) => {
  const c = cues.find((x) => t >= x.mulai && t < x.selesai);
  if (!c) return null;
  const masuk = interpolate(t, [c.mulai, c.mulai + 0.15, c.selesai - 0.12, c.selesai], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const { baris, terpanjang } = bagiBaris(c.teks, aturan);
  // boleh di bawah hurufMin hanya untuk satu kata yang luar biasa panjang (tidak bisa dipecah)
  const fs = Math.min(aturan.hurufMaks, aturan.lebarMaks / (terpanjang * LEBAR_KARAKTER));
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: aturan.pita,
        boxSizing: 'border-box',
        paddingBottom: aturan.kosongBawah,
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
          textAlign: 'center',
          ...(baris.length > 1 ? { lineHeight: 1.28 } : {}),
        }}
      >
        {baris.map((b, i) => (
          <div key={i}>
            <TeksCampur teks={b} />
          </div>
        ))}
      </div>
    </div>
  );
};
