// Service permintaan alat/sparepart (petugas mengajukan, manager ACC/tolak).
import { and, count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { boleh, STATUS_LABEL, transisiAlatSah } from "@/lib/domain.mjs";
import { ServiceError, normalisasiPage, buatPaged, type Actor, type PageParams } from "./errors";

function wajib(actor: Actor, aksi: string) {
  if (!boleh(actor.role, aksi)) {
    throw new ServiceError("Peran Anda tidak diizinkan melakukan aksi ini.", 403);
  }
}

export async function daftarPermintaanAlat(
  actor: Actor,
  params: PageParams & { status?: string } = {}
) {
  const { page, limit, offset } = normalisasiPage(params);
  const db = getDb();
  const kondisi = [];
  if (!boleh(actor.role, "alat.lihat-semua")) {
    kondisi.push(eq(schema.toolRequests.pemohonId, actor.id));
  }
  if (params.status) kondisi.push(eq(schema.toolRequests.status, params.status));
  const where = kondisi.length ? and(...kondisi) : undefined;

  const [totalRow] = await db.select({ total: count() }).from(schema.toolRequests).where(where);
  const data = await db
    .select({
      id: schema.toolRequests.id,
      sparepartId: schema.toolRequests.sparepartId,
      namaAlat: schema.toolRequests.namaAlat,
      jumlah: schema.toolRequests.jumlah,
      alasan: schema.toolRequests.alasan,
      repairRequestId: schema.toolRequests.repairRequestId,
      status: schema.toolRequests.status,
      pemohonId: schema.toolRequests.pemohonId,
      pemohonNama: schema.users.nama,
      diputuskanOlehId: schema.toolRequests.diputuskanOlehId,
      diputuskanPada: schema.toolRequests.diputuskanPada,
      catatanManager: schema.toolRequests.catatanManager,
      createdAt: schema.toolRequests.createdAt,
    })
    .from(schema.toolRequests)
    .leftJoin(schema.users, eq(schema.toolRequests.pemohonId, schema.users.id))
    .where(where)
    .orderBy(desc(schema.toolRequests.createdAt))
    .limit(limit)
    .offset(offset);
  return buatPaged(data, totalRow?.total ?? 0, page, limit);
}

export async function buatPermintaanAlat(
  actor: Actor,
  input: {
    namaAlat?: string; jumlah?: number; alasan?: string;
    sparepartId?: number | null; repairRequestId?: number | null;
  }
) {
  wajib(actor, "alat.buat");
  const namaAlat = String(input.namaAlat ?? "").trim();
  if (!namaAlat) throw new ServiceError("Nama alat/sparepart wajib diisi.");
  const db = getDb();
  const [row] = await db
    .insert(schema.toolRequests)
    .values({
      sparepartId:
        input.sparepartId && Number.isFinite(input.sparepartId) ? input.sparepartId : null,
      namaAlat,
      jumlah: Math.max(1, Math.floor(Number(input.jumlah ?? 1)) || 1),
      alasan: String(input.alasan ?? "").trim(),
      repairRequestId:
        input.repairRequestId && Number.isFinite(input.repairRequestId)
          ? input.repairRequestId
          : null,
      status: "menunggu",
      pemohonId: actor.id,
    })
    .returning();
  return row;
}

export async function putuskanPermintaanAlat(
  actor: Actor,
  id: number,
  input: { status?: string; catatanManager?: string }
) {
  wajib(actor, "alat.proses");
  if (!Number.isFinite(id)) throw new ServiceError("ID permintaan alat tidak valid.");
  const statusBaru = String(input.status ?? "");
  const db = getDb();
  const [lama] = await db
    .select()
    .from(schema.toolRequests)
    .where(eq(schema.toolRequests.id, id))
    .limit(1);
  if (!lama) throw new ServiceError("Permintaan alat tidak ditemukan.", 404);
  if (!transisiAlatSah(lama.status, statusBaru)) {
    throw new ServiceError(
      `Status tidak bisa berubah dari "${STATUS_LABEL[lama.status] ?? lama.status}" ke "${STATUS_LABEL[statusBaru] ?? statusBaru}".`,
      409
    );
  }
  const sekarang = new Date();
  const [row] = await db
    .update(schema.toolRequests)
    .set({
      status: statusBaru,
      diputuskanOlehId: actor.id,
      diputuskanPada: sekarang,
      catatanManager:
        input.catatanManager !== undefined
          ? String(input.catatanManager).trim()
          : lama.catatanManager,
      updatedAt: sekarang,
    })
    .where(eq(schema.toolRequests.id, id))
    .returning();
  return row;
}
