import { NextResponse } from "next/server";
import { userSesi } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await userSesi();
  if (!user) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  return NextResponse.json(user);
}
