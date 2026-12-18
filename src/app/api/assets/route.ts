import { NextRequest } from "next/server";
import { handle, bodyJson } from "@/lib/http";
import { daftarAset, buatAset } from "@/lib/services/master";
export const dynamic = "force-dynamic";
export async function GET() { return handle((actor) => daftarAset(actor)); }
export async function POST(req: NextRequest) {
  const body = await bodyJson(req);
  return handle((actor) => buatAset(actor, body as never), 201);
}
