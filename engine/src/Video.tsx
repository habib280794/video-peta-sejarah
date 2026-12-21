// Komposisi utama: storyboard + subtitle + peta -> frame.
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Adegan, AcuanWaktu, Gerak, PropsVideo } from './tipe';
import { hitungKamera, keLayar, type Layar } from './kamera';
import { buatKeLatlon, kunciAdegan } from './kameraAdegan';
import { latlonKePiksel, xKeBujur, yKeLintang, type MetaPeta } from './proyeksi';
import { keDetik, rentangAdegan, type RentangAdegan } from './waktu';
import { LapisPeta } from './komponen/LapisPeta';
import { LabelNegara, LabelSungai, LabelWilayah } from './komponen/LabelPeta';
import type { Segmen } from './gerak';
import { muatFont } from './font';
import { PITA_SUBTITLE, WARNA_KUBU_BAWAAN } from './tema';
import { Panggung } from './komponen/Panggung';
import { FilterKapur } from './komponen/FilterKapur';
import { LabelTempat, kotakLabel } from './komponen/LabelTempat';
import { KreditPeta } from './komponen/KreditPeta';
import { FilmTua } from './komponen/FilmTua';
import { Subtitle, pecahCue } from './komponen/Subtitle';
import { Rute } from './komponen/Rute';
import { Pasukan } from './komponen/Pasukan';
import { PapanTokoh } from './komponen/PapanTokoh';
import { PitaTanggal } from './komponen/PitaTanggal';
import { Logo } from './komponen/Logo';

muatFont();

