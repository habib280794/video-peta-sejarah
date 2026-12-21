// Komposisi utama: storyboard + subtitle + peta -> frame.
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Adegan, Lokasi, PropsVideo } from './tipe';
import { bingkaiKeKunci, hitungKamera, susunKunci, type KunciMentah, type Layar } from './kamera';
import { latlonKePiksel, type MetaPeta } from './proyeksi';
import { dariSrt, keDetik, mendahului, rentangAdegan, type RentangAdegan } from './waktu';
import { muatFont } from './font';
import { PITA_SUBTITLE } from './tema';
import { Panggung } from './komponen/Panggung';
import { FilterKapur } from './komponen/FilterKapur';
import { LabelTempat } from './komponen/LabelTempat';
import { KreditPeta } from './komponen/KreditPeta';
import { FilmTua } from './komponen/FilmTua';
import { Subtitle, pecahCue } from './komponen/Subtitle';

muatFont();

export const Video: React.FC<PropsVideo> = ({ storyboard: sb, subtitle, peta, durasi }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;

  const pakaiSubtitle = sb.subtitle !== false;
  const layar: Layar = { lebar: width, tinggi: height, pita: pakaiSubtitle ? PITA_SUBTITLE : 0 };
  const rentang = useMemo(() => (sb.adegan?.length ? rentangAdegan(sb, subtitle, durasi) : []), [sb, subtitle, durasi]);
  const cues = useMemo(() => pecahCue(subtitle), [subtitle]);

  const i = rentang.findIndex((r) => t >= r.mulai && t < r.selesai);
  const iAktif = i >= 0 ? i : rentang.length - 1;
  if (iAktif < 0) return <AbsoluteFill style={{ background: '#2a1f14' }} />;

  const adegan = sb.adegan[iAktif];
  const r = rentang[iAktif];
  const meta = peta[adegan.peta];
  if (!meta) throw new Error(`Peta "${adegan.peta}" belum dibuat. Jalankan: npm run peta -- <folder-proyek>`);

  const keLatlon = (l: Lokasi): [number, number] => {
    if (Array.isArray(l)) return l;
    const tp = sb.tempat[l];
    if (!tp) throw new Error(`Tempat "${l}" tidak ada di daftar "tempat"`);
    return tp.latlon;
  };
  const mentah: KunciMentah[] = adegan.kamera.map((k) => {
    const t_ = keDetik(k.t, subtitle, r);
    const dasar = { t: t_, dariSrt: dariSrt(k.t), lama: k.lama };
    if (k.bingkai?.length) {
      const b = bingkaiKeKunci(k.bingkai.map((l) => latlonKePiksel(keLatlon(l), meta)), meta, layar);
      return { ...dasar, x: b.x, y: b.y, zoom: Math.max(1, b.zoom * (k.zoom ?? 1)) };
    }
    if (!k.pusat) throw new Error(`Adegan "${adegan.id}": kunci kamera perlu "pusat" atau "bingkai"`);
    const [x, y] = latlonKePiksel(keLatlon(k.pusat), meta);
    return { ...dasar, x, y, zoom: k.zoom ?? 1 };
  });
  const kunci = susunKunci(mentah, mendahului(sb), r.mulai);
  const kam = hitungKamera(kunci, t, r, meta, layar);

  // Label yang sudah tampil di adegan sebelumnya (peta sama) tidak dimunculkan ulang.
  const sebelum = iAktif > 0 ? sb.adegan[iAktif - 1] : null;
  const sudahTampil = new Set(
    sebelum && sebelum.peta === adegan.peta ? (sebelum.label ?? []).map((l) => l.tempat) : [],
  );

  return (
    <AbsoluteFill style={{ background: '#2a1f14' }}>
      <FilterKapur />
      <Panggung meta={meta} kam={kam} layar={layar}>
        {(adegan.label ?? []).map((l, j) => {
          const tp = sb.tempat[l.tempat];
          if (!tp) throw new Error(`Label: tempat "${l.tempat}" tidak ada di daftar "tempat"`);
          const mulai = l.mulai !== undefined ? keDetik(l.mulai, subtitle, r) : r.mulai + 0.3 + j * 0.25;
          return (
            <LabelTempat
              key={l.tempat}
              nama={tp.nama}
              latlon={tp.latlon}
              ukuran={l.ukuran}
              sisi={l.sisi}
              sejak={l.mulai === undefined && sudahTampil.has(l.tempat) ? null : t - mulai}
            />
          );
        })}
      </Panggung>
      {/* vignette, sapuan sepia, grain: di atas peta & label, di bawah kredit & subtitle */}
      <FilmTua />
      <KreditPeta kredit={meta.kredit} />
      {pakaiSubtitle && <Subtitle cues={cues} t={t} tinggiPita={layar.pita} />}
    </AbsoluteFill>
  );
};

export type { Adegan, RentangAdegan, MetaPeta };
