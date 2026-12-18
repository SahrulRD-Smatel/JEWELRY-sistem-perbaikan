import { NextRequest } from "next/server";
import { handleFile, exportParams } from "@/lib/http";
import { exportPengecekan } from "@/lib/services/export";

export const dynamic = "force-dynamic";
// GET /api/inspections/export?format=xlsx|pdf&periode=bulanan|tahunan|semua
//     &bulan=1-12&tahun=2026&jenis=pengecekan|penjadwalan&q=...
export async function GET(req: NextRequest) {
  return handleFile((actor) => exportPengecekan(actor, exportParams(req)));
}
