# Sumber peta & data

## Yang dipakai mesin (otomatis, sudah berlisensi aman)

| Sumber | Untuk | Lisensi | Kredit |
|---|---|---|---|
| Natural Earth II (raster) | warna dasar darat/laut | domain publik | "Natural Earth" |
| AWS Terrain Tiles (terrarium) | relief, kedalaman laut | bebas dengan atribusi | "Terrain Tiles: Mapzen/Tilezen (SRTM, GMTED, ETOPO1)" |
| Natural Earth 10m vektor | sungai, batas & nama negara (sudut pandang Indonesia), kota modern | domain publik | "Natural Earth" |
| `data/wilayah/<tahun>.json` | wilayah kekuasaan, digambar dari atlas domain publik (Shepherd 1923) dengan pembanding OpenHistoricalMap (CC0) | — | tertulis di berkasnya |

Kredit ringkas tampil di pojok layar; kredit lengkap ditulis ke `out/kredit.txt`.

## Dilarang

Google Maps/Earth, Bing, Esri, Mapbox, Maxar, Planet, tangkapan layar peta mana pun, foto berita,
citra buatan AI. Jangan menambahkan gambar peta dari luar ke proyek.
*historical-basemaps* tidak dipakai (GPL-3.0).

## Mencari koordinat tempat baru

1. Cek dulu `data/tempat.json` (juga `alias`).
2. **Wikidata** (CC0): cari entitasnya, ambil "coordinate location" (P625). Catat `"sumber": ["wikidata:Q…"]`.
3. **Pleiades** (CC BY, khusus situs kuno): `pleiades.stoa.org/places/<id>`. Catat `"sumber": ["pleiades:<id>"]`.
4. Lokasi yang diperdebatkan atau hanya diperkirakan (medan perang kuno, perkemahan, sumur):
   `"ketelitian": "perkiraan"` + jelaskan di `catatan`. Titik kecil tanpa nama (posisi pasukan) boleh
   langsung koordinat `[lintang, bujur]` di adegan.
5. Lintang/bujur dalam derajat desimal, urutan **[lintang, bujur]** (lintang dulu). Periksa tandanya:
   barat dan selatan negatif.
6. Bila tempat ini kemungkinan dipakai lagi di video lain, sarankan kepada pengguna untuk menambahkannya
   ke `data/tempat.json` (dengan `sumber`) — jangan mengubah gazetteer tanpa persetujuan.

## Wilayah kekuasaan

Tahun tersedia = nama berkas di `data/wilayah/` (saat ini: 636). Tahun lain belum tersedia;
membuatnya perlu riset & persetujuan pengguna (gambar dari atlas domain publik, setiap wilayah wajib
mencatat `sumber`, label "batas perkiraan" tetap tampil).
