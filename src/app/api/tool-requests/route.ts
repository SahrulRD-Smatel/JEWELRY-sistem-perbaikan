import { NextRequest } from "next/server";
import { handle, bodyJson, pageParams } from "@/lib/http";
import { daftarPermintaanAlat, buatPermintaanAlat } from "@/lib/services/tool-requests";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  return handle((actor) => daftarPermintaanAlat(actor, pageParams(req)));
}
export async function POST(req: NextRequest) {
  const body = await bodyJson(req);
  return handle((actor) => buatPermintaanAlat(actor, body as never), 201);
}
