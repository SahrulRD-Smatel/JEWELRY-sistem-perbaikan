import { NextResponse } from "next/server";
import { hapusSesi } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  await hapusSesi();
  return NextResponse.json({ ok: true });
}
