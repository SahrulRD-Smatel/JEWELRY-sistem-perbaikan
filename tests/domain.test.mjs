// Tes logika peran & transisi status. Jalankan: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boleh,
  transisiLaporanSah,
  transisiAlatSah,
} from "../src/lib/domain.mjs";

test("karyawan hanya buat laporan, tidak bisa ACC apa pun", () => {
  assert.equal(boleh("karyawan", "laporan.buat"), true);
  assert.equal(boleh("karyawan", "laporan.proses"), false);
  assert.equal(boleh("karyawan", "alat.proses"), false);
  assert.equal(boleh("karyawan", "alat.buat"), false);
  assert.equal(boleh("karyawan", "pengguna.kelola"), false);
  assert.equal(boleh("karyawan", "monitoring.lihat"), false);
});

test("petugas ACC laporan + ajukan alat + pengecekan, bukan ACC alat", () => {
  assert.equal(boleh("petugas", "laporan.proses"), true);
  assert.equal(boleh("petugas", "alat.buat"), true);
  assert.equal(boleh("petugas", "pengecekan.buat"), true);
  assert.equal(boleh("petugas", "alat.proses"), false);
  assert.equal(boleh("petugas", "pengguna.kelola"), false);
  assert.equal(boleh("petugas", "master.kelola"), false);
});

test("manager monitoring + ACC alat, bukan ACC laporan", () => {
  assert.equal(boleh("manager", "monitoring.lihat"), true);
  assert.equal(boleh("manager", "alat.proses"), true);
  assert.equal(boleh("manager", "laporan.proses"), false);
  assert.equal(boleh("manager", "alat.buat"), false);
});

test("admin all role: semua aksi boleh", () => {
  for (const aksi of [
    "laporan.buat", "laporan.proses", "alat.buat", "alat.proses",
    "pengecekan.buat", "monitoring.lihat", "pengguna.kelola", "master.kelola",
  ]) {
    assert.equal(boleh("admin", aksi), true, aksi);
  }
});

test("peran tidak dikenal selalu ditolak", () => {
  assert.equal(boleh("tamu", "laporan.buat"), false);
  assert.equal(boleh("", "monitoring.lihat"), false);
  assert.equal(boleh("admin", "aksi.ngasal"), false);
});

test("alur status laporan: menunggu -> disetujui -> dijadwalkan -> dikerjakan -> selesai", () => {
  assert.equal(transisiLaporanSah("menunggu", "disetujui"), true);
  assert.equal(transisiLaporanSah("menunggu", "ditolak"), true);
  assert.equal(transisiLaporanSah("disetujui", "dijadwalkan"), true);
  assert.equal(transisiLaporanSah("disetujui", "dikerjakan"), true);
  assert.equal(transisiLaporanSah("dijadwalkan", "dikerjakan"), true);
  assert.equal(transisiLaporanSah("dikerjakan", "selesai"), true);
});

test("transisi laporan ilegal ditolak", () => {
  assert.equal(transisiLaporanSah("menunggu", "selesai"), false);
  assert.equal(transisiLaporanSah("menunggu", "dikerjakan"), false);
  assert.equal(transisiLaporanSah("ditolak", "disetujui"), false);
  assert.equal(transisiLaporanSah("selesai", "dikerjakan"), false);
  assert.equal(transisiLaporanSah("disetujui", "ditolak"), false);
});

test("permintaan alat: menunggu -> disetujui/ditolak, lalu final", () => {
  assert.equal(transisiAlatSah("menunggu", "disetujui"), true);
  assert.equal(transisiAlatSah("menunggu", "ditolak"), true);
  assert.equal(transisiAlatSah("disetujui", "ditolak"), false);
  assert.equal(transisiAlatSah("ditolak", "disetujui"), false);
});
