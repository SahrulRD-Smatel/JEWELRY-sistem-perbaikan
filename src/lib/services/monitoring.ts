// Service monitoring perbaikan (manager, admin juga).
// Agregasi dilakukan di database (GROUP BY), bukan menarik semua baris ke memori,
// supaya tetap ringan saat data membesar.
import { count, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { boleh, STATUS_ALAT, STATUS_LAPORAN } from "@/lib/domain.mjs";
import { ServiceError, type Actor } from "./errors";

export async function statistikMonitoring(actor: Actor) {
  if (!boleh(actor.role, "monitoring.lihat")) {
    throw new ServiceError("Peran Anda tidak diizinkan melakukan aksi ini.", 403);
  }
  const db = getDb();
  const laporan = await db
    .select({ status: schema.repairRequests.status, jumlah: count() })
    .from(schema.repairRequests)
    .groupBy(schema.repairRequests.status);
  const alat = await db
    .select({ status: schema.toolRequests.status, jumlah: count() })
    .from(schema.toolRequests)
    .groupBy(schema.toolRequests.status);
  const [darurat] = await db
    .select({ jumlah: count() })
    .from(schema.repairRequests)
    .where(
      sql`${schema.repairRequests.prioritas} = 'darurat' AND ${schema.repairRequests.status} NOT IN ('selesai','ditolak')`
    );

  const peta = (rows: { status: string; jumlah: number }[], daftar: string[]) =>
    Object.fromEntries(daftar.map((s) => [s, rows.find((r) => r.status === s)?.jumlah ?? 0]));

  return {
    totalLaporan: laporan.reduce((a, r) => a + r.jumlah, 0),
    laporanPerStatus: peta(laporan, STATUS_LAPORAN),
    laporanDaruratAktif: darurat?.jumlah ?? 0,
    totalPermintaanAlat: alat.reduce((a, r) => a + r.jumlah, 0),
    alatPerStatus: peta(alat, STATUS_ALAT),
  };
}
