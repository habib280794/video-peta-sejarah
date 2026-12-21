# Rancangan video-peta-sejarah

Dokumen ini mencatat keputusan yang sudah disetujui. Kode mengikuti dokumen ini; kalau ada perubahan, dokumen ini diperbarui dulu.

## Tujuan

Input: audio narasi (mp3/wav) + subtitle `.srt` bertimestamp.
Output: video MP4 jadi (1920×1080, 30 fps), tanpa edit manual.

Mesin: **Remotion** (React). Semua alat bantu ditulis dengan **Node/TypeScript** (tanpa Python). Olah gambar peta: `sharp`.

Font (OFL, ada di `engine/src/font/` beserta lisensinya): Gochi Hand (nama tempat gaya kapur), Noto Sans (subtitle, kredit), Amiri (Arab, ﷺ, kaligrafi).

## Perintah

```
npm install                              sekali saja
npm run buat  -- <folder-proyek>         SEMUA tahap: periksa -> peta -> render -> audio -> MP4 + kredit.txt
npm run validasi -- <folder> [--akhir]   periksa storyboard (pesan galat beralamat)
npm run peta  -- <folder-proyek>         buat gambar peta dari storyboard.json
npm run props -- <folder-proyek>         gabungkan storyboard + SRT + peta -> props.json
npm run cek   -- <folder-proyek> [detik] gambar uji + lembar kontak di out/cek/
npm run studio                           buka Remotion Studio (pratinjau)
```

## Keputusan visual (disetujui)

- **Laut biru redup** (bukan sepia), makin dalam makin gelap; darat sepia dengan relief.
- **Subtitle nyala** sebagai bawaan (`"subtitle": false` untuk mematikan per video): satu baris di pita bawah, tidak dibungkus; kalimat terlalu panjang dipecah jadi dua cue. Kamera memusatkan subjek di area **di atas** pita; label peta memudar sebelum masuk pita.
- **Papan tokoh di atas tiang** tipis yang menunjuk titik lokasi.
- **Label jarak** pada rute (dihitung dari koordinat, lingkaran besar).
- **Efek per adegan** (`efek`): malam (lingkaran terang di subjek), hujan + kilat (acak ber-seed), pilar cahaya (momen pertolongan), gelembung bicara (ekor ke papan tokoh hasil penata letak), panel kertas (ayat + terjemah, peta meredup). Malam/hujan menyambung antaradegan tanpa kedip.
- **Kredit peta** kecil di kanan atas selama peta tampil.
- **Sudut kamera**: kunci kamera boleh `miring` (0–40°, perspektif CSS 3D pada lapisan peta, rumus sama dengan `keLayar`) dan `putar` (derajat); nilainya berlaku sampai diubah, lintas adegan. Benda di ruang layar tetap tegak. Jepit tepi peta memakai proyeksi balik keempat sudut layar. Efek `guncang` (+ guncang ringan otomatis saat kilat) menggeser seluruh lapisan dunia.
- **Kamera `bingkai`**: kunci kamera boleh berisi daftar tempat yang harus terlihat; pusat & zoom dihitung otomatis. Disarankan untuk storyboard yang disusun Claude (tidak perlu menebak angka zoom).
- Peta regional sebaiknya melebar (rasio ≥ 1.5); alat peta memberi peringatan kalau tidak.

## Struktur repo

Satu `package.json` di akar repo (cukup sekali `npm install` untuk engine dan alat).

```
SKILL.md      petunjuk sutradara untuk Claude (folder repo = folder skill)
referensi/    storyboard.md (skema), gaya.md (visual & adab), sumber.md (lisensi & koordinat)
engine/       template proyek Remotion
  src/komponen/  Panggung, Pasukan, PapanTokoh, PitaTanggal, Efek (malam, hujan+kilat,
                 cahaya, gelembung, panel), LabelTempat, Rute, Subtitle, Logo, KreditPeta
  src/simbol/    perisai, bendera, tombak, orang, unta, tenda, titik
  src/kamera.ts  log-zoom + drift
  src/proyeksi.ts lintang-bujur → piksel
  src/tema.ts    warna & font
alat/         buat.ts, validasi.ts, peta.ts, props.ts, cek.ts, audio.ts, media.ts, vektor.ts, tempat.ts
              (pembaca SRT ada di engine/src/srt.ts karena dipakai bersama)
contoh/badar/ storyboard + SRT pendek untuk uji
proyek/       (tidak di-commit) satu folder per video
```

