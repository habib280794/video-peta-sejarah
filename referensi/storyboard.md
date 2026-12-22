# Skema storyboard.json

Contoh lengkap yang benar: `contoh/badar/storyboard.json` (tokoh, pasukan, rute, buyar) dan
`contoh/irak/storyboard.json` (wilayah kekuasaan, zoom-out, transisi dulu-sekarang), `contoh/globe/storyboard.json` (pembuka globe).
Periksa selalu dengan `npm run validasi -- <folder> --akhir`.

## Tingkat atas

```json
{
  "versi": 1,
  "judul": "Perang Badar",
  "fps": 30,
  "ukuran": [1920, 1080],
  "subtitle": true,
  "srt": "input/subtitle.srt",
  "kameraMendahului": 1,
  "audio": { "narasi": "input/narasi.mp3", "musik": "input/musik.mp3", "musikDb": -18, "ducking": true },
  "logo": "input/logo.png",
  "kubu": {
    "muslim":  { "warna": "#3f7a3a", "label": "Kaum Muslimin" },
    "quraisy": { "warna": "#9b2d24", "label": "Quraisy" }
  },
  "tempat": {
    "kemah-quraisy": { "nama": "Perkemahan Quraisy", "latlon": [23.70, 38.80], "ketelitian": "perkiraan",
                       "sumber": ["perkiraan dari narasi: selatan sumur Badar"] }
  },
  "tokoh": {
    "nabi":     { "nama": "Muhammad ﷺ", "jenis": "nabi", "kubu": "muslim" },
    "abujahal": { "nama": "Abu Jahal", "kubu": "quraisy", "keterangan": "Bani Makhzum" }
  },
  "adegan": [ … ]
}
```

| Isian | Keterangan |
|---|---|
| `ukuran` | `[1920, 1080]` lebar (YouTube), `[1080, 1920]` vertikal (Shorts/Reels/TikTok), `[1080, 1080]` persegi. Mengganti ukuran → jalankan ulang `npm run peta`. |
| `subtitle` | subtitle tampil di bawah (bawaan `true`). Lebar: satu baris; vertikal/persegi: paling banyak dua baris, di vertikal dinaikkan agar tidak tertutup tombol aplikasi. Kalimat yang tidak muat dipecah otomatis menjadi beberapa tampilan berurutan. |
| `kameraMendahului` | detik gambar mendahului narasi (bawaan 1). Biarkan bawaan. |
| `audio.musikDb` | level musik saat ada narasi, relatif ke narasi; pedoman −15 s.d. −20 (bawaan −18). Di jeda narasi musik naik 6 dB bila `ducking` (bawaan ya). |
| `kubu` | pihak yang bertikai; warna dipakai konsisten (pasukan, bendera papan, rute). Pakai warna redup yang cocok dengan peta sepia: hijau `#3f7a3a`, merah bata `#9b2d24`, coklat `#a4522c`, ungu `#6b3d7a`, biru tua `#2f5d8a`. |
| `tempat` | **hanya** tempat yang belum ada di `data/tempat.json`, atau penimpa (mis. nama lain). Tempat baru wajib `nama` + `latlon` [lintang, bujur], sebaiknya `sumber` + `ketelitian`. Opsional: `namaModern` (null = tidak ada padanan modern; label hilang di peta modern), `berdiri` (tahun, untuk peringatan anakronisme). |
| `tokoh` | `jenis: "nabi"` hanya untuk Nabi Muhammad ﷺ (kaligrafi bercahaya). Tokoh lain: siluet tanpa wajah. `keterangan` = papan kecil di atas (kabilah/peran). |

### Pembuka globe (`pembukaGlobe`, opsional)

```json
"pembukaGlobe": { "lama": 5, "dari": [5, 118] }
```

Bola dunia berputar, lalu kamera menukik dan menyatu dengan peta adegan pertama. `{}` = pakai semua bawaan.
- `lama`: 3–12 detik (bawaan 5). `dari`: [lintang, bujur] yang terlihat lebih dulu (bawaan: 100° di timur
  tujuan). Untuk penonton Indonesia, `[5, 118]` memulai dari Nusantara.
