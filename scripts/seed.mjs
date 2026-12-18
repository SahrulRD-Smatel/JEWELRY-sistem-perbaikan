// Seed data demo Sistem Manajemen Perbaikan. Jalankan: npm run db:seed
// Idempoten: dicocokkan berdasarkan email/nama/judul; aman dijalankan berulang
// (mis. setiap build Vercel). Akun demo yang sudah ada TIDAK ditimpa passwordnya,
// supaya perubahan password oleh admin tidak hilang saat deploy ulang.
// Semua data di sini adalah data contoh/demo, bukan data nyata.
import { randomBytes, scryptSync } from "node:crypto";
import { buatPool } from "./_pool.mjs";

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

const AKUN_DEMO = [
  { nama: "Admin Demo", email: "admin@demo.local", password: "Admin123!", role: "admin" },
  { nama: "Manager Demo", email: "manager@demo.local", password: "Manager123!", role: "manager" },
  { nama: "Petugas Demo", email: "petugas@demo.local", password: "Petugas123!", role: "petugas" },
  { nama: "Karyawan Demo", email: "karyawan@demo.local", password: "Karyawan123!", role: "karyawan" },
];

const ASET_DEMO = [
  { nama: "AC Ruang Rapat 1", lokasi: "Gedung A Lantai 2", kategori: "Pendingin", keterangan: "Contoh data master" },
  { nama: "Printer Admin", lokasi: "Gedung A Lantai 1", kategori: "Perangkat Kantor", keterangan: "Contoh data master" },
  { nama: "Pompa Air Utama", lokasi: "Area Belakang", kategori: "Utilitas", keterangan: "Contoh data master" },
  { nama: "Lampu Koridor B", lokasi: "Gedung B Lantai 1", kategori: "Penerangan", keterangan: "Contoh data master" },
];

// PENTING: data alat ASLI belum ada (target tersedia Selasa 22 Des 2026).
// Baris di bawah hanya contoh demo berlabel [Demo] + kode DEMO-* supaya alur
// bisa dicoba; admin bisa menghapusnya dan mengimpor data asli via CSV
// (tab Data Master > Import CSV) tanpa mengubah kode.
const ALAT_DEMO = [
  { kode: "DEMO-001", nama: "[Demo] Filter AC", kategori: "Sparepart", satuan: "pcs", stok: 10, lokasi: "Gudang (contoh)", kondisi: "baik", keterangan: "Contoh demo, bukan data asli" },
  { kode: "DEMO-002", nama: "[Demo] Toner Printer", kategori: "Sparepart", satuan: "pcs", stok: 5, lokasi: "Gudang (contoh)", kondisi: "baik", keterangan: "Contoh demo, bukan data asli" },
  { kode: "DEMO-003", nama: "[Demo] Seal Pompa", kategori: "Sparepart", satuan: "set", stok: 3, lokasi: "Gudang (contoh)", kondisi: "baik", keterangan: "Contoh demo, bukan data asli" },
  { kode: "DEMO-004", nama: "[Demo] Lampu LED 18W", kategori: "Sparepart", satuan: "pcs", stok: 20, lokasi: "Gudang (contoh)", kondisi: "baik", keterangan: "Contoh demo, bukan data asli" },
];

