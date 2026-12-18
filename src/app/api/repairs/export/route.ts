import { NextRequest } from "next/server";
import { handleFile, exportParams } from "@/lib/http";
import { exportLaporan } from "@/lib/services/export";

export const dynamic = "force-dynamic";
// GET /api/repairs/export?format=xlsx|pdf&periode=bulanan|tahunan|semua
//     &bulan=1-12&tahun=2026&status=...&q=...
export async function GET(req: NextRequest) {
  return handleFile((actor) => exportLaporan(actor, exportParams(req)));
}
