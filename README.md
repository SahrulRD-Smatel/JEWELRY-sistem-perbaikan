# Sistem Manajemen Perbaikan — PT Passion Abadi Korpora

Aplikasi web manajemen perbaikan untuk **PT Passion Abadi Korpora**
(perusahaan jewelry/perhiasan), dengan 4 peran: **Admin** (all role + kelola
pengguna & data master), **Manager** (monitoring + ACC permintaan
alat/sparepart), **Petugas Maintenance** (ACC laporan, laporan pengecekan &
penjadwalan, ajukan permintaan alat), dan **Karyawan** (buat laporan + lihat
status laporannya).

## Stack & arsitektur

Satu proyek **Next.js 15 (React 19) + TypeScript** di Vercel:

- **Frontend**: React (App Router), CSS biasa tanpa framework, responsif HP.
- **Backend**: Next.js API Routes di proyek yang sama (tidak perlu server
  terpisah). API route hanya lapisan HTTP tipis (ambil sesi → panggil service
  → JSON).
- **Logika bisnis**: `src/lib/services/` per modul domain — `repairs.ts`,
  `tool-requests.ts`, `inspections.ts`, `users.ts`, `master.ts`,
  `monitoring.ts`. Izin peran dan transisi status dijaga di service layer
  (server), bukan hanya menyembunyikan tombol di UI. Aturan peran/transisi
  murni ada di `src/lib/domain.mjs` dan diuji unit test.
- **Database**: PostgreSQL **Neon** via **Drizzle ORM** (`src/lib/db/schema.ts`),
  migrasi SQL di `drizzle/`, index pada kolom yang sering difilter
  (`status`, pelapor/pemohon, `created_at`, `role`, kategori alat), dan
  pagination (`?page=&limit=&status=&q=`) pada daftar laporan, permintaan
  alat, dan pengecekan.
- **Auth**: email + password (hash `node:crypto` scrypt), session cookie
  httpOnly bertanda tangan HMAC (`SESSION_SECRET`).
- **Export**: Excel `.xlsx` asli (exceljs) dan PDF `.pdf` asli (pdf-lib),
  dibuat di server (`src/lib/services/export.ts`), dengan kop logo +
  nama PT Passion Abadi Korpora.
- **Branding & desain**: sinkron identitas PT Passion Abadi Korpora —
  hitam pekat logo sebagai struktur (panel login + sidebar), putih/ivory
  latar konten, pink/magenta banner logo (sampel warna logo sekitar
  `#f03080`, varian gelap `#c2185b` untuk tombol/teks) sebagai aksen,
  garis rambut champagne tipis, motif facet berlian geometris halus,
  tipografi Playfair Display (judul) + Inter (UI), di-self-host di `src/app/fonts/` via `next/font/local`.
  Logo perusahaan di `public/logo-pak.jpg` (dari logo asli perusahaan,
  margin putih di-trim dan dikompres), tampil di panel login, sidebar,
  kop hitam export PDF/Excel, dan ikon tab browser. Responsif penuh
  (diaudit visual headless Chrome pada lebar 320/360/390/768/1024/1440,
  semua tab, tanpa overflow horizontal): di HP/tablet sidebar menjadi
  header hitam ringkas sticky dengan tab geser horizontal, tabel berubah
  menjadi kartu bertumpuk berlabel kolom, form satu kolom dengan input
  16px (anti auto-zoom iOS), target sentuh minimal 44px, panel export
  dan pagination menumpuk rapi. Screenshot bukti di `screenshots/`.

Struktur ini disiapkan supaya siap tumbuh: kalau suatu saat backend perlu
diekstrak ke NestJS/Express, yang dipindah adalah folder `src/lib/services/`
+ skema Drizzle — frontend React dan skema database tidak perlu ditulis ulang,
cukup arahkan `fetch` ke base URL backend baru.

### Batas skala & layanan tambahan bila fitur membesar

