import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { buatSesi, verifyPassword, jsonError } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password) return jsonError("Email dan password wajib diisi.");

  const db = getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!user || !user.aktif || !verifyPassword(password, user.passwordHash)) {
    return jsonError("Email atau password salah.", 401);
  }
  await buatSesi({ id: user.id, nama: user.nama, email: user.email, role: user.role });
  return NextResponse.json({ id: user.id, nama: user.nama, email: user.email, role: user.role });
}
