import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { boleh } from "./domain.mjs";

// ---------- Password (scrypt) ----------
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const expected = Buffer.from(parts[2], "hex");
  const actual = scryptSync(password, parts[1], 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// ---------- Session cookie bertanda tangan HMAC ----------
export type SessionUser = { id: number; nama: string; email: string; role: string };

const COOKIE = "sesi_perbaikan";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET belum diatur di server.");
  }
  return "rahasia-dev-lokal-jangan-dipakai-produksi";
}

function sign(payloadB64: string): string {
  return createHmac("sha256", secret()).update(payloadB64).digest("base64url");
}

export async function buatSesi(user: SessionUser): Promise<void> {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + MAX_AGE * 1000 })
  ).toString("base64url");
  const value = `${payload}.${sign(payload)}`;
  const jar = await cookies();
  jar.set(COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function hapusSesi(): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function userSesi(): Promise<SessionUser | null> {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (!value) return null;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.exp || data.exp < Date.now()) return null;
    return { id: data.id, nama: data.nama, email: data.email, role: data.role };
  } catch {
    return null;
  }
}

// ---------- Guard untuk API routes ----------
// Mengembalikan { user } bila lolos, atau { response } berisi 401/403.
export async function guard(
  aksi?: string
): Promise<{ user: SessionUser; response?: undefined } | { user?: undefined; response: NextResponse }> {
  const user = await userSesi();
  if (!user) {
    return { response: NextResponse.json({ error: "Belum login." }, { status: 401 }) };
  }
  if (aksi && !boleh(user.role, aksi)) {
    return {
      response: NextResponse.json(
        { error: "Peran Anda tidak diizinkan melakukan aksi ini." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}