const halus = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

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
  const wilayah = peta.find((w) => w.adegan.includes(adegan.id));
  if (!wilayah) throw new Error(`Adegan "${adegan.id}" belum punya peta. Jalankan: npm run peta -- <folder-proyek>`);
  const meta = wilayah.dasar;

  // ---------- penerjemah storyboard ----------
  const keLatlon = buatKeLatlon(sb.tempat);
  const detik = (a: AcuanWaktu | undefined, bawaan: number) => (a === undefined ? bawaan : keDetik(a, subtitle, r));
  const keSegmen = (g: Gerak[] | undefined): Segmen[] =>
    (g ?? []).map((s) => {
      const t0 = keDetik(s.mulai, subtitle, r);
      return { ke: keLatlon(s.ke), t0, t1: t0 + (s.lama ?? 3) };
    });
  const idKubu = Object.keys(sb.kubu ?? {});
  const warnaKubu = (k: string | undefined) =>
    k ? sb.kubu?.[k]?.warna ?? WARNA_KUBU_BAWAAN[Math.max(0, idKubu.indexOf(k)) % WARNA_KUBU_BAWAAN.length] : null;

  // Benda yang sudah tampil di adegan sebelumnya (peta dasar sama) tidak dianimasikan muncul lagi.
  const sebelum = iAktif > 0 && wilayah.adegan.includes(sb.adegan[iAktif - 1].id) ? sb.adegan[iAktif - 1] : null;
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
  const kunci = kunciAdegan(sb, adegan, r, subtitle, meta, layar, keLatlon);
  const kam = hitungKamera(kunci, t, r, meta, layar);
  const kamAkhir = hitungKamera(kunci, r.selesai - 0.05, r, meta, layar);

  // ---------- mode peta: kuno / modern, dengan transisi dulu-sekarang ----------
  // m = 0 kuno penuh, 1 modern penuh.
  const modeIni = adegan.peta ?? 'kuno';
  const modeSebelum = sebelum ? sebelum.peta ?? 'kuno' : modeIni;
  const transisi = adegan.transisiPeta && sebelum && modeSebelum !== modeIni ? adegan.transisiPeta : 0;
  const p = transisi ? Math.min(1, Math.max(0, (t - r.mulai) / transisi)) : 1;
  const m = modeIni === 'modern' ? p : 1 - p;
  const opKuno = 1 - halus(0.15, 0.55, m); // nama kuno memudar...
  const opModern = halus(0.45, 0.9, m); // ...lalu nama modern muncul
  const tarikanBatas = halus(0, 0.6, m); // batas negara tergambar lebih dulu
  // Wilayah kekuasaan: hanya di peta kuno; saat transisi, wilayah adegan sebelumnya ikut memudar.
  const tahunWilayah = adegan.wilayah ?? (transisi ? sebelum?.wilayah : undefined) ?? null;
  const wilayahBaru = tahunWilayah !== null && sebelum?.wilayah !== tahunWilayah;
  const opWilayah = tahunWilayah === null ? 0 : (1 - halus(0, 0.4, m)) * (wilayahBaru ? halus(r.mulai, r.mulai + 1.2, t) : 1);
  const dataWilayah = tahunWilayah !== null ? wilayah.vektor.wilayah[tahunWilayah] : undefined;
  if (tahunWilayah !== null && !dataWilayah)
    throw new Error(`Data wilayah tahun ${tahunWilayah} tidak ada di peta. Jalankan ulang: npm run peta`);
  const kredit = [
    ...meta.kredit,
    ...(opModern > 0.01 ? ['Batas negara: Natural Earth (sudut pandang Indonesia)'] : []),
    ...(opWilayah > 0.01 && dataWilayah ? [dataWilayah.kredit] : []),
  ];

  // ---------- label tempat + aturan tumpang-tindih ----------
  // Label yang menimpa label lain yang sudah tampil memudar. Prioritas = urutan di storyboard.
  const infoLabel = (adegan.label ?? []).map((l, j) => {
    const tp = sb.tempat[l.tempat];
    if (!tp) throw new Error(`Label: tempat "${l.tempat}" tidak ada di gazetteer maupun storyboard`);
    const mulai = l.mulai !== undefined ? keDetik(l.mulai, subtitle, r) : r.mulai + 0.3 + j * 0.25;
    const sejak = l.mulai === undefined && ada.label.has(l.tempat) ? null : t - mulai;
    // nama modern: bawaan sama dengan nama kuno; null = tidak ada padanan modern
    const namaModern = tp.namaModern === undefined ? tp.nama : tp.namaModern;
    // Sisi otomatis (kalau storyboard tidak menentukan): kanan, kecuali di posisi AKHIR kamera
    // adegan ini teksnya akan keluar tepi kanan -> kiri. Ditetapkan sekali per adegan supaya tidak melompat.
    let sisi = l.sisi;
    if (!sisi) {
      const [px, py] = latlonKePiksel(tp.latlon, meta);
      const [x, y] = keLayar(kamAkhir, layar, px, py);
      const panjang = Math.max(tp.nama.length, (namaModern ?? '').length);
      const contoh = 'x'.repeat(panjang);
      const kanan = kotakLabel(x, y, contoh, l.ukuran, 'kanan');
      const kiri = kotakLabel(x, y, contoh, l.ukuran, 'kiri');
      sisi = kanan[1] > layar.lebar - 24 && kiri[0] > 24 ? 'kiri' : 'kanan';
    }
    return { l: { ...l, sisi }, tp, sejak, namaModern, fKuno: 1, fModern: 1 };
  });
  const kotakTerpakai: [number, number, number, number][] = [];
  for (const gaya of ['kapur', 'modern'] as const) {
    const diterima: [number, number, number, number][] = [];
    const opGaya = gaya === 'modern' ? opModern : opKuno;
    for (const info of infoLabel) {
      const nama = gaya === 'modern' ? info.namaModern : info.tp.nama;
      if (nama === null || (info.sejak !== null && info.sejak < 0)) continue;
      const [px, py] = latlonKePiksel(info.tp.latlon, meta);
      const [x, y] = keLayar(kam, layar, px, py);
      const b = kotakLabel(x, y, nama, info.l.ukuran, info.l.sisi, gaya);
      const luasB = (b[1] - b[0]) * (b[3] - b[2]);
      let tumpang = 0;
      for (const a of diterima) {
        const ix = Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
        const iy = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[2], b[2]));
        tumpang = Math.max(tumpang, (ix * iy) / Math.min(luasB, (a[1] - a[0]) * (a[3] - a[2])));
      }
      const f = 1 - halus(0.02, 0.12, tumpang);
      if (gaya === 'modern') info.fModern = f;
      else info.fKuno = f;
      if (f > 0.5) {
        diterima.push(b);
        if (opGaya > 0.3) kotakTerpakai.push(b);
      }
    }
  }

  // Kota modern otomatis (ibu kota & kota besar), kecuali yang berdekatan dengan label adegan.
  const titikLabel = (adegan.label ?? []).map((l) => latlonKePiksel(sb.tempat[l.tempat].latlon, meta));
  const kotaModern =
    opModern > 0.001
      ? wilayah.vektor.kota.filter((k) => titikLabel.every(([x, y]) => Math.hypot(x - k.x, y - k.y) * kam.skala > 90))
      : [];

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
      <Panggung
        wilayah={wilayah}
        kam={kam}
        layar={layar}
        lapisPeta={
          <LapisPeta
            vektor={wilayah.vektor}
            lebar={meta.lebar}
            tinggi={meta.tinggi}
            darat={wilayah.darat}
            k={{ s: kam.skala, batas: tarikanBatas, wilayah: opWilayah, tahun: tahunWilayah, sungai: adegan.sungai !== false }}
          />
        }
      >
        <LabelWilayah vektor={wilayah.vektor} tahun={tahunWilayah} opasitas={opWilayah} hindari={kotakTerpakai} />
        <LabelNegara vektor={wilayah.vektor} opasitas={opModern} />
        {adegan.sungai !== false && <LabelSungai vektor={wilayah.vektor} modern={opModern} />}
        {kotaModern.map((k) => (
          <LabelTempat
            key={`kota-${k.nama}`}
            nama={k.nama}
            latlon={[yKeLintang(k.y + meta.asalY, meta.zoom), xKeBujur(k.x + meta.asalX, meta.zoom)]}
            ukuran="kecil"
            gaya="modern"
            sejak={null}
            opasitasLuar={opModern * (k.ibukota ? 1 : 0.9)}
          />
        ))}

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

        {infoLabel.map(({ l, tp, sejak, namaModern, fKuno, fModern }) => (
          <React.Fragment key={l.tempat}>
            {opKuno * fKuno > 0.001 && (
              <LabelTempat
                nama={tp.nama}
                latlon={tp.latlon}
                ukuran={l.ukuran}
                sisi={l.sisi}
                sejak={sejak}
                opasitasLuar={opKuno * fKuno}
              />
            )}
            {namaModern !== null && opModern * fModern > 0.001 && (
              <LabelTempat
                nama={namaModern}
                latlon={tp.latlon}
                ukuran={l.ukuran}
                sisi={l.sisi}
                sejak={sejak}
                gaya="modern"
                opasitasLuar={opModern * fModern}
              />
            )}
          </React.Fragment>
        ))}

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
      <KreditPeta kredit={kredit} />
      {sb.logo && <Logo src={sb.logo} pita={layar.pita} />}
      {pakaiSubtitle && <Subtitle cues={cues} t={t} tinggiPita={layar.pita} />}
    </AbsoluteFill>
  );
};

export type { Adegan, RentangAdegan, MetaPeta };