## Alur

1. Baca SRT → JSON.
2. Claude menyusun `storyboard.json` dari isi narasi (koordinat tempat dicari dan dicatat sumbernya).
3. (Opsional) **berhenti untuk review storyboard** oleh pengguna.
4. Siapkan peta **otomatis** (`npm run peta`): wilayah dihitung dari tempat di storyboard → unduh → potong → grading sepia → cache. Lihat "Mesin peta" di bawah.
5. Render Remotion (gambar saja).
6. Audio: narasi loudnorm, musik + ducking, SFX, jeda kilat → mix.
7. Gabung video + audio, loudnorm akhir.
8. Cek: beberapa frame, durasi, loudness, frame hitam.
9. Serahkan MP4 + `kredit.txt`.

## Skema storyboard.json (disetujui)

Contoh lengkap ada di `contoh/badar/storyboard.json` (dibuat di langkah berikutnya). Inti aturannya:

- **Waktu mengacu ke SRT**: `"srt:3"` = awal subtitle ke-3; `"srt:4+1.0"` = 1 detik sesudahnya; `"awal"` / `"akhir"` = batas adegan.
- `adegan[].srt: [dari, sampai]` menentukan rentang adegan.
- `pasukan[].jumlah` = angka sejarah; jumlah simbol di layar dibatasi (±40–80) dan angka asli tampil sebagai label.
- `efek[].jedaNarasi` menyisipkan hening ke narasi; semua waktu sesudahnya bergeser otomatis.
- Warna kubu ditetapkan sekali di `kubu` dan dipakai konsisten sepanjang video.
- **Kamera mendahului narasi**: kunci `"t": "srt:N"` mulai bergerak `kameraMendahului` detik (bawaan 1) sebelum subtitle N dan tiba setelah `lama` detik (bawaan 2). Pergantian adegan juga maju 1 detik.

Bagian per adegan (langkah 3):

| Isian | Contoh | Keterangan |
|---|---|---|
| `pitaTanggal` | `"17 Ramadhan 2 H\n13 Maret 624 M"` | pita kiri atas; tidak dianimasikan ulang kalau sama dengan adegan sebelumnya |
| `tokoh[]` | `{ "id": "nabi", "di": "badar", "gerak": [...], "geser": [190, 40] }` | papan di atas tiang; beberapa tokoh di tempat yang sama otomatis berjajar |
| `pasukan[]` | `{ "kubu": "quraisy", "jumlah": 1000, "simbol": "tombak", "di": ..., "gerak": [...], "buyar": "srt:5+2.6" }` | simbol: perisai, bendera, tombak, orang, unta, tenda, titik |
| `rute[]` | `{ "dari": "madinah", "ke": "badar", "via": [...], "kubu": "quraisy", "lengkung": -0.12 }` | panah tergambar perlahan + label jarak (km) |
| `gerak[]` | `{ "ke": "badar", "mulai": "srt:3", "lama": 4 }` | dipakai tokoh & pasukan |

Tingkat atas: `tokoh` (nama, `jenis: "nabi"`, kubu, keterangan, gambar), `logo`.
Benda yang sudah tampil di adegan sebelumnya (peta sama) tidak dianimasikan muncul ulang.
Urutan lapisan di peta: rute → simbol pasukan → nama tempat → label pasukan → papan tokoh.

**Penata letak otomatis** (`engine/src/tataLetak.ts`, `keadaan.ts`):
- Papan tokoh, formasi pasukan (+ labelnya) dan label jarak rute saling mendorong sampai tidak bertumpuk. Nama tempat dan pita tanggal menjadi penghalang tetap.
- Papan tokoh yang berada di pasukan sekubunya **menempel di atas formasi itu**, sehingga keduanya ditata sebagai satu kelompok.
- Pasukan boleh menimpa nama tempat, karena nama tempat digambar di atasnya. Papan tidak boleh.
- Pasukan bergeser paling jauh 150 px dari lokasinya. Papan, pasukan dan label jarak dijaga tetap di dalam layar.
- **Ukuran mengikuti skala peta**: saat kamera jauh (< ±2 px/km), formasi mengecil sampai 55% dan papan sampai 75%. Saat kamera dekat (> ±9 px/km), ukurannya penuh. Label teks selalu ukuran penuh.
- Dihitung sebagai simulasi berurutan, 10 langkah per detik, sepanjang rangkaian adegan yang berbagi peta dasar. Setiap langkah mulai dari hasil sebelumnya, dengan pegas balik ke posisi asli, jadi susunan tidak meloncat. Frame di antaranya diinterpolasi.
- `geser` di storyboard tetap bisa dipakai sebagai posisi awal papan.

