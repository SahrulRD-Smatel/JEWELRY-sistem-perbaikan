import { NextRequest } from "next/server";
import { handle, bodyJson, pageParams } from "@/lib/http";
import { daftarPengecekan, buatPengecekan } from "@/lib/services/inspections";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return handle((actor) => daftarPengecekan(actor, {
    ...pageParams(req),
    jenis: sp.get("jenis") ?? undefined,
    q: sp.get("q") ?? undefined,
  }));
}
export async function POST(req: NextRequest) {
  const body = await bodyJson(req);
  return handle((actor) => buatPengecekan(actor, body as never), 201);
}