- Globe tampil **di dalam** adegan pertama, bersamaan dengan narasi; durasi video tidak bertambah.
  Adegan pertama harus paling sedikit `lama` + 1 detik (validasi memeriksa).
- Tujuannya otomatis = kamera adegan pertama. Cukup satu kunci kamera `"awal"` di adegan itu.
- Label, tokoh, pasukan, rute, efek, dan pita tanggal adegan pertama yang tidak diberi `mulai` otomatis
  menunggu globe selesai. Yang diberi `mulai` sebelum itu akan tertutup (validasi memperingatkan).
- Setelah menambah `pembukaGlobe`, jalankan ulang `npm run peta`.

Wilayah peta (bagian bumi yang diunduh, zoom ubin) **dihitung otomatis** dari semua tempat yang dipakai.
Adegan berurutan yang cukup berdekatan berbagi satu peta dasar; kalau cerita melompat jauh
(mis. Hijaz → Andalusia) mesin otomatis membuat peta baru.

## Adegan

```json
{
  "id": "a03",
  "srt": [5, 6],
  "peta": "kuno",
  "wilayah": 636,
  "pitaTanggal": "17 Ramadhan 2 H\n13 Maret 624 M",
  "kamera": [
    { "t": "awal",  "bingkai": ["badar", "makkah"] },
    { "t": "srt:5", "bingkai": ["badar", "kemah-quraisy"], "lama": 2 }
  ],
  "label":   [{ "tempat": "badar", "ukuran": "besar" }],
  "tokoh":   [{ "id": "nabi", "di": "badar" }, { "id": "abujahal", "di": "kemah-quraisy" }],
  "pasukan": [
    { "kubu": "muslim", "jumlah": 313, "di": "badar" },
    { "kubu": "quraisy", "jumlah": 1000, "simbol": "tombak", "di": "kemah-quraisy",
      "gerak": [{ "ke": [23.74, 38.80], "mulai": "srt:5+0.8", "lama": 1.4 }], "buyar": "srt:6+1" }
  ],
  "rute": [{ "dari": "makkah", "ke": "badar", "kubu": "quraisy", "mulai": "srt:5", "lama": 3, "lengkung": -0.12 }]
}
```

### Waktu
Semua waktu mengacu ke SRT, jadi tetap sinkron dengan narasi:
`"awal"`, `"akhir"` (batas adegan) · `"srt:5"` (awal subtitle 5) · `"srt:5+1.5"` / `"srt:5-0.5"` ·
angka = detik sejak awal adegan.
- `srt: [dari, sampai]` — subtitle yang dicakup adegan. Adegan berurutan, tidak tumpang-tindih;
  sebaiknya semua subtitle tercakup. Adegan mulai otomatis 1 detik sebelum subtitle pertamanya.

### Kamera (`kamera`, wajib, minimal 1 kunci)
- **Utamakan `bingkai`**: daftar tempat/koordinat yang harus terlihat; pusat & zoom dihitung otomatis.
  `zoom` di samping `bingkai` = pengali (0.85 = sedikit lebih jauh, memberi ruang label; 1.3 = lebih dekat).
- `pusat` + `zoom`: zoom 1 = seluruh peta dasar mengisi layar. Karena ukuran peta dasar berbeda tiap
  proyek, angka zoom tidak bisa dipindah antarproyek — pakai `bingkai` bila ragu.
- `"t": "srt:N"` → kamera mulai bergerak sebelum subtitle N dan tiba setelah `lama` detik (bawaan 2).
  `"t": "awal"/"akhir"`/angka → kamera **tiba** tepat saat itu.
- **Kunci pertama (`"t": "awal"`) = bingkai akhir adegan sebelumnya**, supaya kamera bersambung mulus.
  Ubah langsung hanya kalau memang ingin potongan (mis. berpindah ke peta wilayah lain).
