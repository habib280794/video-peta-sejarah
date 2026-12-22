// Keadaan video pada waktu t: adegan aktif, kamera, mode peta, label, rute, pasukan, tokoh,
// dan daftar benda untuk penata letak. Fungsi murni (tanpa React), supaya bisa dihitung
// untuk waktu mana pun: dipakai Video.tsx untuk frame ini, dan oleh penata letak berkelanjutan
// untuk mensimulasikan waktu-waktu sebelumnya.
import type { AcuanWaktu, Efek, Gerak, PropsVideo } from './tipe';
import { acak } from './gerak';
import type { EfekSiap } from './komponen/Efek';
import { guncangan, hitungKamera, keLayar, type Layar } from './kamera';
import { buatKeLatlon, kunciAdegan } from './kameraAdegan';
import { latlonKePiksel, meterPerPiksel, yKeLintang } from './proyeksi';
import { keDetik, type RentangAdegan } from './waktu';
import { posisiPada, type Segmen } from './gerak';
import { lamaPembuka, PUDAR_GLOBE } from './pembuka';
import { WARNA_KUBU_BAWAAN } from './tema';
import { kotakLabel } from './komponen/LabelTempat';
import { labelJarak, type RuteSiap } from './komponen/Rute';
import { kotakPasukan, type PasukanSiap } from './komponen/Pasukan';
import { kotakPapan, type TokohSiap } from './komponen/PapanTokoh';
import { GERAK, geserKotak, tataLetak, type Benda } from './tataLetak';

export const halus = (a: number, b: number, x: number) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export type Masukan = Pick<PropsVideo, 'storyboard' | 'subtitle' | 'peta' | 'durasi'> & {
  rentang: RentangAdegan[];
  layar: Layar;
};

