// Service data master: aset/lokasi dan alat/sparepart.
// Dibaca semua peran yang login, ditulis admin.
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { boleh } from "@/lib/domain.mjs";
import { ServiceError, type Actor } from "./errors";
import { parseCsvAlat } from "@/lib/csv.mjs";

function wajibAdmin(actor: Actor) {
  if (!boleh(actor.role, "master.kelola")) {
    throw new ServiceError("Peran Anda tidak diizinkan melakukan aksi ini.", 403);
  }
}

// ----- Aset -----
export async function daftarAset(_actor: Actor) {
  const db = getDb();
  return db.select().from(schema.assets).orderBy(asc(schema.assets.nama));
}

export async function buatAset(
  actor: Actor,
  input: { nama?: string; lokasi?: string; kategori?: string; keterangan?: string }
) {
  wajibAdmin(actor);
  const nama = String(input.nama ?? "").trim();
  if (!nama) throw new ServiceError("Nama aset wajib diisi.");
  const db = getDb();
  const [row] = await db
    .insert(schema.assets)
    .values({
      nama,
      lokasi: String(input.lokasi ?? "").trim(),
      kategori: String(input.kategori ?? "").trim(),
      keterangan: String(input.keterangan ?? "").trim(),
    })
    .returning();
  return row;
}

export async function ubahAset(
  actor: Actor,
  id: number,
  input: { nama?: string; lokasi?: string; kategori?: string; keterangan?: string; aktif?: boolean }
) {
  wajibAdmin(actor);
  if (!Number.isFinite(id)) throw new ServiceError("ID aset tidak valid.");
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const k of ["nama", "lokasi", "kategori", "keterangan"] as const) {
    if (input[k] !== undefined) patch[k] = String(input[k]).trim();
  }
  if (input.aktif !== undefined) patch.aktif = Boolean(input.aktif);
  const db = getDb();
  const [row] = await db
    .update(schema.assets).set(patch).where(eq(schema.assets.id, id)).returning();
  if (!row) throw new ServiceError("Aset tidak ditemukan.", 404);
  return row;
}

export async function hapusAset(actor: Actor, id: number) {
  wajibAdmin(actor);
  if (!Number.isFinite(id)) throw new ServiceError("ID aset tidak valid.");
  const db = getDb();
  try {
    const [row] = await db
      .delete(schema.assets).where(eq(schema.assets.id, id))
      .returning({ id: schema.assets.id });
    if (!row) throw new ServiceError("Aset tidak ditemukan.", 404);
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) throw e;
    throw new ServiceError("Aset sudah dipakai laporan, nonaktifkan saja (aktif = false).", 409);
  }
}

// ----- Alat / sparepart -----
export async function daftarAlat(_actor: Actor) {
  const db = getDb();
  return db.select().from(schema.spareparts).orderBy(asc(schema.spareparts.nama));
}

type InputAlat = {
  kode?: string; nama?: string; kategori?: string; satuan?: string;
  stok?: number; lokasi?: string; kondisi?: string; keterangan?: string;
};

function nilaiAlat(input: InputAlat) {
  return {
    kode: String(input.kode ?? "").trim() || null,
    nama: String(input.nama ?? "").trim(),
    kategori: String(input.kategori ?? "").trim(),
    satuan: String(input.satuan ?? "pcs").trim() || "pcs",
    stok: Math.max(0, Math.floor(Number(input.stok ?? 0)) || 0),
    lokasi: String(input.lokasi ?? "").trim(),
    kondisi: String(input.kondisi ?? "baik").trim() || "baik",
    keterangan: String(input.keterangan ?? "").trim(),
  };
}

export async function buatAlat(actor: Actor, input: InputAlat) {
  wajibAdmin(actor);
  const nilai = nilaiAlat(input);
  if (!nilai.nama) throw new ServiceError("Nama alat/sparepart wajib diisi.");
  const db = getDb();
  try {
    const [row] = await db.insert(schema.spareparts).values(nilai).returning();
    return row;
  } catch {
    throw new ServiceError(`Kode "${nilai.kode}" sudah dipakai alat lain.`, 409);
  }
}

export async function ubahAlat(
  actor: Actor,
  id: number,
  input: InputAlat & { aktif?: boolean }
) {
  wajibAdmin(actor);
  if (!Number.isFinite(id)) throw new ServiceError("ID alat tidak valid.");
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  for (const k of ["nama", "kategori", "satuan", "lokasi", "kondisi", "keterangan"] as const) {
    if (input[k] !== undefined) patch[k] = String(input[k]).trim();
  }
  if (input.kode !== undefined) patch.kode = String(input.kode).trim() || null;
  if (input.stok !== undefined) patch.stok = Math.max(0, Math.floor(Number(input.stok)) || 0);
  if (input.aktif !== undefined) patch.aktif = Boolean(input.aktif);
  const db = getDb();
  try {
    const [row] = await db
      .update(schema.spareparts).set(patch).where(eq(schema.spareparts.id, id)).returning();
    if (!row) throw new ServiceError("Alat tidak ditemukan.", 404);
    return row;
  } catch (e) {
    if (e instanceof ServiceError) throw e;
    throw new ServiceError("Kode sudah dipakai alat lain.", 409);
  }
}

// Import CSV massal data alat (admin). Upsert berdasarkan kode bila ada,
// selain itu berdasarkan nama. Mengembalikan laporan tambah/update/gagal per baris.
export async function importAlatCsv(actor: Actor, csv: string) {
  wajibAdmin(actor);
  if (!csv || !String(csv).trim()) throw new ServiceError("Isi CSV kosong.");
  const { rows, errors } = parseCsvAlat(String(csv));
  const db = getDb();
  let ditambah = 0;
  let diperbarui = 0;
  const gagal = [...errors];
  for (const { baris, data } of rows) {
    const nilai = nilaiAlat(data);
    try {
      const existing = nilai.kode
        ? await db.select().from(schema.spareparts).where(eq(schema.spareparts.kode, nilai.kode)).limit(1)
        : await db.select().from(schema.spareparts).where(eq(schema.spareparts.nama, nilai.nama)).limit(1);
      if (existing.length > 0) {
        await db.update(schema.spareparts)
          .set({ ...nilai, aktif: true, updatedAt: new Date() })
          .where(eq(schema.spareparts.id, existing[0].id));
        diperbarui++;
      } else {
        await db.insert(schema.spareparts).values(nilai);
        ditambah++;
      }
    } catch {
      gagal.push({ baris, alasan: `Gagal menyimpan "${nilai.nama}" (kode mungkin duplikat).` });
    }
  }
  gagal.sort((a, b) => a.baris - b.baris);
  return { ditambah, diperbarui, gagal, totalBarisData: rows.length + errors.length };
}

export async function hapusAlat(actor: Actor, id: number) {
  wajibAdmin(actor);
  if (!Number.isFinite(id)) throw new ServiceError("ID alat tidak valid.");
  const db = getDb();
  try {
    const [row] = await db
      .delete(schema.spareparts).where(eq(schema.spareparts.id, id))
      .returning({ id: schema.spareparts.id });
    if (!row) throw new ServiceError("Alat tidak ditemukan.", 404);
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) throw e;
    throw new ServiceError("Alat sudah dipakai permintaan, nonaktifkan saja (aktif = false).", 409);
  }
}