- Kamera selalu sedikit bergerak sendiri (drift); tidak perlu menambah kunci hanya agar "hidup".
- Jarak antarkunci ≥ 1,5 detik; satu gerak besar per adegan lebih enak daripada banyak gerak kecil.
- Kamera dekat (medan perang, < ±50 km) otomatis memakai peta detail yang lebih tajam.
- **Sudut kamera** (opsional, di kunci mana pun, dalam derajat):
  - `"miring": 25` — peta rebah ke belakang (perspektif, seperti dilihat dari pesawat). 0 = dari atas,
    maks 40; enak di 15–30.
  - `"putar": -20` — peta berputar (positif searah jarum jam). Berguna agar arah perjalanan menghadap
    ke atas layar. Enak di ±10–35.
  - Nilai **berlaku terus** (juga ke adegan berikutnya) sampai ditulis nilai baru; perubahan sudut
    dianimasikan mulus bersama gerak kunci. Kembalikan dengan `"miring": 0, "putar": 0`.
  - Label, papan tokoh, pasukan tetap tegak menghadap penonton; `bingkai` tetap menjamin semua tempat
    masuk layar.

```json
"kamera": [
  { "t": "awal", "bingkai": ["madinah", "badar"] },
  { "t": "srt:3", "bingkai": ["madinah", "badar"], "miring": 28, "putar": -15, "lama": 4 },
  { "t": "srt:5", "bingkai": ["badar"], "zoom": 1.2, "miring": 0, "putar": 0, "lama": 3 }
]
```

### Label tempat (`label`)
`{ "tempat": "<id>", "ukuran": "kecil"|"sedang"|"besar", "sisi": "kanan"|"kiri"|"atas"|"bawah", "mulai": … }`
- Muncul bergiliran di awal adegan (atau pada `mulai`); label yang sudah tampil di adegan sebelumnya tidak
  dianimasikan ulang.
- `sisi` otomatis (kanan, atau kiri bila akan keluar layar) — isi hanya bila perlu.
- **Prioritas = urutan**: bila dua label bertumpuk, yang ditulis lebih dulu tetap tampil, yang lain memudar.
  Tulis tempat terpenting lebih dulu.
- Hanya beri label tempat yang disebut narasi atau penting untuk orientasi (±2–6 per adegan).

### Mode peta
- `"peta": "kuno"` (bawaan): tanpa batas negara, nama kuno (Dijlah, Furat), gaya kapur.
- `"peta": "modern"`: batas & nama negara modern, kota besar modern, nama modern (Tigris, Efrat, Basra).
- `"transisiPeta": 4` di adegan yang modenya berbeda dari adegan sebelumnya → peralihan dulu-sekarang
  4 detik (batas tergambar, nama kuno memudar, nama modern muncul) sementara kamera tetap berjalan.
- `"sungai": false` mematikan sungai.
- `"wilayah": 636` — lapisan wilayah kekuasaan tahun itu (hanya di mode kuno), selalu berlabel
  "batas perkiraan". Tahun yang tersedia = nama berkas di `data/wilayah/`. Tulis di **setiap** adegan
  yang ingin menampilkannya.

### Pita tanggal (`pitaTanggal`)
Teks kiri atas, baris baru dengan `\n`. Tulis tanggal Hijriah dan Masehi bila diketahui
(`"Ramadhan 2 H\nMaret 624 M"`). Teks yang sama dengan adegan sebelumnya tidak dianimasikan ulang.

### Tokoh (`tokoh`)
`{ "id": "nabi", "di": "<lokasi>", "mulai": …, "gerak": [ … ], "glow": true, "geser": [x, y] }`
- Papan di atas tiang yang menunjuk lokasinya. Tokoh yang berada di pasukan sekubunya otomatis berdiri
  di atas formasi itu.
- Penata letak otomatis mencegah papan/pasukan/label jarak bertumpuk — `geser` (px) jarang diperlukan.
- `glow` = cahaya lembut untuk tokoh penting (Nabi ﷺ selalu bercahaya).

### Pasukan (`pasukan`)
`{ "kubu": "quraisy", "jumlah": 1000, "simbol": "tombak", "di": …, "mulai": …, "gerak": […], "buyar": …, "arah": 0, "label": true }`
- `jumlah` = angka sejarah; simbol di layar dibatasi 12–72, angka asli tampil di label
  ("Quraisy · 1.000"). `label: false` menyembunyikan, `label: "teks"` mengganti.
