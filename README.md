# Mesin Peta Rencana Grid

Generator peta **Rencana Pelaksanaan Kegiatan Resort Based Management Berbasis SMART** Balai Taman Nasional Tambora.
Masukkan berkas Excel hasil olah data (templat `Olah_Data_v4_<Resor>.xlsx`), isi nama penanda tangan, lalu unduh peta sebagai **PDF** atau **JPEG**. Tidak perlu ArcGIS.

Tata letak mengacu spesifikasi peta cetak (peta yang ditandatangani para pihak) dalam satu lembar A3 lanskap berbingkai: muka peta di kiri, informasi tepi di kanan (logo, judul, luas, skala angka dan batang, arah utara, catatan proyeksi, keterangan, dasar dan sumber data, catatan, peta situasi, tiga kolom tanda tangan tepat di bawah peta situasi, instansi dan tahun paling bawah). Datum WGS 1984/SRGI, koordinat geografis derajat-menit-detik, garis grid biru (R190 G232 B255).

## Cara memakai

1. Buka halaman generator (GitHub Pages repo ini), atau unduh repo sebagai ZIP (**Code → Download ZIP**), ekstrak, lalu klik dua kali `index.html`. Semua data peta sudah ada di dalam folder; internet hanya dipakai untuk peta dasar (OpenStreetMap atau citra satelit Esri). OpenStreetMap paling andal bila dibuka lewat GitHub Pages.
2. Pilih **tingkat peta**: Resor, SPTN Wilayah, atau Balai.
3. Pilih berkas Excel. Untuk peta SPTN atau Balai, pilih berkas semua resor sekaligus (bisa ditambah bertahap).
   - Lembar yang dibaca: `S2_Rencana_2027` (Grid_ID dan Tindakan per sel, ringkasan hari patroli) dan `Ambang` (resor terpilih, tahun rencana).
   - Berkas harus **sudah disimpan di Excel** setelah kolom Urut (tim) diisi, supaya nilai Tindakan ikut tersimpan. Bila Tindakan kosong, generator memberi peringatan.
4. Isi nama dan NIP tiga penanda tangan. Jabatan terisi otomatis sesuai tingkat:
   - Resor: Penyusun Peta, Kepala Resor, Kepala SPTN Wilayah I Kore / II Pekat.
   - SPTN: Penyusun Peta, Kepala SPTN, Kepala Balai.
   - Balai: Operator SMART, Kepala Subbagian Tata Usaha, Kepala Balai (Disetujui oleh).
5. Periksa judul, dasar, sumber data, dan catatan (semua bisa diubah), pilih kertas dan resolusi, tekan **Buat peta**, lalu **Unduh PDF** atau **Unduh JPEG**.

Nama penanda tangan disimpan di peramban (browser) yang dipakai saja, tidak dikirim ke mana pun.

## Mengubah tindakan sel setelah diskusi resor

Tindakan tiap sel diambil dari kolom **M Urut (tim)** lembar `S2_Rencana_2027` (satu baris per sel, Grid_ID di kolom C).

1. Cari baris sel lewat Grid_ID di kolom C (Ctrl+F atau filter).
2. Ketik nomor tindakan 1 sampai 8 di kolom M baris itu, menimpa rumus yang ada. Kolom O Tindakan, P Waktu, dan Q Kunjungan per tahun ikut berubah.
3. Kolom N Cek berbunyi `Cek lagi` untuk sel yang berbeda dari hasil analisis. Itu wajar dan menjadi penanda sel yang disesuaikan.
4. Simpan di Excel, lalu unggah ulang ke generator.

Generator menghitung ulang kebutuhan hari patroli dari urutan tim (kunjungan sel tindakan 1 sampai 4 dibagi `SEL_PER_HARI`, dibulatkan ke atas, ditambah `HARI_EKSPLORASI` per sel tindakan 5). Ringkasan di kolom T sampai X lembar S2 tetap mengikuti hasil analisis, jadi angkanya bisa berbeda dari peta. Daftar berkas di generator menyebut jumlah sel yang berbeda dan kebutuhan hari menurut hasil analisis sebagai pembanding.

## Isi peta

- Sel grid 1 km diwarnai menurut tindakan utama 2027 (warna sama dengan KML rencana grid): 1 Patroli dan Pengecekan Rutin (Lokasi Kerawanan Tinggi), 2 Patroli dan Pencegahan Karhut, 3 Patroli Fokus Identifikasi Potensi Gangguan, 4 Patroli Rawan TIPIHUT, 5 Patroli Eksplorasi, 6 Kegiatan Terkait Keanekaragaman Hayati, 7 Pre-emtif dan Preventif, 8 Pemantauan Ringan (Saat melewati grid/teridentifikasi potensi). Berkas dengan nama tindakan lama tetap terbaca.
- Label di tiap sel tindakan 1 sampai 7: nomor tindakan dan bulan pelaksanaan indikatif (mis. `2` dan `Agu–Nov`). Bulan dibaca dari kalender kegiatan lembar S3_Produk berkas tiap resor, jadi tindakan 2 dan 7 mengikuti bulan puncak resor masing-masing. Pada skala kecil (sel di bawah 7,5 mm) bulan ditulis dengan angka (`8–11`). Pilihan lain: tambah Grid_ID, Grid_ID saja, atau tanpa label.
- Keterangan memuat tabel tindakan × 12 bulan dan jumlah sel. Pada peta SPTN dan Balai, tindakan yang bulannya berbeda antarresor dirinci per kelompok resor.
- Batas kawasan, batas resor 2026, jalan dan jalur, zonasi (pilihan).
- Skala dipilih otomatis (1:10.000 sampai 1:250.000) supaya wilayah muat di muka peta.
- Catatan bawaan memuat hari patroli tersedia, kebutuhan (dihitung dari urutan tim), dan selisihnya (dijumlah untuk SPTN dan Balai).

## Kertas dan peta dasar

- Kertas A3 lanskap (42 × 29,7 cm), resolusi 200 atau 300 dpi.
- Peta dasar: OpenStreetMap (bawaan, atribusi otomatis masuk sumber data), citra satelit Esri, atau tanpa peta dasar. Bila tidak ada internet, peta tetap jadi dengan latar polos.

## Memperbarui lapisan peta

Lapisan ada di `tools/sumber/` (GeoJSON WGS 1984). Setelah mengganti lapisan, jalankan:

```
python3 tools/bangun_data.py
```

Perintah itu menulis ulang `data/peta.js`.

## Menyalakan GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch** → Branch: **main**, folder **/(root)** → Save. Alamatnya: `https://kopluck8.github.io/mesin-peta-rencana-grid/`.

## Pustaka

SheetJS (xlsx 0.18.5) dan jsPDF 2.5.1 disertakan di `lib/`. Peta dasar: © kontributor OpenStreetMap (ODbL) atau Esri World Imagery.
