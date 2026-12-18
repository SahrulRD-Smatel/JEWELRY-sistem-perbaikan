import { NextRequest } from "next/server";
import { handle, bodyJson } from "@/lib/http";
import { daftarPengguna, buatPengguna } from "@/lib/services/users";
export const dynamic = "force-dynamic";
export async function GET() { return handle((actor) => daftarPengguna(actor)); }
export async function POST(req: NextRequest) {
  const body = await bodyJson(req);
  return handle((actor) => buatPengguna(actor, body as never), 201);
}
