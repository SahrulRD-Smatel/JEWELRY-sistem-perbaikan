// Service laporan perbaikan — seluruh logika bisnis di sini, bukan di API route.
// API route hanya: ambil sesi -> panggil service -> kembalikan JSON.
// Kelak backend diekstrak ke NestJS/Express, service ini tinggal dipindah.
import { and, count, desc, eq, ilike } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { boleh, PRIORITAS, STATUS_LABEL, transisiLaporanSah } from "@/lib/domain.mjs";
import { ServiceError, normalisasiPage, buatPaged, type Actor, type PageParams } from "./errors";

function wajib(actor: Actor, aksi: string) {
  if (!boleh(actor.role, aksi)) {
    throw new ServiceError("Peran Anda tidak diizinkan melakukan aksi ini.", 403);
  }
}

export async function daftarLaporan(
  actor: Actor,
  params: PageParams & { status?: string; q?: string } = {}
) {
  const { page, limit, offset } = normalisasiPage(params);
  const db = getDb();
  const kondisi = [];
  // Karyawan hanya laporannya sendiri; manager/petugas/admin semua.
  if (!boleh(actor.role, "laporan.lihat-semua")) {
    kondisi.push(eq(schema.repairRequests.pelaporId, actor.id));
  }
  if (params.status) kondisi.push(eq(schema.repairRequests.status, params.status));
  if (params.q) kondisi.push(ilike(schema.repairRequests.judul, `%${params.q}%`));
  const where = kondisi.length ? and(...kondisi) : undefined;

  const [totalRow] = await db
    .select({ total: count() })
    .from(schema.repairRequests)
    .where(where);
  const data = await db
    .select({
      id: schema.repairRequests.id,
      judul: schema.repairRequests.judul,
      deskripsi: schema.repairRequests.deskripsi,
      assetId: schema.repairRequests.assetId,
      assetNama: schema.assets.nama,
      lokasi: schema.repairRequests.lokasi,
      prioritas: schema.repairRequests.prioritas,
      status: schema.repairRequests.status,
      pelaporId: schema.repairRequests.pelaporId,
      pelaporNama: schema.users.nama,
      diprosesOlehId: schema.repairRequests.diprosesOlehId,
      diprosesPada: schema.repairRequests.diprosesPada,
      catatanPetugas: schema.repairRequests.catatanPetugas,
      jadwalPada: schema.repairRequests.jadwalPada,
      selesaiPada: schema.repairRequests.selesaiPada,
      createdAt: schema.repairRequests.createdAt,
    })
    .from(schema.repairRequests)
    .leftJoin(schema.assets, eq(schema.repairRequests.assetId, schema.assets.id))
    .leftJoin(schema.users, eq(schema.repairRequests.pelaporId, schema.users.id))
    .where(where)
    .orderBy(desc(schema.repairRequests.createdAt))
    .limit(limit)
    .offset(offset);
  return buatPaged(data, totalRow?.total ?? 0, page, limit);
}

export async function buatLaporan(
  actor: Actor,
  input: { judul?: string; deskripsi?: string; assetId?: number | null; lokasi?: string; prioritas?: string }
) {
  wajib(actor, "laporan.buat");
  const judul = String(input.judul ?? "").trim();
  if (!judul) throw new ServiceError("Judul laporan wajib diisi.");
  const db = getDb();
  const [row] = await db
    .insert(schema.repairRequests)
    .values({
      judul,
      deskripsi: String(input.deskripsi ?? "").trim(),
      assetId: input.assetId && Number.isFinite(input.assetId) ? input.assetId : null,
      lokasi: String(input.lokasi ?? "").trim(),
      prioritas: PRIORITAS.includes(input.prioritas ?? "") ? input.prioritas! : "sedang",
      status: "menunggu",
      pelaporId: actor.id,
    })
    .returning();
  return row;
}

export async function prosesLaporan(
  actor: Actor,
  id: number,
  input: { status?: string; catatanPetugas?: string; jadwalPada?: string | null }
) {
  wajib(actor, "laporan.proses");
  if (!Number.isFinite(id)) throw new ServiceError("ID laporan tidak valid.");
  const statusBaru = String(input.status ?? "");
  const db = getDb();
  const [lama] = await db
    .select()
    .from(schema.repairRequests)
    .where(eq(schema.repairRequests.id, id))
    .limit(1);
  if (!lama) throw new ServiceError("Laporan tidak ditemukan.", 404);
  if (!transisiLaporanSah(lama.status, statusBaru)) {
    throw new ServiceError(
      `Status tidak bisa berubah dari "${STATUS_LABEL[lama.status] ?? lama.status}" ke "${STATUS_LABEL[statusBaru] ?? statusBaru}".`,
      409
    );
  }
  const sekarang = new Date();
  const jadwal = input.jadwalPada ? new Date(input.jadwalPada) : null;
  const [row] = await db
    .update(schema.repairRequests)
    .set({
      status: statusBaru,
      diprosesOlehId: actor.id,
      diprosesPada: sekarang,
      catatanPetugas:
        input.catatanPetugas !== undefined
          ? String(input.catatanPetugas).trim()
          : lama.catatanPetugas,
      jadwalPada: jadwal && !Number.isNaN(jadwal.getTime()) ? jadwal : lama.jadwalPada,
      selesaiPada: statusBaru === "selesai" ? sekarang : lama.selesaiPada,
      updatedAt: sekarang,
    })
    .where(eq(schema.repairRequests.id, id))
    .returning();
  return row;
}