Next.js + Vercel + Neon cukup untuk aplikasi internal seperti ini (CRUD,
approval, monitoring) sampai ribuan pengguna. Yang perlu layanan tambahan
bukan karena Next.js-nya, melainkan jenis fiturnya:

| Kebutuhan | Solusi |
|---|---|
| Foto lampiran kerusakan | Object storage: Vercel Blob / S3 / Cloudinary (jangan simpan file di database) |
| Notifikasi realtime (laporan masuk langsung bunyi) | Mulai dari polling berkala; bila perlu instan: Pusher / Ably / Supabase Realtime (WebSocket tidak cocok di serverless) |
| Ekspor laporan sangat besar (>5000 baris), kirim email massal, pekerjaan berat | Queue/background job: Inngest / QStash |
| Banyak koneksi database dari serverless | Connection pooling Neon (pakai connection string pooled `-pooler` dari Neon) — pool di kode sudah dibatasi kecil |
| Traffic sangat besar / proses lama (video, dsb.) | Pisahkan layanan itu saja; sisanya tetap di Next.js |

## Menjalankan lokal

Prasyarat: Node.js 20+ dan database PostgreSQL (Neon gratis bisa dipakai
untuk lokal juga).

```bash
npm install
cp .env.example .env   # isi DATABASE_URL dan SESSION_SECRET
npm run db:migrate     # buat tabel (idempoten)
npm run db:seed        # akun demo + data contoh (idempoten)
npm run dev            # http://localhost:3000
```

Perintah lain:

```bash
npm test               # unit test peran, transisi status, parser CSV
npm run build          # build produksi
npm run db:generate    # buat migrasi baru setelah mengubah schema.ts
```

### Environment variables

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Connection string PostgreSQL Neon, mis. `postgresql://user:pass@host.neon.tech/db?sslmode=require` (di Vercel terisi otomatis saat Neon dibuat lewat Storage) |
| `SESSION_SECRET` | String acak panjang untuk tanda tangan cookie sesi. Wajib di produksi; jangan dibagikan |

## Akun demo

Seed membuat 4 akun demo (juga tampil di halaman login). **Ganti/nonaktifkan
akun ini sebelum dipakai sungguhan** lewat tab Pengguna sebagai admin.
Seed tidak menimpa password akun yang sudah ada, jadi perubahan password
tidak hilang saat deploy ulang.

| Peran | Email | Password |
|---|---|---|
| Admin | (akun demo) | (tidak dicantumkan di repo publik) |
| Manager | (akun demo) | (tidak dicantumkan di repo publik) |
| Petugas Maintenance | (akun demo) | (tidak dicantumkan di repo publik) |
| Karyawan | (akun demo) | (tidak dicantumkan di repo publik) |

Data contoh lain dari seed (aset, laporan berlabel `[Demo]`, permintaan alat,
pengecekan) adalah **data demo**, bukan data nyata.

### Data alat/sparepart asli

Data alat asli **belum ada** — target tersedia Selasa 22 Desember 2026.
Seed alat hanya contoh berlabel `[Demo]` dengan kode `DEMO-001` dst. supaya
alur bisa dicoba; admin bisa menghapusnya dari tab **Data Master**.

Saat data asli tiba, admin tinggal **import CSV** (tab Data Master → Import
CSV data alat): upload file atau tempel isi CSV. Baris dengan `kode` yang
sudah ada diperbarui, kode baru ditambahkan, dan baris yang gagal dilaporkan
dengan nomor baris + alasannya. Pemisah koma atau titik koma (Excel
Indonesia) sama-sama diterima, maksimal 1000 baris per import.

Contoh format CSV:

```csv
kode,nama,kategori,satuan,stok,lokasi,kondisi,keterangan
ALT-001,Obeng Plus,Perkakas,pcs,5,Gudang A,baik,
ALT-002,Filter AC,Sparepart,pcs,10,Gudang B,baik,Untuk AC ruang rapat
```

