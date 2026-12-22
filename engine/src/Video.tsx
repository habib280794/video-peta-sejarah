// Komposisi utama: storyboard + subtitle + peta -> frame.
// Semua perhitungan keadaan ada di keadaan.ts; berkas ini hanya menggambar.
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Adegan, PropsVideo } from './tipe';
import type { Layar } from './kamera';
import { xKeBujur, yKeLintang, type MetaPeta } from './proyeksi';
import { rentangAdegan, type RentangAdegan } from './waktu';
import { geseranPada, hitungKeadaan, type Masukan } from './keadaan';
import { LapisPeta } from './komponen/LapisPeta';
import { LabelNegara, LabelSungai, LabelWilayah } from './komponen/LabelPeta';
import { muatFont } from './font';
import { aturanSubtitle } from './tema';
import { Panggung } from './komponen/Panggung';
import { Globe } from './komponen/Globe';
import { hitungGlobe } from './pembuka';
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
import { Cahaya, Gelembung, Hujan, Malam, Panel } from './komponen/Efek';

muatFont();

export const Video: React.FC<PropsVideo> = ({ storyboard: sb, subtitle, peta, globe: gambarGlobe, durasi }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;

  const pakaiSubtitle = sb.subtitle !== false;
  const aturan = useMemo(() => aturanSubtitle(width, height), [width, height]);
  const masukan: Masukan = useMemo(() => {
    const layar: Layar = { lebar: width, tinggi: height, pita: pakaiSubtitle ? aturan.pita : 0 };
    const rentang = sb.adegan?.length ? rentangAdegan(sb, subtitle, durasi) : [];
    return { storyboard: sb, subtitle, peta, durasi, rentang, layar };
  }, [sb, subtitle, peta, durasi, width, height, pakaiSubtitle, aturan]);
  const cues = useMemo(() => pecahCue(subtitle, aturan), [subtitle, aturan]);

  const k = hitungKeadaan(masukan, t);
  if (!k) return <AbsoluteFill style={{ background: '#2a1f14' }} />;
  const { layar } = masukan;
  const { adegan, wilayah, meta, kam } = k;

  // papan, pasukan & label jarak digeser penata letak supaya tidak saling menimpa
  const geseran = geseranPada(masukan, t, k.iAktif);
  const geserDari = (id: string): [number, number] => geseran.get(id) ?? [0, 0];

  const globe = gambarGlobe ? hitungGlobe(sb, t, kam, meta, layar) : null;

  return (
    <AbsoluteFill style={{ background: '#2a1f14' }}>
      <FilterKapur />
      {/* lapisan dunia (peta + isinya + suasana) ikut berguncang bersama */}
      <AbsoluteFill style={{ transform: `translate(${k.guncang[0]}px, ${k.guncang[1]}px)` }}>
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
            k={{ s: kam.skala, batas: k.tarikanBatas, wilayah: k.opWilayah, tahun: k.tahunWilayah, sungai: adegan.sungai !== false }}
          />
        }
      >
        <LabelWilayah vektor={wilayah.vektor} tahun={k.tahunWilayah} opasitas={k.opWilayah} hindari={k.kotakTerpakai} />
        <LabelNegara vektor={wilayah.vektor} opasitas={k.opModern} />
        {adegan.sungai !== false && <LabelSungai vektor={wilayah.vektor} modern={k.opModern} hindari={k.kotakTerpakai} />}
        {k.kotaModern.map((kota) => (
          <LabelTempat
            key={`kota-${kota.nama}`}
            nama={kota.nama}
            latlon={[yKeLintang(kota.y + meta.asalY, meta.zoom), xKeBujur(kota.x + meta.asalX, meta.zoom)]}
            ukuran="kecil"
            gaya="modern"
            sejak={null}
            opasitasLuar={k.opModern * (kota.ibukota ? 1 : 0.9)}
          />
        ))}

        {k.ruteSiap.map((p, j) => (
          <Rute key={`rute-${j}`} t={t} r={p} geserLabel={geserDari(`rute-${j}`)} />
        ))}

        {/* urutan lapisan: rute -> pasukan -> nama tempat -> label jarak -> papan tokoh */}
        {k.pasukanSiap.map((p, j) => (
          <Pasukan key={`pasukan-${p.kunci}-${j}`} t={t} p={p} geser={geserDari(`pasukan-${p.kunci}`)} skala={k.skalaPasukan} />
        ))}

        {k.infoLabel.map(({ l, tp, sejak, namaModern, fKuno, fModern }) => (
          <React.Fragment key={l.tempat}>
            {k.opKuno * fKuno > 0.001 && (
              <LabelTempat
                nama={tp.nama}
                latlon={tp.latlon}
                ukuran={l.ukuran}
                sisi={l.sisi}
                sejak={sejak}
                opasitasLuar={k.opKuno * fKuno}
              />
            )}
            {namaModern !== null && k.opModern * fModern > 0.001 && (
              <LabelTempat
                nama={namaModern}
                latlon={tp.latlon}
                ukuran={l.ukuran}
                sisi={l.sisi}
                sejak={sejak}
                gaya="modern"
                opasitasLuar={k.opModern * fModern}
              />
            )}
          </React.Fragment>
        ))}

        {k.tokohSiap.map((p) => {
          const [gx, gy] = geserDari(`tokoh-${p.kunci}`);
          return (
            <PapanTokoh key={`tokoh-${p.kunci}`} t={t} p={{ ...p, geser: [p.geser[0] + gx, p.geser[1] + gy] }} skala={k.skalaPapan} />
          );
        })}
      </Panggung>
      {globe && gambarGlobe && <Globe lapis={gambarGlobe} g={globe} kam={kam} meta={meta} layar={layar} />}
      {/* suasana: malam menggelapkan peta & isinya, cahaya menembus gelap, hujan paling depan */}
      {k.efekSiap.map((e, j) => (e.jenis === 'malam' ? <Malam key={`malam-${j}`} e={e} t={t} /> : null))}
      {k.efekSiap.map((e, j) => (e.jenis === 'cahaya' ? <Cahaya key={`cahaya-${j}`} e={e} t={t} layar={layar} /> : null))}
      {k.efekSiap.map((e, j) => (e.jenis === 'hujan' ? <Hujan key={`hujan-${j}`} e={e} t={t} layar={layar} /> : null))}
      </AbsoluteFill>
      {/* vignette, sapuan sepia, grain: di atas peta & isinya, di bawah teks antarmuka */}
      <FilmTua />
      {k.efekSiap.map((e, j) => {
        if (e.jenis !== 'gelembung') return null;
        const b = k.benda.find((x) => x.id === `tokoh-${e.tokoh}`);
        if (!b) return null;
        const [gx, gy] = geserDari(b.id);
        const papan: [number, number, number, number] = [b.kotak[0] + gx, b.kotak[1] + gx, b.kotak[2] + gy, b.kotak[3] + gy];
        return <Gelembung key={`gelembung-${j}`} e={e} t={t} papan={papan} layar={layar} />;
      })}
      {k.pita && <PitaTanggal teks={k.pita} sejak={k.pitaSejak} />}
      <KreditPeta kredit={k.kredit} />
      {sb.logo && <Logo src={sb.logo} pita={layar.pita} />}
      {k.efekSiap.map((e, j) => (e.jenis === 'panel' ? <Panel key={`panel-${j}`} e={e} t={t} layar={layar} /> : null))}
      {pakaiSubtitle && <Subtitle cues={cues} t={t} aturan={aturan} />}
    </AbsoluteFill>
  );
};

export type { Adegan, RentangAdegan, MetaPeta };