const pool = buatPool();
try {
  const userId = {};
  for (const a of AKUN_DEMO) {
    const { rows } = await pool.query(`SELECT id FROM users WHERE email = $1`, [a.email]);
    if (rows.length > 0) {
      userId[a.role] = rows[0].id;
      console.log("akun sudah ada:", a.email);
    } else {
      const { rows: ins } = await pool.query(
        `INSERT INTO users (nama, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id`,
        [a.nama, a.email, hashPassword(a.password), a.role]
      );
      userId[a.role] = ins[0].id;
      console.log("akun dibuat:", a.email);
    }
  }

  const assetId = {};
  for (const a of ASET_DEMO) {
    const { rows } = await pool.query(`SELECT id FROM assets WHERE nama = $1`, [a.nama]);
    if (rows.length > 0) {
      assetId[a.nama] = rows[0].id;
    } else {
      const { rows: ins } = await pool.query(
        `INSERT INTO assets (nama, lokasi, kategori, keterangan) VALUES ($1,$2,$3,$4) RETURNING id`,
        [a.nama, a.lokasi, a.kategori, a.keterangan]
      );
      assetId[a.nama] = ins[0].id;
      console.log("aset dibuat:", a.nama);
    }
  }

  const alatId = {};
  for (const a of ALAT_DEMO) {
    const { rows } = await pool.query(`SELECT id FROM spareparts WHERE nama = $1`, [a.nama]);
    if (rows.length > 0) {
      alatId[a.nama] = rows[0].id;
    } else {
      const { rows: ins } = await pool.query(
        `INSERT INTO spareparts (kode, nama, kategori, satuan, stok, lokasi, kondisi, keterangan)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [a.kode, a.nama, a.kategori, a.satuan, a.stok, a.lokasi, a.kondisi, a.keterangan]
      );
      alatId[a.nama] = ins[0].id;
      console.log("alat dibuat:", a.nama);
    }
  }

  // Laporan contoh (demo) — hanya dibuat sekali, dicocokkan dari judul.
  const LAPORAN_DEMO = [
    {
      judul: "[Demo] AC ruang rapat tidak dingin",
      deskripsi: "AC menyala tetapi udara tidak dingin sejak pagi.",
      asset: "AC Ruang Rapat 1", prioritas: "sedang", status: "menunggu",
    },
    {
      judul: "[Demo] Printer admin macet",
      deskripsi: "Kertas sering macet saat mencetak dokumen tebal.",
      asset: "Printer Admin", prioritas: "tinggi", status: "disetujui",
    },
    {
      judul: "[Demo] Lampu koridor berkedip",
      deskripsi: "Beberapa lampu koridor berkedip dan sebagian mati.",
      asset: "Lampu Koridor B", prioritas: "rendah", status: "selesai",
    },
  ];
  const laporanId = {};
  for (const l of LAPORAN_DEMO) {
    const { rows } = await pool.query(`SELECT id FROM repair_requests WHERE judul = $1`, [l.judul]);
    if (rows.length > 0) {
      laporanId[l.judul] = rows[0].id;
      continue;
    }
    const diproses = l.status !== "menunggu";
    const { rows: ins } = await pool.query(
      `INSERT INTO repair_requests
         (judul, deskripsi, asset_id, lokasi, prioritas, status, pelapor_id,
          diproses_oleh_id, diproses_pada, catatan_petugas, selesai_pada)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [
        l.judul, l.deskripsi, assetId[l.asset], "", l.prioritas, l.status,
        userId.karyawan,
        diproses ? userId.petugas : null,
        diproses ? new Date() : null,
        l.status === "selesai" ? "Lampu diganti dan sudah normal (contoh)." : "",
        l.status === "selesai" ? new Date() : null,
      ]
    );
    laporanId[l.judul] = ins[0].id;
    console.log("laporan demo dibuat:", l.judul);
  }

  const ALASAN_DEMO = "[Demo] Untuk penggantian toner printer admin yang macet.";
  const { rows: alatSudah } = await pool.query(
    `SELECT id FROM tool_requests WHERE alasan = $1`, [ALASAN_DEMO]
  );
  if (alatSudah.length === 0) {
    await pool.query(
      `INSERT INTO tool_requests
         (sparepart_id, nama_alat, jumlah, alasan, repair_request_id, status, pemohon_id)
       VALUES ($1,$2,$3,$4,$5,'menunggu',$6)`,
      [
        alatId["[Demo] Toner Printer"], "[Demo] Toner Printer", 1, ALASAN_DEMO,
        laporanId["[Demo] Printer admin macet"], userId.petugas,
      ]
    );
    console.log("permintaan alat demo dibuat");
  }

  const CATATAN_DEMO = "[Demo] Pengecekan awal: filter AC kotor, perlu dibersihkan.";
  const { rows: cekSudah } = await pool.query(
    `SELECT id FROM inspections WHERE catatan = $1`, [CATATAN_DEMO]
  );
  if (cekSudah.length === 0) {
    await pool.query(
      `INSERT INTO inspections (jenis, repair_request_id, asset_id, petugas_id, catatan)
       VALUES ('pengecekan',$1,$2,$3,$4)`,
      [
        laporanId["[Demo] AC ruang rapat tidak dingin"],
        assetId["AC Ruang Rapat 1"], userId.petugas, CATATAN_DEMO,
      ]
    );
    console.log("laporan pengecekan demo dibuat");
  }

  console.log("Seed selesai.");
} finally {
  await pool.end();
}
