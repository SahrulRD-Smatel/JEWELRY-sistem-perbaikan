import { NextRequest } from "next/server";
import { handle, bodyJson, pageParams } from "@/lib/http";
import { daftarLaporan, buatLaporan } from "@/lib/services/repairs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  return handle((actor) => daftarLaporan(actor, pageParams(req)));
}
export async function POST(req: NextRequest) {
  const body = await bodyJson(req);
  return handle((actor) => buatLaporan(actor, body as never), 201);
}
