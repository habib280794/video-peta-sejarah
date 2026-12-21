// Komposisi utama: storyboard + subtitle + peta -> frame.
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Adegan, AcuanWaktu, Gerak, Lokasi, PropsVideo } from './tipe';
import { bingkaiKeKunci, hitungKamera, susunKunci, type KunciMentah, type Layar } from './kamera';
import { latlonKePiksel, type MetaPeta } from './proyeksi';
import { dariSrt, keDetik, mendahului, rentangAdegan, type RentangAdegan } from './waktu';
import type { Segmen } from './gerak';
import { muatFont } from './font';
import { PITA_SUBTITLE, WARNA_KUBU_BAWAAN } from './tema';
import { Panggung } from './komponen/Panggung';
import { FilterKapur } from './komponen/FilterKapur';
import { LabelTempat } from './komponen/LabelTempat';
import { KreditPeta } from './komponen/KreditPeta';
import { FilmTua } from './komponen/FilmTua';
import { Subtitle, pecahCue } from './komponen/Subtitle';
import { Rute } from './komponen/Rute';
import { Pasukan } from './komponen/Pasukan';
import { PapanTokoh } from './komponen/PapanTokoh';
import { PitaTanggal } from './komponen/PitaTanggal';
import { Logo } from './komponen/Logo';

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

  // ---------- penerjemah storyboard ----------
  const keLatlon = (l: Lokasi): [number, number] => {
    if (Array.isArray(l)) return l;
    const tp = sb.tempat[l];
    if (!tp) throw new Error(`Tempat "${l}" tidak ada di daftar "tempat"`);
    return tp.latlon;
  };
  const detik = (a: AcuanWaktu | undefined, bawaan: number) => (a === undefined ? bawaan : keDetik(a, subtitle, r));
  const keSegmen = (g: Gerak[] | undefined): Segmen[] =>
    (g ?? []).map((s) => {
      const t0 = keDetik(s.mulai, subtitle, r);
      return { ke: keLatlon(s.ke), t0, t1: t0 + (s.lama ?? 3) };
    });
  const idKubu = Object.keys(sb.kubu ?? {});
  const warnaKubu = (k: string | undefined) =>
    k ? sb.kubu?.[k]?.warna ?? WARNA_KUBU_BAWAAN[Math.max(0, idKubu.indexOf(k)) % WARNA_KUBU_BAWAAN.length] : null;

  // Benda yang sudah tampil di adegan sebelumnya (peta sama) tidak dianimasikan muncul lagi.
  const sebelum = iAktif > 0 && sb.adegan[iAktif - 1].peta === adegan.peta ? sb.adegan[iAktif - 1] : null;
  const ada = {
    label: new Set((sebelum?.label ?? []).map((l) => l.tempat)),
    tokoh: new Set((sebelum?.tokoh ?? []).map((x) => x.id)),
    pasukan: new Set((sebelum?.pasukan ?? []).map((x) => x.id ?? x.kubu)),
    rute: new Set((sebelum?.rute ?? []).map((x) => JSON.stringify([x.dari, x.ke]))),
  };
  /** Waktu muncul: kalau tidak ditentukan dan sudah tampil sebelumnya -> jauh di masa lalu (langsung tampil penuh). */
  const waktuMuncul = (mulai: AcuanWaktu | undefined, sudah: boolean, bawaan: number) =>
    mulai === undefined && sudah ? r.mulai - 100 : detik(mulai, bawaan);

  // ---------- kamera ----------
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

  // ---------- pita tanggal ----------
  const pita = adegan.pitaTanggal;
  const pitaSebelum = iAktif > 0 ? sb.adegan[iAktif - 1].pitaTanggal : undefined;
  const pitaSejak = pita ? (pita === pitaSebelum ? null : t - (r.mulai + 0.2)) : null;

  // ---------- tokoh: papan di tempat yang sama digeser berdampingan ----------
  const tokohAdegan = adegan.tokoh ?? [];
  const kelompokDi = new Map<string, string[]>();
  tokohAdegan.forEach((x) => {
    const k = JSON.stringify(x.di);
    kelompokDi.set(k, [...(kelompokDi.get(k) ?? []), x.id]);
  });

  return (
    <AbsoluteFill style={{ background: '#2a1f14' }}>
      <FilterKapur />
      <Panggung meta={meta} kam={kam} layar={layar}>
        {(adegan.rute ?? []).map((x, j) => {
          const kunciRute = JSON.stringify([x.dari, x.ke]);
          return (
            <Rute
              key={`rute-${j}`}
              t={t}
              r={{
                kunci: kunciRute,
                titik: [keLatlon(x.dari), ...(x.via ?? []).map(keLatlon), keLatlon(x.ke)],
                warna: warnaKubu(x.kubu),
                tMulai: waktuMuncul(x.mulai, ada.rute.has(kunciRute), r.mulai + 0.5),
                lama: x.lama ?? 2.5,
                lengkung: x.lengkung ?? 0.18,
                jarak: x.jarak !== false,
              }}
            />
          );
        })}

        {/* urutan lapisan: rute -> pasukan -> nama tempat -> papan tokoh */}
        {(adegan.pasukan ?? []).map((x, j) => {
          const kunciP = x.id ?? x.kubu;
          const kubu = sb.kubu?.[x.kubu];
          const teksLabel =
            x.label === false ? null : typeof x.label === 'string' ? x.label : `${kubu?.label ?? x.kubu} · ${x.jumlah.toLocaleString('id-ID')}`;
          return (
            <Pasukan
              key={`pasukan-${kunciP}-${j}`}
              t={t}
              p={{
                kunci: kunciP,
                awal: keLatlon(x.di),
                segmen: keSegmen(x.gerak),
                tMulai: waktuMuncul(x.mulai, ada.pasukan.has(kunciP), r.mulai + 0.4),
                tBuyar: x.buyar !== undefined ? keDetik(x.buyar, subtitle, r) : null,
                warna: warnaKubu(x.kubu)!,
                simbol: x.simbol ?? 'perisai',
                jumlah: x.jumlah,
                label: teksLabel,
                arah: x.arah ?? 0,
              }}
            />
          );
        })}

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
              sejak={l.mulai === undefined && ada.label.has(l.tempat) ? null : t - mulai}
            />
          );
        })}

        {tokohAdegan.map((x) => {
          const tk = sb.tokoh?.[x.id];
          if (!tk) throw new Error(`Tokoh "${x.id}" tidak ada di daftar "tokoh"`);
          const grup = kelompokDi.get(JSON.stringify(x.di))!;
          const idx = grup.indexOf(x.id);
          const geserOtomatis: [number, number] = [(idx - (grup.length - 1) / 2) * 150, 0];
          return (
            <PapanTokoh
              key={`tokoh-${x.id}`}
              t={t}
              p={{
                kunci: x.id,
                tokoh: tk,
                awal: keLatlon(x.di),
                segmen: keSegmen(x.gerak),
                tMulai: waktuMuncul(x.mulai, ada.tokoh.has(x.id), r.mulai + 0.3),
                glow: !!x.glow,
                warnaKubu: warnaKubu(tk.kubu),
                geser: x.geser ?? geserOtomatis,
              }}
            />
          );
        })}
      </Panggung>
      {/* vignette, sapuan sepia, grain: di atas peta & isinya, di bawah teks antarmuka */}
      <FilmTua />
      {pita && <PitaTanggal teks={pita} sejak={pitaSejak} />}
      <KreditPeta kredit={meta.kredit} />
      {sb.logo && <Logo src={sb.logo} pita={layar.pita} />}
      {pakaiSubtitle && <Subtitle cues={cues} t={t} tinggiPita={layar.pita} />}
    </AbsoluteFill>
  );
};

export type { Adegan, RentangAdegan, MetaPeta };