Bagian per adegan (mesin peta):

| Isian | Contoh | Keterangan |
|---|---|---|
| `peta` | `"kuno"` (bawaan) / `"modern"` | kuno: tanpa batas negara, nama kuno gaya kapur. modern: batas + nama negara + kota modern (Natural Earth, sudut pandang Indonesia) |
| `transisiPeta` | `4` | dulu-sekarang: lapisan peta berganti dari mode adegan sebelumnya selama 4 detik; kamera tetap berjalan |
| `wilayah` | `636` | lapisan wilayah kekuasaan dari `data/wilayah/636.json` (hanya mode kuno), selalu berlabel "batas perkiraan" |
| `sungai` | `false` | matikan sungai (bawaan: tampil) |

Tingkat atas: daftar `peta` (bbox manual) **dihapus**. `tempat` sekarang hanya untuk tempat tambahan/penimpa; tempat umum diambil dari gazetteer `data/tempat.json`.
Label: `sisi` otomatis (kanan, atau kiri bila akan keluar tepi kanan di posisi akhir kamera adegan). Label yang menimpa label lain memudar; **prioritas = urutan di daftar `label`**.

## Mesin peta (otomatis, semua wilayah)

1. Semua lokasi yang disebut adegan (kamera, label, tokoh, pasukan, rute) dikumpulkan.
2. Adegan berurutan berbagi satu **peta dasar** selama rentangnya ≤ 50° bujur × 35° lintang; lebih dari itu → peta dasar baru. Peta dasar diberi margin 35 %, rasionya disamakan dengan layar, lebar ≥ 2600 px.
3. Kamera tiap adegan **dijalankan lebih dulu** oleh alat peta (kode kamera yang sama dengan video). Bagian yang didekati kamera mendapat **peta detail** (zoom ubin +2, +4, …), yang muncul halus saat kamera mendekat. Peta detail transparan di laut lepas (laut dari peta dasar).
4. Hasil gambar disimpan di `.cache/peta/` dengan kunci (wilayah, zoom, versi rumus); proyek lain di wilayah yang sama memakai ulang.
5. Vektor (sungai, batas negara, nama negara, kota modern, wilayah kekuasaan) dipotong per peta dasar ke `peta/<id>.vektor.json`.
6. Laut = elevasi < 0 **dan** air menurut Natural Earth II — supaya cekungan darat (Qattara, tepi Kaspia) tidak dicat laut, dan laut dekat pantai yang di ubin zoom tinggi bernilai 0 m tetap laut.

Data di repo:
- `data/tempat.json` — gazetteer: nama kuno, nama modern (`null` = tidak ada padanan), alias, lintang-bujur, ketelitian (`tepat`/`perkiraan`), tahun berdiri (peringatan anakronisme), sumber (Wikidata CC0 + Pleiades CC BY).
- `data/sungai.json` — nama sungai per mode (kuno: Dijlah, Furat, Nil; modern: Tigris, Efrat, Nil).
- `data/wilayah/<tahun>.json` — wilayah kekuasaan, digambar sendiri dari atlas domain publik; **setiap wilayah wajib punya `sumber`**, berkas punya `catatan` penyederhanaan dan pembanding. Baru tersedia: 636.

## Kredit peta

- Kredit kecil **tampil di pojok layar selama peta tampil**, sesuai sumber peta adegan itu (komponen `KreditPeta`).
- Kredit lengkap juga di akhir video dan di `kredit.txt`.

## Sumber peta & lisensi

| Sumber | Dipakai untuk | Lisensi | Kredit |
|---|---|---|---|
| Natural Earth II | peta regional | domain publik | "Natural Earth" (sukarela, tetap dicantumkan) |
| AWS Terrain Tiles (terrarium) | relief / bayangan bukit, zoom dekat | bebas dengan atribusi | "Terrain Tiles: Mapzen/Tilezen, SRTM, GMTED, ETOPO1" |
| EOX Sentinel-2 cloudless **2016** | citra zoom dekat | CC BY 4.0 (hanya edisi 2016; 2018+ NC) | "Sentinel-2 cloudless 2016 by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)" |
| OpenStreetMap | nama/koordinat tempat | ODbL | "© OpenStreetMap contributors" |
| Natural Earth 10m vektor (sungai, `admin_0_countries_idn`, populated places) | sungai, batas & nama negara, kota modern | domain publik | "Natural Earth"; batas: "(sudut pandang Indonesia)" |
| Wikidata | koordinat gazetteer | CC0 | dicatat per tempat (Q-id) |
| Pleiades | pembanding situs kuno | CC BY | dicatat per tempat |
| Shepherd, *Historical Atlas* (1923) | acuan menggambar wilayah kekuasaan | domain publik | dicatat per wilayah |
| OpenHistoricalMap | pembanding wilayah kekuasaan | CC0 (bawaan; cek tag per objek) | dicatat di `catatan` |

