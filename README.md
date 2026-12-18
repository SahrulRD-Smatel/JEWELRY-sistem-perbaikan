<div align="center">

<img src="https://sistem-perbaikan.vercel.app/logo-pak.jpg" alt="Logo PT Passion Abadi Korpora" width="320">

# Sistem Manajemen Perbaikan

**PT Passion Abadi Korpora**

Aplikasi web manajemen perbaikan untuk perusahaan jewelry/perhiasan:
laporan kerusakan, persetujuan perbaikan, pengecekan & penjadwalan,
permintaan alat/sparepart, dan monitoring — dalam satu aplikasi.

![Next.js](https://img.shields.io/badge/Next.js-15-black)
![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![Neon PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL-00e599)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-black)

**Live:** https://sistem-perbaikan.vercel.app

</div>

---

## Tentang Aplikasi

Sistem ini mengatur alur perbaikan dari laporan karyawan sampai pekerjaan
selesai, dengan empat peran yang hak aksesnya dijaga di sisi server
(bukan hanya menyembunyikan tombol di tampilan).

| Peran | Tanggung Jawab |
|---|---|
| **Admin** | All role: akses semua peran, plus kelola pengguna (tambah, ubah peran, aktif/nonaktif, reset password) dan data master (aset & alat/sparepart, termasuk import CSV). |
| **Manager** | Monitoring perbaikan lewat dashboard statistik, serta menyetujui/menolak permintaan alat/sparepart dari petugas. |
| **Petugas Maintenance** | Menyetujui/menolak laporan perbaikan, menjalankan perbaikan, membuat laporan pengecekan & penjadwalan berkala, dan mengajukan permintaan alat dari data master. |
| **Karyawan** | Membuat laporan kerusakan dan memantau status laporannya sendiri. |

## Fitur Utama

- **Alur laporan perbaikan** yang tercatat rapi:
  `menunggu` → `disetujui`/`ditolak` (petugas) → `dijadwalkan`/`dikerjakan`
  → `selesai`. Status tidak bisa melompat sembarangan; siapa memproses,
  kapan, catatan petugas, dan jadwalnya tercatat.
- **Permintaan alat/sparepart** dipilih dari data master oleh petugas,
  lalu disetujui/ditolak manager dengan pencatat, waktu, dan catatan
  keputusan.
- **Laporan pengecekan & penjadwalan** berkala oleh petugas maintenance,
  terpisah dari laporan kerusakan.
- **Export PDF & Excel** untuk tab Pengecekan & Jadwal dan Laporan
  Perbaikan, dengan kop logo dan nama perusahaan:
  - Periode **Bulanan** (bulan + tahun), **Tahunan** (tahun), atau
    **Semua**.
  - Data masuk periode berdasarkan tanggal jadwal; bila kosong, memakai
    tanggal dibuat. Batas periode memakai zona Asia/Jakarta (WIB).
  - Export mengikuti filter aktif; nama file memuat periodenya, mis.
    `penjadwalan-desember-2026.xlsx` dan `penjadwalan-2026.pdf`.
  - File `.xlsx` (exceljs) dan `.pdf` (pdf-lib) asli, dibuat di server.
    Batas aman 5.000 baris per export. Karyawan tidak bisa export
    (server menolak dengan 403).
- **Import CSV data alat** oleh admin (upload file atau tempel isi CSV):
  kode yang sudah ada diperbarui, kode baru ditambahkan, baris gagal
  dilaporkan dengan nomor baris dan alasannya. Pemisah koma atau titik
  koma diterima, maksimal 1.000 baris per import.
- **Monitoring manager**: statistik jumlah laporan per status dan
  permintaan alat yang menunggu persetujuan.
- **Desain sinkron identitas perusahaan**: hitam pekat logo sebagai
  struktur (panel login + sidebar), putih/ivory latar konten, pink
  magenta banner logo (sekitar `#f03080`, varian gelap `#c2185b` untuk
  tombol/teks) sebagai aksen, tipografi Playfair Display (judul) dan
  Inter (UI). Logo perusahaan tampil di panel login, sidebar, kop
  export, dan ikon tab browser. File logo lokal ada di
  `public/logo-pak.jpg`.
- **Responsif penuh di HP**: header ringkas dengan tab geser horizontal,
  tabel berubah menjadi kartu berlabel, form satu kolom, target sentuh
  minimal 44px. Diaudit visual pada lebar 320–1440px tanpa overflow
  horizontal.

## Tech Stack & Arsitektur

Satu proyek **Next.js 15 (React 19) + TypeScript**, deploy di Vercel:

- **Frontend** — React App Router, CSS biasa tanpa framework.
- **Backend** — Next.js API Routes di proyek yang sama; route hanya
  lapisan HTTP tipis (ambil sesi → panggil service → JSON).
- **Logika bisnis** — service layer per domain di `src/lib/services/`
  (`repairs.ts`, `tool-requests.ts`, `inspections.ts`, `users.ts`,
  `master.ts`, `monitoring.ts`, `export.ts`). Izin peran dan transisi
  status dijaga di server; aturan murninya ada di `src/lib/domain.mjs`
  dan diuji unit test.
- **Database** — PostgreSQL **Neon** via **Drizzle ORM**
  (`src/lib/db/schema.ts`), migrasi SQL di `drizzle/`, index pada kolom
  yang sering difilter, dan pagination pada daftar laporan, permintaan
  alat, dan pengecekan.
- **Auth** — email + password (hash `node:crypto` scrypt), session
  cookie httpOnly bertanda tangan HMAC.
- **Export** — exceljs (`.xlsx`) dan pdf-lib (`.pdf`) di server.

Struktur ini siap tumbuh: bila suatu saat backend perlu diekstrak ke
NestJS/Express, yang dipindah adalah `src/lib/services/` dan skema
Drizzle — frontend dan skema database tidak perlu ditulis ulang.

## Menjalankan Lokal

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
npm test               # unit test peran, transisi status, parser CSV, export
npm run build          # build produksi
npm run db:generate    # buat migrasi baru setelah mengubah schema.ts
```

Environment variables:

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Connection string PostgreSQL Neon (di Vercel terisi otomatis saat Neon dibuat lewat Storage) |
| `SESSION_SECRET` | String acak panjang untuk tanda tangan cookie sesi. Wajib di produksi; jangan dibagikan |

## Akun Demo

Seed membuat empat akun demo, satu per peran (Admin, Manager, Petugas
Maintenance, Karyawan), dan akun-akun itu juga tampil di halaman login
untuk sekali klik. Passwordnya sengaja tidak ditulis di README ini.

> **Penting:** akun demo wajib diganti atau dinonaktifkan sebelum
> aplikasi dipakai sungguhan — buat akun admin asli, lalu nonaktifkan
> akun demo lewat tab Pengguna. Seed tidak menimpa password akun yang
> sudah ada, jadi perubahan password tidak hilang saat deploy ulang.

Data contoh lain dari seed (aset, laporan, permintaan alat, pengecekan
berlabel `[Demo]`) adalah data demo, bukan data nyata.

## Data Alat/Sparepart

Data alat asli belum masuk; seed alat hanya contoh berlabel `[Demo]`
dengan kode `DEMO-001` dan seterusnya supaya alurnya bisa dicoba. Admin
bisa menghapusnya dari tab **Data Master**, lalu mengimpor data asli
lewat **Import CSV** dengan format:

```csv
kode,nama,kategori,satuan,stok,lokasi,kondisi,keterangan
ALT-001,Obeng Plus,Perkakas,pcs,5,Gudang A,baik,
ALT-002,Filter AC,Sparepart,pcs,10,Gudang B,baik,Untuk AC ruang rapat
```

Kolom master alat: `kode` (unik), `nama` (wajib), `kategori`, `satuan`,
`stok`, `lokasi`, `kondisi` (`baik`/`rusak`/`perawatan`/`habis`),
`keterangan`. Petugas memilih alat dari master ini saat mengajukan
permintaan.

## Deploy ke Vercel

Aplikasi ini sudah live di https://sistem-perbaikan.vercel.app
(proyek Vercel `sistem-perbaikan`, database Neon terhubung). Langkah
deploy ulang:

1. Di Vercel: **Add New Project** → import repo ini. Framework
   terdeteksi Next.js; `vercel.json` sudah mengatur build command
   `npm run db:migrate && npm run db:seed && next build`, jadi tabel dan
   data demo dibuat otomatis setiap deploy (keduanya idempoten).
2. Tab **Storage** → **Create Database** → **Neon** (Postgres) →
   hubungkan ke proyek. Ini mengisi `DATABASE_URL` otomatis; gunakan
   connection string pooled bila ditawarkan.
3. Tab **Settings → Environment Variables**: tambahkan `SESSION_SECRET`
   (string acak panjang).
4. **Deploy**, lalu login dan segera ganti/nonaktifkan akun demo.

Catatan file biner: agar build dari repo identik dengan yang live, file
berikut harus ada — `public/logo-pak.jpg` (logo perusahaan) dan font
self-hosted `src/app/fonts/inter-latin.woff2` serta
`src/app/fonts/playfair-display-latin.woff2`. Header README ini
menampilkan logo dari URL live
(`https://sistem-perbaikan.vercel.app/logo-pak.jpg`) supaya tetap
terlihat selama file binernya belum masuk repo.

## Struktur Folder

```text
src/
  app/
    page.tsx          # UI utama (semua tab peran)
    layout.tsx        # layout + metadata perusahaan
    globals.css       # desain hitam/putih/pink magenta, responsif
    fonts/            # Playfair Display + Inter (self-hosted woff2)
    api/              # API Routes (auth, repairs, tool-requests,
                      # inspections, users, master, stats, export)
  lib/
    services/         # logika bisnis per domain
    db/               # skema Drizzle + koneksi Neon
    domain.mjs        # aturan peran & transisi status (murni, teruji)
    auth.ts           # sesi cookie HMAC + hash password scrypt
drizzle/              # migrasi SQL
scripts/              # migrate.mjs, seed.mjs
tests/                # unit test (node --test)
public/
  logo-pak.jpg        # logo PT Passion Abadi Korpora
```

---

<div align="center">

Sistem Manajemen Perbaikan — PT Passion Abadi Korpora

</div>
