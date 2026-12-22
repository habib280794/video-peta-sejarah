# Gaya visual & penyutradaraan

Acuan tata bahasa visual: video peta sejarah naratif (peta sepia bertekstur, kamera selalu bergerak,
papan tokoh tanpa wajah, pasukan sebagai grid simbol). Mesin sudah menggambar gayanya; tugas sutradara
adalah **memilih apa yang tampil, kapan, dan dari jarak berapa**.

## Adab penggambaran (wajib)

- **Tidak ada wajah manusia.** Nabi Muhammad ﷺ: `"jenis": "nabi"` → kaligrafi محمد dalam lingkaran hijau
  bercahaya; tulis namanya `"Muhammad ﷺ"`. Para nabi lain, sahabat, keluarga Nabi, dan semua tokoh lain
  (kawan maupun lawan): siluet tanpa wajah bawaan mesin. Jangan memakai `gambar` berisi wajah, foto, atau
  lukisan tokoh.
- Jangan menggambar tokoh secara merendahkan; lawan pun cukup siluet netral + warna kubu.
- Ayat/hadis yang dikutip narasi: cukup lewat narasi + subtitle (panel kertas belum tersedia).

## Struktur & ritme

- Satu adegan = satu gagasan visual (pergi ke tempat X; dua pasukan bertemu; wilayah meluas).
- Gambar sedikit **mendahului** narasi (otomatis 1 detik): tempat sudah terlihat saat namanya disebut.
- Pola yang baik:
  1. **Pembuka lebar**: bingkai seluruh kawasan cerita, label 2–4 kota utama, pita tanggal.
  2. **Masuk**: zoom ke tempat yang sedang diceritakan; tokoh/pasukan muncul saat disebut.
  3. **Gerak**: rute tergambar dan pasukan/tokoh berjalan saat narasi menceritakan perjalanan.
  4. **Puncak**: kamera dekat di medan; formasi berhadapan; `buyar` untuk pihak yang kalah.
  5. **Penutup**: zoom keluar; bila relevan, transisi ke peta modern ("tempat itu kini berada di …").
- Jangan biarkan layar statis lebih dari ±8 detik tanpa perubahan bingkai, label baru, atau gerak benda.
- Selingi jauh–dekat: setelah zoom dekat yang lama, beri adegan lebar supaya penonton tetap tahu arah.

## Video vertikal (Shorts/Reels)

- Layar sempit: bingkai tempat yang tersusun utara–selatan lebih enak daripada timur–barat; maksimal
  ±3–4 label sekaligus dan satu pasukan per sisi.
- Subtitle pendek (≤ ±70 huruf) tampil utuh; lebih panjang dipecah otomatis. Periksa dengan `npm run cek`.

## Pembuka globe

- Pakai bila cerita terjadi di tempat yang jauh atau belum akrab bagi penonton, atau bila narasi dibuka
  dengan kalimat umum ("Di jazirah Arab, abad ketujuh …"). Lama 4–6 detik cukup.
- Jangan dipakai bila narasi langsung menyebut peristiwa di detik pertama, karena petanya masih tertutup.
- Hanya sekali, di awal video.

## Kamera

- Bingkai berisi semua yang sedang dibicarakan — tidak lebih. Terlalu jauh = label kecil dan pasukan
  menjadi titik; terlalu dekat = kehilangan konteks.
- Untuk dua tempat yang berjauhan, bingkai keduanya (`bingkai: [a, b]`), lalu dekati salah satunya.
- Medan perang: bingkai titik kedua pasukan (koordinat sedikit berjauhan, ±5–15 km) agar formasi tidak
  saling menimpa; mesin memakai peta detail dan formasi ukuran penuh saat kamera dekat.
- Zoom-out besar (mis. Mesir sampai Persia) pakai `zoom` 0.8–0.9 agar label tepi tidak terpotong.

### Variasi sudut (supaya tidak monoton)

Dasar tetap **dari atas** (gaya peta naratif); sudut lain adalah bumbu, dipakai berganti-ganti:
- **Miring 20–30°** untuk: pembuka video/bab (peta "terbentang"), perjalanan & barisan pasukan
  (kesan menempuh jarak), detik-detik sebelum pertempuran. Kembali ke 0 saat menjelaskan posisi
  yang perlu dibaca teliti (formasi, banyak label).
- **Putar ±10–35°** untuk rute panjang: putar agar arah tujuan menghadap ke atas layar, lalu kembalikan
  ke 0 di adegan berikutnya. Jangan memutar saat peta modern (nama negara jadi miring dibaca).
- **Guncang** untuk benturan pasukan (saat formasi bertemu), gempa, atau pukulan dramatis — singkat,
  paling banyak beberapa kali per video.
- Pola yang baik per ±1 menit: 1 adegan miring, 1 adegan berputar atau miring+putar, sisanya dari atas.
  Ubah sudut bersamaan dengan gerak kamera (satu kunci), bukan sendiri-sendiri di tempat.