Ditolak untuk wilayah kekuasaan: *historical-basemaps* (GPL-3.0, hanya potongan tahun 600/700).
Dilarang: Google Maps/Earth, Bing, Esri, Mapbox, Maxar, Planet, foto berita, citra buatan AI.
Setiap unduhan dicatat (URL, tanggal) di `proyek/<nama>/peta/manifest.jsonl`.
Batas negara modern hanya di mode `"modern"`.

## Pengamatan video referensi ("13 Maret 624", Celoteh Sejarah, 28 menit)

Dipakai sebagai acuan tata bahasa visual, bukan untuk disalin.

- **Peta**: dua lapis. Peta relief regional (darat cokelat-oranye, laut biru dengan nama laut besar gaya kapur), dan citra dekat lembah Badar (abu-abu kecokelatan, lereng berbayang). Kota = titik hitam + nama putih gaya kapur dengan bayangan lembut.
- **Kamera**: hampir selalu bergerak; zoom besar dari regional ke lembah; potongan antar-lokasi pendek.
- **Papan tokoh**: bendera kecil di atas (hijau untuk kaum Muslimin), papan krem berbingkai emas, siluet tanpa wajah (sahabat & lawan) atau kaligrafi dalam lingkaran (Nabi ﷺ), nama dua baris huruf kapital serif. Papan berdiri di atas **tiang tipis yang menunjuk titik lokasi** di peta. Label kecil abu-abu di atas papan (kabilah/peran).
- **Pasukan**: grid lingkaran padat hijau vs merah; saat bentrok kedua formasi bertemu di satu garis; kalah = berkurang/buyar.
- **Gelembung dialog**: oval abu-abu muda, garis tepi gelap, ekor ke tokoh, huruf tangan.
- **Panel kertas**: kertas sobek/perkamen (ayat Arab + terjemah), gulungan untuk daftar, bagan silsilah dengan sorotan.
- **Pita tanggal**: pita krem kiri atas, dua baris ("MARCH 13, 624 / 17 RAMADAN 2H").
- **Logo**: lingkaran semi-transparan kanan bawah.
- **Rute**: panah lengkung putih + label jarak ("15 km").
- **Malam**: layar gelap, lingkaran terang lembut di sekitar subjek.
- **Cahaya**: pilar cahaya putih dari atas (momen pertolongan), glow putih di kaligrafi Nabi ﷺ.
- **Ikon tempat**: tenda (Arisy) dengan bendera, Ka'bah, sumur.
- **Subtitle**: tidak ada yang tertanam di video.
- **Audio**: −13.5 LUFS terintegrasi, LRA 4.4 LU (rata). Target kita: −16 LUFS.

## Teknik yang dipinjam dari lemo-opuscar

Kode lemo-opuscar berlisensi MIT (boleh dipakai dengan atribusi); dokumen `.md`-nya CC BY-NC (tidak disalin, hanya idenya).

- Gambar adalah fungsi waktu: deterministik, tanpa `Math.random()` tanpa seed.
- Satu fungsi dunia → layar; semua efek yang mengikuti subjek lewat fungsi itu.
- Kamera: jarak/zoom diinterpolasi di ruang log, kunci monoton-kubik, saat diam tetap drift 2–5 %.
- Ubin peta: rumus tile XY Web Mercator, mosaik per bbox, unduhan dicatat.
- Subtitle: tahan ≥ maks(1,8 s, durasi ucapan + 0,6 s); satu baris, tidak dibungkus.
- Mix: narasi dikompres; musik turun saat narasi bicara; loudnorm dua lintasan + limiter true-peak ≤ −1 dBTP.
- Review: lembar kontak tiap 1–2 s, cek loudness (`ebur128`), cek frame hitam (`blackdetect`).