export function hitungKeadaan(masukan: Masukan, t: number) {
  const { storyboard: sb, subtitle, peta, rentang, layar } = masukan;
  const i = rentang.findIndex((r) => t >= r.mulai && t < r.selesai);
  const iAktif = i >= 0 ? i : rentang.length - 1;
  if (iAktif < 0) return null;

  const adegan = sb.adegan[iAktif];
  const r = rentang[iAktif];
  const wilayah = peta.find((w) => w.adegan.includes(adegan.id));
  if (!wilayah) throw new Error(`Adegan "${adegan.id}" belum punya peta. Jalankan: npm run peta -- <folder-proyek>`);
  const meta = wilayah.dasar;
  // Selama pembuka globe, benda di adegan pertama yang waktunya tidak ditentukan menunggu petanya terlihat.
  const tunda = iAktif === 0 ? Math.max(0, lamaPembuka(sb) - PUDAR_GLOBE) : 0;
  const rAwal = r.mulai + tunda;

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
  const opWilayah = tahunWilayah === null ? 0 : (1 - halus(0, 0.4, m)) * (wilayahBaru ? halus(rAwal, rAwal + 1.2, t) : 1);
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
    const mulai = l.mulai !== undefined ? keDetik(l.mulai, subtitle, r) : rAwal + 0.3 + j * 0.25;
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
  const pitaSejak = pita ? (pita === pitaSebelum ? null : t - (rAwal + 0.2)) : null;

  // ---------- rute, pasukan, tokoh ----------
  const ruteSiap: RuteSiap[] = (adegan.rute ?? []).map((x) => {
    const kunciRute = JSON.stringify([x.dari, x.ke]);
    return {
      kunci: kunciRute,
      titik: [keLatlon(x.dari), ...(x.via ?? []).map(keLatlon), keLatlon(x.ke)],
      warna: warnaKubu(x.kubu),
      tMulai: waktuMuncul(x.mulai, ada.rute.has(kunciRute), rAwal + 0.5),
      lama: x.lama ?? 2.5,
      lengkung: x.lengkung ?? 0.18,
      jarak: x.jarak !== false,
    };
  });
  const pasukanSiap: (PasukanSiap & { kubu: string })[] = (adegan.pasukan ?? []).map((x) => {
    const kunciP = x.id ?? x.kubu;
    const kubu = sb.kubu?.[x.kubu];
    const teksLabel =
      x.label === false ? null : typeof x.label === 'string' ? x.label : `${kubu?.label ?? x.kubu} · ${x.jumlah.toLocaleString('id-ID')}`;
    return {
      kunci: kunciP,
      kubu: x.kubu,
      awal: keLatlon(x.di),
      segmen: keSegmen(x.gerak),
      tMulai: waktuMuncul(x.mulai, ada.pasukan.has(kunciP), rAwal + 0.4),
      tBuyar: x.buyar !== undefined ? keDetik(x.buyar, subtitle, r) : null,
      warna: warnaKubu(x.kubu)!,
      simbol: x.simbol ?? 'perisai',
      jumlah: x.jumlah,
      label: teksLabel,
      arah: x.arah ?? 0,
    };
  });
  // papan di tempat yang sama: mulai berdampingan, penata letak merapikan sisanya
  const tokohAdegan = adegan.tokoh ?? [];
  const kelompokDi = new Map<string, string[]>();
  tokohAdegan.forEach((x) => {
    const k = JSON.stringify(x.di);
    kelompokDi.set(k, [...(kelompokDi.get(k) ?? []), x.id]);
  });
  const tokohSiap: TokohSiap[] = tokohAdegan.map((x) => {
    const tk = sb.tokoh?.[x.id];
    if (!tk) throw new Error(`Tokoh "${x.id}" tidak ada di daftar "tokoh"`);
    const grup = kelompokDi.get(JSON.stringify(x.di))!;
    const idx = grup.indexOf(x.id);
    return {
      kunci: x.id,
      tokoh: tk,
      awal: keLatlon(x.di),
      segmen: keSegmen(x.gerak),
      tMulai: waktuMuncul(x.mulai, ada.tokoh.has(x.id), rAwal + 0.3),
      glow: !!x.glow,
      warnaKubu: warnaKubu(tk.kubu),
      geser: x.geser ?? [(idx - (grup.length - 1) / 2) * 170, 0],
    };
  });

  const llKeLayar = (ll: [number, number]) => {
    const [px, py] = latlonKePiksel(ll, meta);
    return keLayar(kam, layar, px, py);
  };

  // ---------- efek ----------
  // Malam/hujan menyambung tanpa kedip bila adegan sebelum/sesudahnya punya efek sejenis
  // yang berlangsung sampai batas adegan.
  const lanjutDari = (a: (typeof sb.adegan)[number] | undefined, jenis: Efek['jenis'], sisi: 'mulai' | 'selesai') =>
    !!a?.efek?.some((e) => e.jenis === jenis && e[sisi] === undefined);
  const benih = [...adegan.id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const efekSiap: EfekSiap[] = (adegan.efek ?? []).map((e, j) => {
    const t0 = e.mulai !== undefined ? keDetik(e.mulai, subtitle, r) : rAwal;
    const bacaan = e.jenis === 'gelembung' ? Math.max(2.5, 1 + e.teks.length * 0.06) : 0;
    const t1 = e.selesai !== undefined ? keDetik(e.selesai, subtitle, r) : bacaan ? t0 + bacaan : r.selesai;
    const dasar = {
      t0,
      t1,
      masukLanjut: e.mulai === undefined && lanjutDari(sb.adegan[iAktif - 1], e.jenis, 'selesai'),
      keluarLanjut: e.selesai === undefined && lanjutDari(sb.adegan[iAktif + 1], e.jenis, 'mulai'),
      benih: benih + j * 7919,
    };
    switch (e.jenis) {
      case 'malam':
        return { ...dasar, jenis: 'malam', xy: e.di ? llKeLayar(keLatlon(e.di)) : null, kekuatan: e.kekuatan ?? 1 };
      case 'hujan': {
        let kilat: number[] = [];
        if (Array.isArray(e.kilat)) kilat = e.kilat.map((w) => keDetik(w, subtitle, r));
        else if (e.kilat) {
          // sambaran ber-seed: pertama ±1,2 s setelah mulai, lalu tiap 3,5–7 s
          for (let w = t0 + 1.2 + acak(dasar.benih, 1) * 1.5, n = 2; w < t1 - 0.5; w += 3.5 + acak(dasar.benih, n++) * 3.5)
            kilat.push(w);
        }
        return { ...dasar, jenis: 'hujan', kilat, deras: e.deras ?? 0.6 };
      }
      case 'guncang':
        return { ...dasar, jenis: 'guncang', lama: e.lama ?? 0.6, kekuatan: e.kekuatan ?? 0.6 };
      case 'cahaya':
        return { ...dasar, jenis: 'cahaya', xy: llKeLayar(keLatlon(e.di)) };
      case 'gelembung':
        return { ...dasar, jenis: 'gelembung', tokoh: e.tokoh, teks: e.teks };
      case 'panel':
        return { ...dasar, jenis: 'panel', judul: e.judul, arab: e.arab, teks: e.teks, posisi: e.posisi ?? 'tengah' };
    }
  });

  // guncangan seluruh lapisan peta: efek guncang + sambaran kilat (ringan)
  const guncang = guncangan(
    efekSiap.flatMap((e) =>
      e.jenis === 'guncang'
        ? [{ t0: e.t0, lama: e.lama, kuat: e.kekuatan }]
        : e.jenis === 'hujan'
          ? e.kilat.map((w) => ({ t0: w, lama: 0.5, kuat: 0.25 }))
          : [],
    ),
    t,
  );

  // ---------- benda untuk penata letak ----------
  // Papan, pasukan & label jarak dijaga tetap di dalam layar selama titiknya terlihat; bobotnya turun
  // mulus saat titik mendekati/keluar tepi layar (supaya tidak menempel di tepi lalu melompat).
  const tinggiTerlihat = layar.tinggi - layar.pita;
  const dalamLayar = (x: number, y: number) => ({
    kotak: [12, layar.lebar - 12, 12, tinggiTerlihat - 8] as [number, number, number, number],
    w: halus(0, 120, Math.min(x, layar.lebar - x, y, tinggiTerlihat - y)),
  });
  // Ukuran benda mengikuti skala peta: kamera jauh (sedikit piksel per km) -> formasi & papan mengecil,
  // supaya benda yang berjarak puluhan km tidak saling menimpa. Label teks tetap ukuran penuh.
  const pxPerKm = (kam.skala * 1000) / meterPerPiksel(yKeLintang(kam.y + meta.asalY, meta.zoom), meta.zoom);
  const dekat = halus(2, 9, pxPerKm);
  const skalaPasukan = 0.55 + 0.45 * dekat;
  const skalaPapan = 0.75 + 0.25 * dekat;

  const benda: Benda[] = [];
  for (const info of infoLabel) {
    if (info.sejak !== null && info.sejak < 0) continue;
    const masuk = info.sejak === null ? 1 : Math.min(1, info.sejak / 0.4);
    const [x, y] = llKeLayar(info.tp.latlon);
    const varian = [
      [info.tp.nama, 'kapur', opKuno * info.fKuno],
      [info.namaModern, 'modern', opModern * info.fModern],
    ] as const;
    for (const [nama, gaya, op] of varian) {
      if (nama === null || op * masuk < 0.02) continue;
      const [x0, x1, y0, y1] = kotakLabel(x, y, nama, info.l.ukuran, info.l.sisi, gaya);
      benda.push({ id: `label-${gaya}-${info.l.tempat}`, jenis: 'label', kotak: [x0, x1, y0, y1], gerak: 0, kuat: op * masuk });
    }
  }
  if (pita) {
    const panjang = Math.max(...pita.split('\n').map((b) => b.length));
    benda.push({
      id: 'pita',
      jenis: 'pita',
      kotak: [20, 26 + Math.max(220, panjang * 17 + 70) + 58, 16, 22 + (pita.includes('\n') ? 88 : 64)],
      gerak: 0,
      kuat: 1,
    });
  }
  // kredit peta (kanan atas) juga penghalang tetap: perkiraan lebar Noto Sans 20 px ±10,2 px/huruf, maks 900 px
  {
    const huruf = 6 + kredit.reduce((n, s) => n + s.length + 3, 0);
    const maks = Math.min(900, layar.lebar - 420); // sama dengan KreditPeta
    const lebar = Math.min(maks, huruf * 10.2);
    const baris = Math.ceil((huruf * 10.2) / maks);
    benda.push({ id: 'kredit', jenis: 'pita', kotak: [layar.lebar - 22 - lebar, layar.lebar - 22, 18, 18 + baris * 25], gerak: 0, kuat: 1 });
  }
  const posisiPasukan: { id: string; kubu: string; tampil: boolean; xy: [number, number] }[] = [];
  pasukanSiap.forEach((p) => {
    const xy = llKeLayar(posisiPada(p.awal, p.segmen, t));
    posisiPasukan.push({ id: `pasukan-${p.kunci}`, kubu: p.kubu, tampil: t >= p.tMulai && (p.tBuyar === null || t < p.tBuyar), xy });
    if (t < p.tMulai) return;
    const k = kotakPasukan(p.jumlah, p.arah, p.label, skalaPasukan);
    const buyar = p.tBuyar === null ? 1 : 1 - Math.min(1, Math.max(0, (t - p.tBuyar) / 0.8));
    benda.push({
      id: `pasukan-${p.kunci}`,
      jenis: 'pasukan',
      kotak: geserKotak(k, xy[0], xy[1]),
      gerak: GERAK.pasukan,
      kuat: Math.min(1, (t - p.tMulai) / 0.7) * buyar,
      maks: 190,
      dalam: dalamLayar(xy[0], xy[1]),
    });
  });
  tokohSiap.forEach((p) => {
    if (t < p.tMulai) return;
    const [x, y] = llKeLayar(posisiPada(p.awal, p.segmen, t));
    const k = kotakPapan(p.tokoh, !!p.warnaKubu, skalaPapan);
    // papan menempel di atas pasukan sekubu: penuh bila tepat di sana, turun mulus sampai 0 pada ±90 px
    let ikut: { id: string; w: number } | undefined;
    for (const ps of posisiPasukan) {
      if (!ps.tampil || ps.kubu !== p.tokoh.kubu) continue;
      const w = 1 - halus(25, 90, Math.hypot(ps.xy[0] - x, ps.xy[1] - y));
      if (w > (ikut?.w ?? 0)) ikut = { id: ps.id, w };
    }
    benda.push({
      id: `tokoh-${p.kunci}`,
      jenis: 'papan',
      kotak: geserKotak(k, x + p.geser[0], y + p.geser[1]),
      gerak: GERAK.papan,
      kuat: Math.min(1, (t - p.tMulai) / 0.4),
      bawahMaks: y - 28,
      dalam: dalamLayar(x, y),
      ikut,
    });
  });
  ruteSiap.forEach((p, j) => {
    const masuk = (t - p.tMulai - p.lama) / 0.4;
    if (!p.jarak || masuk <= 0) return;
    const lj = labelJarak(p, meta, kam, layar);
    benda.push({
      id: `rute-${j}`,
      jenis: 'jarak',
      kotak: [lj.x - lj.lebar / 2, lj.x + lj.lebar / 2, lj.y - lj.tinggi / 2, lj.y + lj.tinggi / 2],
      gerak: GERAK.labelJarak,
      kuat: Math.min(1, masuk),
      dalam: dalamLayar(lj.x, lj.y),
    });
  });

  return {
    iAktif, adegan, r, wilayah, meta, kam, sebelum,
    opKuno, opModern, tarikanBatas, tahunWilayah, opWilayah, kredit,
    infoLabel, kotakTerpakai, kotaModern, pita, pitaSejak,
    ruteSiap, pasukanSiap, tokohSiap, skalaPasukan, skalaPapan, benda, efekSiap, llKeLayar, guncang,
  };
}

// ---------- penata letak berkelanjutan ----------
// Penata letak dijalankan sebagai simulasi berurutan (10 langkah/detik) sejak awal rangkaian adegan
// yang berbagi peta dasar: tiap langkah mulai dari hasil langkah sebelumnya, sehingga susunan yang
// sudah terbentuk dipertahankan (tidak meloncat ke susunan lain). Frame di antara langkah diinterpolasi.
// Hasil disimpan per proses render, jadi tiap langkah hanya dihitung sekali.

const LANGKAH = 0.1;
type Hasil = { mentah: Map<string, [number, number]>; akhir: Map<string, [number, number]> };
const simpanan = new Map<string, Hasil[]>();
const sidikCache = new WeakMap<object, string>();

function sidik(masukan: Masukan): string {
  let s = sidikCache.get(masukan.storyboard);
  if (!s) {
    const teks = JSON.stringify([masukan.storyboard, masukan.subtitle, masukan.durasi]);
    let h = 2166136261;
    for (let i = 0; i < teks.length; i++) h = Math.imul(h ^ teks.charCodeAt(i), 16777619);
    s = (h >>> 0).toString(36);
    sidikCache.set(masukan.storyboard, s);
  }
  return `${s}|${masukan.layar.lebar}x${masukan.layar.tinggi}x${masukan.layar.pita}`;
}

export function geseranPada(masukan: Masukan, t: number, iAktif: number): Map<string, [number, number]> {
  const { storyboard: sb, peta, rentang } = masukan;
  // awal rangkaian: mundur selama adegan sebelumnya memakai peta dasar yang sama
  const wil = peta.find((w) => w.adegan.includes(sb.adegan[iAktif].id))!;
  let awal = iAktif;
  while (awal > 0 && wil.adegan.includes(sb.adegan[awal - 1].id)) awal--;
  const T0 = rentang[awal].mulai;
  const kunci = `${sidik(masukan)}|${wil.id}|${awal}`;
  let deret = simpanan.get(kunci);
  if (!deret) simpanan.set(kunci, (deret = []));

  const u = Math.max(0, (t - T0) / LANGKAH);
  const k0 = Math.floor(u);
  while (deret.length <= k0 + 1) {
    const k = deret.length;
    const tk = T0 + k * LANGKAH;
    const keadaan = hitungKeadaan(masukan, tk);
    const hasil = keadaan ? tataLetak(keadaan.benda, deret[k - 1]?.mentah) : { mentah: new Map(), akhir: new Map() };
    deret.push(hasil);
  }
  const a = deret[k0].akhir, b = deret[k0 + 1].akhir, f = u - k0;
  const keluar = new Map<string, [number, number]>();
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const pa = a.get(id) ?? [0, 0], pb = b.get(id) ?? [0, 0];
    keluar.set(id, [pa[0] + (pb[0] - pa[0]) * f, pa[1] + (pb[1] - pa[1]) * f]);
  }
  return keluar;
}
