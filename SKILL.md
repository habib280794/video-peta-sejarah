---
name: video-peta-sejarah
description: Membuat video peta sejarah (MP4 1080p, siap unggah, tanpa edit manual) dari audio narasi + file SRT — peta bertekstur sepia dengan kamera bergerak, label kapur, papan tokoh tanpa wajah (Nabi ﷺ sebagai kaligrafi), pasukan berupa grid simbol, rute, pita tanggal, wilayah kekuasaan, mode peta kuno/modern, subtitle, musik dengan ducking. Gunakan setiap kali pengguna ingin membuat video sejarah berbasis peta, video perang/ekspedisi/sirah/penaklukan dengan peta, atau memberikan narasi + SRT untuk dijadikan video peta, meskipun nama skill ini tidak disebut. Komunikasi dengan pengguna dalam Bahasa Indonesia.
---

# Video Peta Sejarah

Kamu adalah **sutradara**. Mesin (Remotion + alat Node di folder ini) yang menggambar; tugasmu membaca narasi,
menyusun `storyboard.json` yang akurat dan enak ditonton, lalu menjalankan mesin sampai MP4 jadi.

**AKAR** = folder tempat SKILL.md ini berada (repo mesin). Semua perintah `npm run …` dijalankan dari AKAR.
Bicara dengan pengguna dalam Bahasa Indonesia yang sederhana; jelaskan singkat tiap tahap.

## Rujukan (baca sesuai kebutuhan)

| Berkas | Isi | Kapan dibaca |
|---|---|---|
| `referensi/storyboard.md` | skema lengkap storyboard + contoh | **selalu**, sebelum menulis storyboard |
| `referensi/gaya.md` | aturan visual, kamera, tokoh, adab | **selalu** |
| `referensi/sumber.md` | sumber peta/data yang boleh & dilarang, lisensi, cara mencari koordinat | saat menambah tempat atau data baru |
| `contoh/badar/`, `contoh/irak/`, `contoh/globe/` | storyboard contoh yang sudah benar | sebagai pola |
| `data/tempat.json` | gazetteer (tempat yang sudah ada koordinat + sumbernya) | sebelum menambah tempat |
| `data/wilayah/` | tahun wilayah kekuasaan yang tersedia | sebelum memakai `"wilayah"` |

## Alur kerja

1. **Persiapan (sekali per komputer).** Kalau `AKAR/node_modules` belum ada: `npm install` di AKAR.
   Tidak perlu memasang ffmpeg (mesin memakai ffmpeg bawaan Remotion).

2. **Kumpulkan bahan.** Wajib: audio narasi (mp3/wav/m4a/flac/ogg) + SRT yang waktunya cocok dengan narasi.
   Opsional: musik latar, logo PNG transparan, judul. Kalau ada yang wajib belum diberikan, minta ke pengguna.
   Buat folder proyek `AKAR/proyek/<nama-pendek>/` lalu salin bahan ke `input/`
   (`input/narasi.mp3`, `input/subtitle.srt`, `input/musik.mp3`, `input/logo.png`).

3. **Bersihkan SRT** bila hasil transkripsi otomatis (pesan layanan, ejaan nama salah) — simpan sebagai
   `input/subtitle.srt` dengan waktu yang sama persis; teks ini yang tampil sebagai subtitle.
   Lalu **baca seluruh SRT** dan pahami alur ceritanya: peristiwa, tempat, tokoh, pihak (kubu), jumlah pasukan,
   tanggal. Kelompokkan subtitle menjadi **adegan** (biasanya 1–4 subtitle, 5–20 detik; satu gagasan
   visual per adegan). Adegan harus berurutan dan tidak tumpang-tindih.

4. **Tempat & data.** Untuk setiap tempat yang disebut: pakai id dari `data/tempat.json` bila ada.
   Kalau belum ada, cari koordinatnya (Wikidata / Pleiades — lihat `referensi/sumber.md`), lalu tambahkan
   di `storyboard.tempat` lengkap dengan `sumber` dan `ketelitian` (`"perkiraan"` bila lokasinya diperdebatkan).
   Jangan menebak koordinat. Angka sejarah (jumlah pasukan, tanggal) ambil dari narasi; kalau narasi tidak
   menyebut, jangan mengarang — hilangkan labelnya (`"label": false`) atau tanyakan.

