# TATEN — Personal Financial Control Center

Aplikasi keuangan pribadi untuk satu pengguna. Antarmuka menggunakan identitas visual dompet modern finance (ikon dompet hijau-putih). Nama tampilan sengaja dibuat netral, tanpa nama anggota keluarga.

## Modul dan fitur

- **Beranda:** kekayaan bersih, total saldo, pemasukan, pengeluaran, tabungan, aset, utang, ringkasan periode, grafik enam bulan, anggaran/target, tagihan mendatang.
- **Transaksi:** catat pemasukan dan pengeluaran, kategori, tanggal, catatan, pencarian, pencegahan transaksi duplikat, transaksi berulang, penghapusan lunak.
- **Dompet & rekening:** rekening bank, tunai, e-wallet, tabungan, bisnis, debit/kredit; saldo awal; saldo terhitung; transfer antar rekening; kurs mata uang dengan pembaruan online dan input manual.
- **Perencanaan:** anggaran harian/mingguan/bulanan/tahunan; target tabungan dan dana darurat; pengingat tagihan; utang dan piutang.
- **Pengingat tagihan:** nama, nominal, mata uang, jatuh tempo, pengulangan harian/mingguan/bulanan/tahunan, frekuensi pengingat, pengaturan hari sebelum jatuh tempo, penandaan lunas dan pemajuan jatuh tempo.
- **Kalender:** tanggal transaksi, transfer, dan tagihan.
- **Aset & investasi:** pencatatan rumah/properti/kendaraan/emas/deposito/barang berharga, investasi saham/reksa dana/obligasi/emas/deposito, nilai modal dan untung-rugi.
- **Analitik:** periode bulanan/tahunan, grafik batang/garis/lingkaran, persentase pemasukan bersih, rasio pengeluaran, komposisi kategori pemasukan/pengeluaran, skor kesehatan uang, rasio tabungan, beban utang/aset, rata-rata pengeluaran tiga bulan, estimasi cakupan dana darurat.
- **Laporan:** ekspor CSV, Excel, dan cetak/simpan PDF melalui browser.
- **Cadangan:** ekspor dan pulihkan cadangan terenkripsi AES-256-GCM, password, pemeriksaan integritas data.
- **Privasi:** sembunyikan saldo, PIN 6 digit, dukungan biometrik jika tersedia, kunci otomatis setelah aplikasi berada di latar belakang.
- **Personalisasi:** tema otomatis/terang/gelap dan pilihan warna aksen.
- **Alat hitung:** kalkulator keuangan dan alat bantu hitung cepat.
- **Smart Insights offline:** ringkasan arus kas IDR, rata-rata pengeluaran harian, kategori terbesar, perbandingan bulan, hari tanpa belanja tercatat, dan penanda nominal pengeluaran tidak biasa.
- **Kurs mata uang:** 14 mata uang utama, kurs live via layanan publik saat online, kurs terakhir tersimpan di IndexedDB, serta kurs manual di modul dompet.
- **PWA:** manifest, ikon 192/512, tampilan standalone, tombol pemasangan, service worker, precache seluruh aset hasil build, dan fallback navigasi offline.

## Offline dan batasan

Data transaksi disimpan pada IndexedDB di perangkat. Catatan dan laporan lokal tetap bisa digunakan offline. Kurs mata uang memerlukan internet untuk diperbarui, tetapi kurs yang sudah tersimpan dan kurs manual tetap tersedia. Pengingat tagihan diperiksa saat aplikasi dibuka atau kembali aktif; browser/OS tidak menjamin notifikasi terjadwal ketika aplikasi benar-benar ditutup.

PWA harus disajikan melalui HTTPS (atau localhost untuk pengembangan). Setelah pertama kali dibuka online dan aset selesai tersimpan, aplikasi dapat dibuka kembali tanpa internet. Pemasangan ditawarkan oleh browser yang mendukung; di iPhone/iPad gunakan Safari → Bagikan → Tambahkan ke Layar Utama.

## Menjalankan

```bash
npm install
npm run typecheck
npm run build
npm run preview
```

Catatan: backup cloud dan sinkronisasi multi-perangkat belum diaktifkan karena memerlukan konfigurasi backend dan kredensial layanan cloud. Backup terenkripsi lokal sudah tersedia. Smart Insights saat ini menganalisis transaksi IDR agar nominal mata uang berbeda tidak dijumlahkan secara keliru.

Catatan kompatibilitas: nama database IndexedDB lama `taten` dipertahankan agar data lokal dari versi sebelumnya tidak hilang saat memperbarui aplikasi. Nama yang terlihat di aplikasi dan PWA adalah **TATEN**.
