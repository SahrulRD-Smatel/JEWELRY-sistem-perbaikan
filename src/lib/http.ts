import { NextRequest, NextResponse } from "next/server";
import { userSesi } from "@/lib/auth";
import { ServiceError, type Actor } from "@/lib/services/errors";

// Lapisan HTTP tipis: ambil aktor dari sesi, jalankan service, terjemahkan error.
// Logika bisnis & izin peran ada di src/lib/services/*, bukan di sini.
export async function handle<T>(
  fn: (actor: Actor) => Promise<T>,
  status = 200
): Promise<NextResponse> {
  const actor = await userSesi();
  if (!actor) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  try {
    const data = await fn(actor);
    return NextResponse.json(data, { status });
  } catch (e) {
    if (e instanceof ServiceError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error(e);
    return NextResponse.json({ error: "Terjadi kesalahan di server." }, { status: 500 });
  }
}

// Sama seperti handle(), tapi hasilnya file unduhan (export Excel/PDF).
export async function handleFile(
  fn: (actor: Actor) => Promise<{
    isi: Uint8Array; namaFile: string; contentType: string;
  }>
): Promise<NextResponse> {
  const actor = await userSesi();
  if (!actor) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  try {
    const file = await fn(actor);
    return new NextResponse(Buffer.from(file.isi), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${file.namaFile}"`,
        "Content-Length": String(file.isi.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ServiceError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error(e);
    return NextResponse.json({ error: "Terjadi kesalahan di server." }, { status: 500 });
  }
}

export function exportParams(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return {
    format: sp.get("format") ?? undefined,
    periode: sp.get("periode") ?? undefined,
    bulan: sp.get("bulan") ?? undefined,
    tahun: sp.get("tahun") ?? undefined,
    status: sp.get("status") ?? undefined,
    jenis: sp.get("jenis") ?? undefined,
    q: sp.get("q") ?? undefined,
  };
}

export async function bodyJson(req: NextRequest): Promise<Record<string, unknown>> {
  return (await req.json().catch(() => ({}))) as Record<string, unknown>;
}

export function pageParams(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return {
    page: Number(sp.get("page") ?? 1),
    limit: Number(sp.get("limit") ?? 20),
    status: sp.get("status") ?? undefined,
    q: sp.get("q") ?? undefined,
  };
}
