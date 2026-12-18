// Tes parser CSV import alat. Jalankan: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsvAlat } from "../src/lib/csv.mjs";

test("CSV koma dengan header lengkap", () => {
  const { rows, errors } = parseCsvAlat(
    "kode,nama,kategori,satuan,stok,lokasi,kondisi,keterangan\n" +
    "ALT-001,Obeng Plus,Perkakas,pcs,5,Gudang A,baik,\n" +
    "ALT-002,Filter AC,Sparepart,pcs,10,Gudang B,baik,Untuk AC ruang rapat"
  );
  assert.equal(errors.length, 0);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].data.kode, "ALT-001");
  assert.equal(rows[0].data.stok, 5);
  assert.equal(rows[1].baris, 3);
});

test("CSV titik koma (Excel Indonesia) dan kolom kutip", () => {
  const { rows, errors } = parseCsvAlat(
    'kode;nama;stok;keterangan\nALT-003;"Kabel, 10 meter";2;"Catatan; penting"'
  );
  assert.equal(errors.length, 0);
  assert.equal(rows[0].data.nama, "Kabel, 10 meter");
  assert.equal(rows[0].data.keterangan, "Catatan; penting");
});

test("baris gagal dilaporkan dengan nomor baris, baris bagus tetap masuk", () => {
  const { rows, errors } = parseCsvAlat(
    "kode,nama,stok\n" +
    "ALT-001,Obeng,5\n" +
    "ALT-002,,3\n" +
    "ALT-003,Tang,abc\n" +
    "ALT-001,Obeng Lagi,1\n" +
    ",Tanpa Kode,2"
  );
  assert.equal(rows.length, 2); // ALT-001 dan Tanpa Kode
  assert.equal(errors.length, 3);
  assert.deepEqual(errors.map((e) => e.baris), [3, 4, 5]);
});

test("header tanpa nama ditolak", () => {
  const { rows, errors } = parseCsvAlat("kode,stok\nALT-001,5");
  assert.equal(rows.length, 0);
  assert.equal(errors.length, 1);
});

test("stok kosong dianggap 0, CSV kosong error", () => {
  const a = parseCsvAlat("nama,stok\nObeng,");
  assert.equal(a.rows[0].data.stok, 0);
  const b = parseCsvAlat("   \n");
  assert.equal(b.rows.length, 0);
  assert.equal(b.errors.length, 1);
});
