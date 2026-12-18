// Tes logika export: format tanggal WIB, periode bulanan/tahunan,
// nama file, sanitasi PDF, pembungkusan teks, dan izin peran export.
import { test } from "node:test";
import assert from "node:assert/strict";
import { boleh } from "../src/lib/domain.mjs";
import {
  bungkusTeks, formatTanggalWIB, namaFileExport, parsePeriode, teksAmanPdf,
} from "../src/lib/export-format.mjs";

test("format tanggal Indonesia WIB (UTC+7)", () => {
  assert.equal(formatTanggalWIB("2026-12-18T02:30:00Z"), "18/12/2026 09:30 WIB");
  // Lewat tengah malam WIB walau masih tanggal sebelumnya di UTC.
  assert.equal(formatTanggalWIB("2026-12-18T17:30:00Z"), "19/12/2026 00:30 WIB");
  assert.equal(formatTanggalWIB(null), "-");
  assert.equal(formatTanggalWIB("bukan tanggal"), "-");
});

test("periode bulanan: batas awal/akhir bulan pukul 00:00 WIB", () => {
  const p = parsePeriode({ periode: "bulanan", bulan: 12, tahun: 2026 });
  assert.equal(p.label, "Desember 2026");
  assert.equal(p.slug, "desember-2026");
  assert.equal(p.mulai.toISOString(), "2026-11-30T17:00:00.000Z");
  assert.equal(p.selesai.toISOString(), "2026-12-31T17:00:00.000Z");
  // Desember -> Januari tahun berikutnya.
  const jan = parsePeriode({ periode: "bulanan", bulan: 1, tahun: 2027 });
  assert.equal(jan.mulai.toISOString(), "2026-12-31T17:00:00.000Z");
  assert.equal(jan.selesai.toISOString(), "2027-01-31T17:00:00.000Z");
});

test("periode tahunan dan semua", () => {
  const t = parsePeriode({ periode: "tahunan", tahun: 2026 });
  assert.equal(t.label, "Tahun 2026");
  assert.equal(t.slug, "2026");
  assert.equal(t.mulai.toISOString(), "2025-12-31T17:00:00.000Z");
  assert.equal(t.selesai.toISOString(), "2026-12-31T17:00:00.000Z");

  const s = parsePeriode({ periode: "semua" }, new Date("2026-12-18T02:00:00Z"));
  assert.equal(s.mulai, null);
  assert.equal(s.slug, "semua-2026-12-18");
});

test("periode tidak valid ditolak", () => {
  assert.throws(() => parsePeriode({ periode: "bulanan", bulan: 13, tahun: 2026 }));
  assert.throws(() => parsePeriode({ periode: "bulanan", bulan: 0, tahun: 2026 }));
  assert.throws(() => parsePeriode({ periode: "tahunan", tahun: 1999 }));
  assert.throws(() => parsePeriode({ periode: "mingguan" }));
});

test("nama file mengandung periode", () => {
  const bulanan = parsePeriode({ periode: "bulanan", bulan: 12, tahun: 2026 });
  assert.equal(namaFileExport("penjadwalan", bulanan, "xlsx"), "penjadwalan-desember-2026.xlsx");
  const tahunan = parsePeriode({ periode: "tahunan", tahun: 2026 });
  assert.equal(namaFileExport("penjadwalan", tahunan, "pdf"), "penjadwalan-2026.pdf");
  assert.equal(
    namaFileExport("laporan-perbaikan", bulanan, "pdf"),
    "laporan-perbaikan-desember-2026.pdf"
  );
});

test("sanitasi teks PDF dan pembungkusan", () => {
  assert.equal(teksAmanPdf("AC — rusak… “parah”"), 'AC - rusak... "parah"');
  assert.equal(teksAmanPdf("emoji \u{1F600} hilang"), "emoji ? hilang");
  const ukur = (t) => t.length;
  assert.deepEqual(bungkusTeks("satu dua tiga", 7, ukur), ["satu", "dua", "tiga"]);
  assert.deepEqual(bungkusTeks("", 7, ukur), [""]);
  // Kata lebih panjang dari lebar dipotong paksa.
  assert.deepEqual(
    bungkusTeks("sangatpanjang", 5, ukur),
    ["sanga", "tpanj", "ang"]
  );
});

test("izin export: petugas/manager/admin boleh, karyawan tidak", () => {
  for (const aksi of ["pengecekan.export", "laporan.export"]) {
    assert.equal(boleh("petugas", aksi), true, aksi);
    assert.equal(boleh("manager", aksi), true, aksi);
    assert.equal(boleh("admin", aksi), true, aksi);
    assert.equal(boleh("karyawan", aksi), false, aksi);
  }
});
