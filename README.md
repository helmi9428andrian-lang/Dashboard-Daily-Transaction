# 101Financial — Dashboard Keuangan Pribadi

Aplikasi dashboard analisis keuangan pribadi multi-pengguna berbasis React, TypeScript, Tailwind CSS, Express/Vercel Serverless, serta Firebase Authentication (Login Google) dan Cloud Firestore. Setiap pengguna yang masuk dengan akun Google memiliki ruang catatan transaksi, daftar akun, watchlist saham, dan kurs valas yang terpisah secara pribadi.

## Fitur Utama

- **Login Google & Data Pribadi per Akun**: Autentikasi Google (`signInWithPopup`) dengan isolasi data pribadi berbasis `uid` di Firestore sehingga banyak pengguna dapat memakai web yang sama tanpa saling melihat data.
- **Ringkasan Keuangan & Grafik Interaktif**: Arus kas harian, tren pemasukan vs pengeluaran bulanan, serta rincian kategori dengan filter akun, kategori, rentang nominal, dan persentase.
- **Template Akun & Dropdown Transaksi**: Pilihan akun siap pakai (Rekening Bank, E-Wallet, Tunai, Investasi & Valas) beserta kategori & subkategori dalam bentuk dropdown yang dapat ditambah langsung.
- **Investasi Saham IHSG & Kurs BNI Live**: Pelacakan indeks IHSG (`^JKSE`), harga saham BEI/IDX secara live, serta sinkronisasi kurs **BNI e-Rate (Beli & Jual)** otomatis saat mencatat transaksi Valas dengan konversi dua arah seketika.
- **Spreadsheet & Laporan PDF**: Unduh template pencatatan Excel, impor massal `.xlsx`/`.csv` dengan pemetaan kolom otomatis, ekspor cadangan Excel, serta cetak PDF Laporan dan Diagram.

## Menjalankan Secara Lokal

Prasyarat: **Node.js v22+**

```bash
npm install
npm run dev
```

Aplikasi berjalan pada `http://localhost:3000`.

## Deploy ke Vercel (End-to-End)

1. Push seluruh repository ini ke GitHub (pastikan `firebase-applet-config.json` dan folder `api/` ikut ter-commit).
2. Di [Vercel](https://vercel.com), klik **Add New Project** → pilih repository GitHub Anda → klik **Deploy** (konfigurasi di `vercel.json` dan serverless `/api/market/quotes.ts` otomatis aktif).
3. Setelah mendapat URL Vercel (misalnya `nama-app.vercel.app`), buka **Firebase Console** → project Anda (`smart-hallway-ddrm3`) → **Authentication** → **Settings** → **Authorized domains** → klik **Add domain** dan masukkan domain `nama-app.vercel.app` Anda agar Login Google berjalan di URL Vercel publik.