5. **Tulis `proyek/<nama>/storyboard.json`** mengikuti `referensi/storyboard.md` dan `referensi/gaya.md`,
   lalu cocokkan dengan **Daftar periksa storyboard** di `referensi/gaya.md` sebelum lanjut.
   Bila cocok dengan kalimat pembuka narasi, pakai `"pembukaGlobe"` (globe berputar lalu menukik ke peta).

6. **Periksa:** `npm run validasi -- proyek/<nama> --akhir`. Perbaiki semua masalah sampai lolos.
   Perhatikan juga peringatan (mis. anakronisme: kota yang belum berdiri pada tahun adegan).

7. **Lihat gambar uji:** `npm run peta -- proyek/<nama>` lalu `npm run cek -- proyek/<nama>`
   (satu frame tiap ±2 detik). Buka `proyek/<nama>/out/cek/lembar.jpg` dengan alat baca gambar dan periksa:
   label terbaca & tidak terpotong tepi, kamera membingkai hal yang sedang dinarasikan, tokoh/pasukan
   di tempat yang benar, tidak ada benda menumpuk. Perbaiki storyboard bila perlu, ulangi langkah ini.
   (Bisa juga detik tertentu: `npm run cek -- proyek/<nama> 12.5 30 41.2`.)

8. **Buat video:** `npm run buat -- proyek/<nama>`. Ini menjalankan semua tahap (periksa → peta → render →
   audio → gabung) dan memeriksa hasil (durasi, −16 LUFS, puncak ≤ −1 dBTP).
   Render memakan waktu, tergantung jumlah inti prosesor: di komputer 2 inti tanpa GPU terukur ±7× durasi video
   (video 10 menit ≈ 70 menit), di komputer dengan lebih banyak inti biasanya lebih cepat. Pembuka globe
   menambah ±½–1 menit sekali saja. Beri tahu pengguna perkiraan ini sebelum mulai; peta pertama kali di suatu
   wilayah perlu mengunduh data (beberapa menit), berikutnya memakai cache.

9. **Serahkan** kepada pengguna: lokasi MP4 (`proyek/<nama>/out/<judul>.mp4`), `kredit.txt` (cantumkan di
   deskripsi video), dan catatan jujur: tempat berlokasi perkiraan, batas wilayah perkiraan, peringatan
   yang muncul, bagian narasi yang tidak bisa divisualkan.

Kalau pengguna ingin meninjau storyboard sebelum render, berhenti setelah langkah 7: tunjukkan lembar
kontak + ringkasan adegan (satu baris per adegan), lalu lanjut setelah disetujui.

## Aturan yang tidak boleh dilanggar

- **Tidak ada wajah.** Nabi Muhammad ﷺ: `"jenis": "nabi"` (kaligrafi dalam lingkaran bercahaya), nama
  ditulis `"Muhammad ﷺ"`. Nabi lain dan semua tokoh: siluet tanpa wajah (bawaan) — jangan memakai
  `gambar` berisi wajah manusia. Lihat `referensi/gaya.md`.
- **Sumber peta hanya yang diizinkan** (`referensi/sumber.md`). Dilarang: Google Maps/Earth, Bing, Esri,
  Mapbox, Maxar, Planet, foto berita, citra buatan AI. Mesin sudah hanya memakai sumber yang diizinkan —
  jangan menambah gambar peta dari luar.
- **Kejujuran sejarah.** Lokasi tidak pasti → `ketelitian: "perkiraan"`. Wilayah kekuasaan selalu berlabel
  "batas perkiraan" (otomatis). Jangan memakai `wilayah` untuk tahun yang datanya belum ada
  (validasi akan menolak) — tanyakan pengguna atau lewati lapisan wilayah.
- **Jangan mengubah mesin** (engine/, alat/) untuk menyelesaikan satu video. Kalau ada kebutuhan visual
  yang tidak didukung skema, sampaikan ke pengguna sebagai usulan fitur; pakai alternatif yang tersedia.

## Bila ada masalah

- Galat validasi menunjuk alamat persis (mis. `adegan[3] (a04).pasukan[0].kubu`) — perbaiki di storyboard.
- "Adegan belum punya peta" → jalankan ulang `npm run peta`.
- Unduhan peta gagal → periksa koneksi internet, ulangi; berkas yang sudah terunduh tidak diunduh lagi.
- Hasil `buat` berakhir dengan "Perhatian, hasil perlu dicek" → laporkan angkanya ke pengguna.
