import {
  pgTable, serial, text, integer, boolean, timestamp, index,
} from "drizzle-orm/pg-core";

// Pengguna dengan peran: admin | manager | petugas | karyawan
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  nama: text("nama").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("karyawan"),
  aktif: boolean("aktif").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("users_role_idx").on(t.role)]);

// Data master aset/lokasi yang bisa dilaporkan untuk diperbaiki
export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  nama: text("nama").notNull(),
  lokasi: text("lokasi").notNull().default(""),
  kategori: text("kategori").notNull().default(""),
  keterangan: text("keterangan").notNull().default(""),
  aktif: boolean("aktif").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("assets_nama_idx").on(t.nama), index("assets_aktif_idx").on(t.aktif)]);

// Data master alat/sparepart
export const spareparts = pgTable("spareparts", {
  id: serial("id").primaryKey(),
  // Kode unik alat (mis. dari daftar inventaris); boleh kosong untuk data lama/manual.
  kode: text("kode").unique(),
  nama: text("nama").notNull(),
  kategori: text("kategori").notNull().default(""),
  satuan: text("satuan").notNull().default("pcs"),
  stok: integer("stok").notNull().default(0),
  lokasi: text("lokasi").notNull().default(""),
  kondisi: text("kondisi").notNull().default("baik"), // baik | rusak | perawatan | habis
  keterangan: text("keterangan").notNull().default(""),
  aktif: boolean("aktif").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("spareparts_nama_idx").on(t.nama), index("spareparts_aktif_idx").on(t.aktif), index("spareparts_kategori_idx").on(t.kategori)]);

// Laporan/permintaan perbaikan dari karyawan.
// Status: menunggu -> disetujui/ditolak -> dijadwalkan/dikerjakan -> selesai
export const repairRequests = pgTable("repair_requests", {
  id: serial("id").primaryKey(),
  judul: text("judul").notNull(),
  deskripsi: text("deskripsi").notNull().default(""),
  assetId: integer("asset_id").references(() => assets.id),
  lokasi: text("lokasi").notNull().default(""),
  prioritas: text("prioritas").notNull().default("sedang"),
  status: text("status").notNull().default("menunggu"),
  pelaporId: integer("pelapor_id").notNull().references(() => users.id),
  diprosesOlehId: integer("diproses_oleh_id").references(() => users.id),
  diprosesPada: timestamp("diproses_pada", { withTimezone: true }),
  catatanPetugas: text("catatan_petugas").notNull().default(""),
  jadwalPada: timestamp("jadwal_pada", { withTimezone: true }),
  selesaiPada: timestamp("selesai_pada", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("repair_status_idx").on(t.status),
  index("repair_pelapor_idx").on(t.pelaporId),
  index("repair_created_idx").on(t.createdAt),
  index("repair_asset_idx").on(t.assetId),
  index("repair_status_created_idx").on(t.status, t.createdAt),
]);

// Permintaan alat/sparepart dari petugas, di-ACC manager.
// Status: menunggu -> disetujui/ditolak
export const toolRequests = pgTable("tool_requests", {
  id: serial("id").primaryKey(),
  sparepartId: integer("sparepart_id").references(() => spareparts.id),
  namaAlat: text("nama_alat").notNull(),
  jumlah: integer("jumlah").notNull().default(1),
  alasan: text("alasan").notNull().default(""),
  repairRequestId: integer("repair_request_id").references(() => repairRequests.id),
  status: text("status").notNull().default("menunggu"),
  pemohonId: integer("pemohon_id").notNull().references(() => users.id),
  diputuskanOlehId: integer("diputuskan_oleh_id").references(() => users.id),
  diputuskanPada: timestamp("diputuskan_pada", { withTimezone: true }),
  catatanManager: text("catatan_manager").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("tool_status_idx").on(t.status),
  index("tool_pemohon_idx").on(t.pemohonId),
  index("tool_created_idx").on(t.createdAt),
  index("tool_repair_idx").on(t.repairRequestId),
]);

// Laporan pengecekan & penjadwalan perawatan oleh petugas
export const inspections = pgTable("inspections", {
  id: serial("id").primaryKey(),
  jenis: text("jenis").notNull().default("pengecekan"), // pengecekan | penjadwalan
  repairRequestId: integer("repair_request_id").references(() => repairRequests.id),
  assetId: integer("asset_id").references(() => assets.id),
  petugasId: integer("petugas_id").notNull().references(() => users.id),
  catatan: text("catatan").notNull().default(""),
  jadwalPada: timestamp("jadwal_pada", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("inspections_repair_idx").on(t.repairRequestId),
  index("inspections_petugas_idx").on(t.petugasId),
  index("inspections_created_idx").on(t.createdAt),
]);
