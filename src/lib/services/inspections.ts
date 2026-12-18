// Service laporan pengecekan & penjadwalan perawatan (petugas).
import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { boleh } from "@/lib/domain.mjs";
import { ServiceError, normalisasiPage, buatPaged, type Actor, type PageParams } from "./errors";

export async function daftarPengecekan(
  actor: Actor,
  params: PageParams & { jenis?: string; q?: string } = {}
) {
  const { page, limit, offset } = normalisasiPage(params);
  const db = getDb();
  const lihatSemua = boleh(actor.role, "pengecekan.lihat-semua");

  // Karyawan hanya yang terkait laporannya sendiri; filter jenis/pencarian
  // sama dengan yang dipakai export.
  const kondisi: (SQL | undefined)[] = [];
  if (!lihatSemua) kondisi.push(eq(schema.repairRequests.pelaporId, actor.id));
  if (params.jenis === "pengecekan" || params.jenis === "penjadwalan") {
    kondisi.push(eq(schema.inspections.jenis, params.jenis));
  }
  const q = String(params.q ?? "").trim();
  if (q) {
    kondisi.push(or(
      ilike(schema.inspections.catatan, `%${q}%`),
      ilike(schema.repairRequests.judul, `%${q}%`),
      ilike(schema.assets.nama, `%${q}%`)
    ));
  }
  const where = and(...kondisi.filter(Boolean));

  const [totalRow] = await db
    .select({ total: count() })
    .from(schema.inspections)
    .leftJoin(
      schema.repairRequests,
      eq(schema.inspections.repairRequestId, schema.repairRequests.id)
    )
    .leftJoin(schema.assets, eq(schema.inspections.assetId, schema.assets.id))
    .where(where);

  const base = db
    .select({
      id: schema.inspections.id,
      jenis: schema.inspections.jenis,
      repairRequestId: schema.inspections.repairRequestId,
      laporanJudul: schema.repairRequests.judul,
      pelaporId: schema.repairRequests.pelaporId,
      assetId: schema.inspections.assetId,
      assetNama: schema.assets.nama,
      petugasId: schema.inspections.petugasId,
      petugasNama: schema.users.nama,
      catatan: schema.inspections.catatan,
      jadwalPada: schema.inspections.jadwalPada,
      createdAt: schema.inspections.createdAt,
    })
    .from(schema.inspections)
    .leftJoin(
      schema.repairRequests,
      eq(schema.inspections.repairRequestId, schema.repairRequests.id)
    )
    .leftJoin(schema.assets, eq(schema.inspections.assetId, schema.assets.id))
    .leftJoin(schema.users, eq(schema.inspections.petugasId, schema.users.id));

  const data = await base
    .where(where)
    .orderBy(desc(schema.inspections.createdAt))
    .limit(limit)
    .offset(offset);
  return buatPaged(data, totalRow?.total ?? 0, page, limit);
}

export async function buatPengecekan(
  actor: Actor,
  input: {
    jenis?: string; catatan?: string;
    repairRequestId?: number | null; assetId?: number | null; jadwalPada?: string | null;
  }
) {
  if (!boleh(actor.role, "pengecekan.buat")) {
    throw new ServiceError("Peran Anda tidak diizinkan melakukan aksi ini.", 403);
  }
  const jenis = input.jenis === "penjadwalan" ? "penjadwalan" : "pengecekan";
  const catatan = String(input.catatan ?? "").trim();
  if (!catatan) throw new ServiceError("Catatan pengecekan/penjadwalan wajib diisi.");
  const jadwal = input.jadwalPada ? new Date(input.jadwalPada) : null;
  const jadwalValid = jadwal && !Number.isNaN(jadwal.getTime()) ? jadwal : null;
  if (jenis === "penjadwalan" && !jadwalValid) {
    throw new ServiceError("Tanggal jadwal wajib diisi untuk penjadwalan.");
  }
  const db = getDb();
  const [row] = await db
    .insert(schema.inspections)
    .values({
      jenis,
      repairRequestId:
        input.repairRequestId && Number.isFinite(input.repairRequestId)
          ? input.repairRequestId
          : null,
      assetId: input.assetId && Number.isFinite(input.assetId) ? input.assetId : null,
      petugasId: actor.id,
      catatan,
      jadwalPada: jadwalValid,
    })
    .returning();

  if (jenis === "penjadwalan" && row.repairRequestId && jadwalValid) {
    await db
      .update(schema.repairRequests)
      .set({ jadwalPada: jadwalValid, updatedAt: new Date() })
      .where(eq(schema.repairRequests.id, row.repairRequestId));
  }
  return row;
}
