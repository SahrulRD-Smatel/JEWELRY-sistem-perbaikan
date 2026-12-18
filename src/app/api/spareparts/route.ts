import { NextRequest } from "next/server";
import { handle, bodyJson } from "@/lib/http";
import { daftarAlat, buatAlat } from "@/lib/services/master";
export const dynamic = "force-dynamic";
export async function GET() { return handle((actor) => daftarAlat(actor)); }
export async function POST(req: NextRequest) {
  const body = await bodyJson(req);
  return handle((actor) => buatAlat(actor, body as never), 201);
}