- `simbol`: `perisai` (bawaan), `tombak`, `bendera`, `orang`, `unta`, `tenda`, `titik`.
- `gerak`: `[{ "ke": <lokasi>, "mulai": …, "lama": 3 }]` — berurutan; barisan belakang sedikit tertinggal.
- `buyar`: waktu formasi tercerai-berai (kalah/mundur).
- `id`: wajib bila satu kubu punya lebih dari satu pasukan di adegan yang sama.
- Pasukan & tokoh yang sudah ada di adegan sebelumnya (id/kubu sama) tidak dianimasikan muncul ulang —
  tulis lagi di adegan berikutnya bila masih harus tampil, dengan `di` = posisi terakhirnya.
- Ukuran formasi otomatis mengecil saat kamera jauh.

### Rute (`rute`)
`{ "dari": …, "ke": …, "via": [ … ], "kubu": "muslim", "mulai": …, "lama": 2.5, "lengkung": 0.18, "jarak": true }`
Panah tergambar perlahan + label jarak ("± 155 km", dihitung dari lintasan). `via` = titik antara
(jalur sungguhan lebih baik daripada garis lurus bila diketahui). `lengkung` negatif = melengkung ke sisi lain.

### Efek (`efek`)
Daftar efek per adegan. Setiap efek boleh punya `mulai`/`selesai` (acuan waktu); bawaan = seluruh adegan.

```json
"efek": [
  { "jenis": "malam", "di": "badar", "kekuatan": 0.9 },
  { "jenis": "hujan", "kilat": true, "deras": 0.6 },
  { "jenis": "cahaya", "di": [23.73, 38.78], "mulai": "srt:14", "selesai": "srt:15+2" },
  { "jenis": "gelembung", "tokoh": "abujahal", "teks": "Kita tidak akan pulang sebelum sampai di Badar!", "mulai": "srt:7" },
  { "jenis": "panel", "arab": "إِذْ تَسْتَغِيثُونَ رَبَّكُمْ فَاسْتَجَابَ لَكُمْ", "teks": "(Ingatlah) ketika kamu memohon pertolongan kepada Tuhanmu, lalu Dia mengabulkan …", "judul": "QS. Al-Anfal: 9", "mulai": "srt:12", "selesai": "srt:13" }
]
```

| Jenis | Isian | Keterangan |
|---|---|---|
| `malam` | `di` (subjek yang tetap diterangi), `kekuatan` 0–1 | layar gelap kebiruan; tanpa `di` = gelap merata |
| `hujan` | `kilat`: `true` (sambaran acak tiap 3,5–7 s) atau daftar waktu; `deras` 0–1 | hujan miring + layar agak gelap + kilatan & petir |
| `guncang` | `mulai`, `lama` (bawaan 0,6 s, maks 3), `kekuatan` 0–1 (bawaan 0,6) | guncangan layar singkat; kilat sudah otomatis memberi guncangan ringan |
| `cahaya` | `di` (wajib) | pilar cahaya dari langit + butir cahaya turun; momen pertolongan |
| `gelembung` | `tokoh` (harus ada di `tokoh` adegan yang sama), `teks` ≤ 140 huruf | balon bicara di samping papan tokoh; lama bawaan sesuai panjang teks (≥ 2,5 s) |
| `panel` | `arab`, `teks` (terjemah), `judul` (mis. nama surat & ayat), `posisi` tengah/kiri/kanan | kertas perkamen bertepi sobek; peta di belakang meredup. Beri `selesai` sesuai lama narasi membacanya |

- `malam`/`hujan` yang ditulis lagi di adegan berikutnya tanpa `mulai`/`selesai` menyambung tanpa
  berkedip — tulis di setiap adegan yang masih malam/hujan.
- Teks Arab ayat **salin persis** dari sumber mushaf yang tepercaya; jangan mengetik ulang dari ingatan.
  Terjemah dari terjemahan resmi (mis. Kemenag) dan sebutkan surat:ayat di `judul`.
- Gelembung hanya untuk ucapan yang memang dikutip narasi; jangan menaruh ucapan pada Nabi ﷺ
  kecuali narasi mengutip hadis/riwayatnya.

### Lokasi
Di mana pun lokasi diminta: id tempat (`"badar"`) atau koordinat `[lintang, bujur]`
(untuk posisi kecil tanpa label, mis. titik bentrok).