## Label

- Tempat yang disebut narasi + 1–2 tempat orientasi (kota besar terdekat). Hindari lebih dari ±6 label
  sekaligus.
- `besar` untuk tempat utama adegan (mis. Badar saat perang), `sedang` (bawaan) umumnya, `kecil` untuk
  orientasi.
- Tempat yang belum berdiri pada tahun cerita jangan diberi label di peta kuno (validasi memperingatkan
  bila `berdiri` diketahui). Gunakan nama sesuai zaman (Yatsrib sebelum hijrah, Madinah sesudahnya —
  lewat `storyboard.tempat` penimpa nama).

## Warna kubu

Konsisten sepanjang video; pihak utama (biasanya kaum Muslimin) hijau `#3f7a3a`; lawan merah bata
`#9b2d24`; pihak ketiga coklat `#a4522c` / ungu `#6b3d7a` / biru tua `#2f5d8a`.

## Peta kuno vs modern

- Bawaan kuno: tanpa batas negara modern (tidak relevan untuk masa lalu).
- Modern hanya untuk menjelaskan "sekarang" (nama negara/kota hari ini). Transisi dulu-sekarang 3–5 detik.
- Wilayah kekuasaan (`wilayah`) untuk adegan yang membicarakan kekuasaan/perbatasan; jangan dipasang
  terus-menerus bila tidak dibicarakan (membuat peta ramai).

## Daftar periksa storyboard (pelajaran dari video Badar pertama)

- **Tokoh ikut pasukannya.** Tokoh yang memimpin pasukan/kafilah diberi `di` dan `gerak` yang **sama
  persis** dengan pasukannya; kalau tidak, papannya menunjuk ke tempat lain sementara pasukannya masih
  di jalan.
- **Benda hilang saat adegan berganti, dan adegan mulai ±1 detik sebelum subtitle pertamanya.** Tokoh
  yang "tewas"/"lolos" pada subtitle N harus tetap ditulis di adegan yang memuat subtitle N; baru
  dihilangkan mulai adegan sesudahnya. Jangan membuat adegan baru tepat pada subtitle N.
- **Dua pihak, dua-duanya tampil.** Bila narasi menyebut kedua pihak (duel tiga lawan tiga, utusan dua
  kubu), tampilkan keduanya — berhadapan dalam dua baris: pihak A sedikit di utara, pihak B sedikit di
  selatan, pasangan sejajar (lintang sama per baris, bujur berbeda ±0,025°). Bingkai kamera pada titik
  duel saja; papan jenderal boleh keluar layar sebentar.
- **Label pasukan harus tidak bisa disalahbaca.** Jumlah total tetap disebut: "Kaum Muslimin · 313 ·
  14 syuhada", bukan "Kaum Muslimin · 14 syuhada". Tawanan = pasukan terpisah ("Tawanan Quraisy · 70").
- **Pasukan dan tempat tidak di titik yang sama.** Letakkan perkemahan sedikit menyamping dari titik
  kota/lembah (beberapa km) supaya nama tempat tetap terbaca; mesin juga menggeser pasukan dari nama
  tempat, tapi paling jauh 190 px.
- **Rute panjang ikut jalan nyata** (`via` 3–5 titik), dan pastikan titik pesisir berada di darat
  (sedikit ke pedalaman dari garis pantai).
- **SRT dari transkripsi otomatis harus dibersihkan dulu**: buang pesan layanan (mis. "Disalin oleh
  …"), betulkan ejaan nama (Quraisy, Abu Sufyan, Syam, Hubab bin Mundzir, syuhada, Yaumul Furqan),
  tulis "ﷺ" setelah Rasulullah. Waktu jangan diubah.
- **Pakai variasi sudut** (lihat Kamera): video 1 menit tanpa satu pun adegan miring/berputar terasa datar.

## Efek: kapan dipakai

- **malam**: hanya bila narasi menyebut malam (perjalanan malam, malam sebelum perang). Beri `di` pada
  subjek supaya tetap terlihat.
- **hujan** + kilat: bila narasi menyebut hujan/badai (mis. hujan malam sebelum Badar). Kilat jangan
  berlebihan; `true` sudah cukup jarang.
- **cahaya**: momen pertolongan/turunnya malaikat/doa yang dikabulkan — paling banyak satu-dua kali
  per video supaya tetap istimewa.
- **gelembung**: kutipan ucapan pendek yang dibacakan narasi (≤ 140 huruf; ringkas bila perlu).
- **panel**: ayat/hadis yang dibacakan narasi; tampil selama dibacakan. Peta di belakang tetap bergerak
  pelan. Jangan menumpuk panel dengan gelembung.

## Yang belum didukung mesin (jangan dijanjikan)

Panel silsilah/daftar bergulung, ikon tempat (tenda, Ka'bah, sumur), citra satelit dekat. Bila narasi
sangat membutuhkannya, visualkan dengan yang ada dan catat sebagai usulan untuk pengguna.
