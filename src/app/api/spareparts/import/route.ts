import { NextRequest } from "next/server";
import { handle, bodyJson } from "@/lib/http";
import { importAlatCsv } from "@/lib/services/master";
export const dynamic = "force-dynamic";
// Import CSV data alat: admin saja (dijaga di service).
export async function POST(req: NextRequest) {
  const body = await bodyJson(req);
  return handle((actor) => importAlatCsv(actor, String(body.csv ?? "")));
}