Kolom master alat: `kode` (unik), `nama` (wajib), `kategori`, `satuan`,
`stok`, `lokasi`, `kondisi` (baik/rusak/perawatan/habis), `keterangan`.
Petugas memilih alat dari master ini saat mengajukan permintaan.

## Alur status

- **Laporan perbaikan**: `menunggu` → `disetujui`/`ditolak` (petugas) →
  `dijadwalkan`/`dikerjakan` → `selesai`. Tercatat siapa yang memproses dan
  kapan, catatan petugas, dan jadwal.
- **Permintaan alat**: `menunggu` → `disetujui`/`ditolak` (manager).
  Tercatat siapa yang memutuskan dan kapan, plus catatan manager.

## Export Excel & PDF (bulanan / tahunan / semua)

Tab **Pengecekan & Jadwal** dan tab **Laporan Perbaikan** punya pemilih
periode + tombol **Export Excel** dan **Export PDF** untuk peran petugas,
manager, dan admin (karyawan tidak bisa; server menolak dengan 403,
tanpa login 401).

- **Periode**: *Bulanan* (pilih bulan + tahun), *Tahunan* (pilih tahun),
  atau *Semua*. Default: bulan dan tahun berjalan.
- **Aturan tanggal**: data masuk periode berdasarkan **tanggal jadwal**
  (`jadwalPada`); bila tanggal jadwal kosong, memakai **tanggal dibuat**
  (`createdAt`). Batas periode memakai zona **Asia/Jakarta (WIB)**.
- Export mengikuti filter yang sedang aktif di tab itu (jenis + pencarian
  untuk pengecekan; status + pencarian untuk laporan).
- Periode tercantum di judul file dan nama file, mis.
  `penjadwalan-desember-2026.xlsx`, `penjadwalan-2026.pdf`,
  `laporan-perbaikan-semua-2026-12-18.xlsx`. Di dalam file ada tanggal
  export (format Indonesia `dd/mm/yyyy hh:mm WIB`), nama pengekspor, dan
  filter yang dipakai.
- Periode/filter tanpa data tetap menghasilkan file valid berisi
  keterangan "Tidak ada data pada periode/filter ini."
- Batas aman **5000 baris** per export; bila data melebihi itu, file hanya
  memuat 5000 baris pertama dan diberi catatan untuk mempersempit
  periode/filter.
- Endpoint: `GET /api/inspections/export` dan `GET /api/repairs/export`
  dengan query `format=xlsx|pdf&periode=bulanan|tahunan|semua&bulan=1-12&tahun=2026`
  (plus `jenis`/`status`/`q` sesuai tab).

## Deploy ke Vercel

Sudah live di https://sistem-perbaikan.vercel.app (proyek Vercel
`sistem-perbaikan`, database Neon terhubung). Langkah deploy ulang:

1. Push proyek ini ke GitHub (atau deploy langsung dari folder ini).
2. Di Vercel: **Add New Project** → import repo / folder ini. Framework
   terdeteksi Next.js; `vercel.json` sudah mengatur build command
   `npm run db:migrate && npm run db:seed && next build`, jadi tabel dan
   data demo dibuat otomatis setiap deploy (keduanya idempoten).
3. Di proyek Vercel: tab **Storage** → **Create Database** → **Neon**
   (Postgres) → hubungkan ke proyek. Ini mengisi `DATABASE_URL` otomatis.
   Gunakan connection string pooled bila ditawarkan.
4. Tab **Settings → Environment Variables**: tambahkan `SESSION_SECRET`
   (string acak panjang).
5. **Deploy**, lalu login dengan akun demo di atas dan segera ganti
   passwordnya / buat akun admin asli dan nonaktifkan akun demo.
6. Saat data alat asli tersedia (target Selasa 22 Des 2026): login admin →
   Data Master → hapus alat `[Demo]` → Import CSV data asli.
