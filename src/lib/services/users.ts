// Service kelola pengguna (admin).
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { boleh, ROLES } from "@/lib/domain.mjs";
import { ServiceError, type Actor } from "./errors";

function wajibAdmin(actor: Actor) {
  if (!boleh(actor.role, "pengguna.kelola")) {
    throw new ServiceError("Peran Anda tidak diizinkan melakukan aksi ini.", 403);
  }
}

const kolomPublik = {
  id: schema.users.id,
  nama: schema.users.nama,
  email: schema.users.email,
  role: schema.users.role,
  aktif: schema.users.aktif,
  createdAt: schema.users.createdAt,
};

export async function daftarPengguna(actor: Actor) {
  wajibAdmin(actor);
  const db = getDb();
  return db.select(kolomPublik).from(schema.users).orderBy(asc(schema.users.id));
}

export async function buatPengguna(
  actor: Actor,
  input: { nama?: string; email?: string; password?: string; role?: string }
) {
  wajibAdmin(actor);
  const nama = String(input.nama ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const password = String(input.password ?? "");
  const role = (ROLES as string[]).includes(input.role ?? "") ? input.role! : "karyawan";
  if (!nama || !email || password.length < 6) {
    throw new ServiceError("Nama, email, dan password (minimal 6 karakter) wajib diisi.");
  }
  const db = getDb();
  try {
    const [row] = await db
      .insert(schema.users)
      .values({ nama, email, passwordHash: hashPassword(password), role })
      .returning(kolomPublik);
    return row;
  } catch {
    throw new ServiceError("Email sudah terdaftar.", 409);
  }
}

export async function ubahPengguna(
  actor: Actor,
  id: number,
  input: { nama?: string; role?: string; aktif?: boolean; password?: string }
) {
  wajibAdmin(actor);
  if (!Number.isFinite(id)) throw new ServiceError("ID pengguna tidak valid.");
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.nama !== undefined) patch.nama = String(input.nama).trim();
  if (input.role !== undefined) {
    if (!(ROLES as string[]).includes(input.role)) throw new ServiceError("Peran tidak dikenal.");
    patch.role = input.role;
  }
  if (input.aktif !== undefined) patch.aktif = Boolean(input.aktif);
  if (input.password) {
    if (String(input.password).length < 6) {
      throw new ServiceError("Password minimal 6 karakter.");
    }
    patch.passwordHash = hashPassword(String(input.password));
  }
  if (id === actor.id && (patch.aktif === false || (patch.role && patch.role !== "admin"))) {
    throw new ServiceError("Tidak bisa menonaktifkan atau menurunkan peran akun sendiri.", 409);
  }
  const db = getDb();
  const [row] = await db
    .update(schema.users)
    .set(patch)
    .where(eq(schema.users.id, id))
    .returning(kolomPublik);
  if (!row) throw new ServiceError("Pengguna tidak ditemukan.", 404);
  return row;
}

export async function hapusPengguna(actor: Actor, id: number) {
  wajibAdmin(actor);
  if (!Number.isFinite(id)) throw new ServiceError("ID pengguna tidak valid.");
  if (id === actor.id) throw new ServiceError("Tidak bisa menghapus akun sendiri.", 409);
  const db = getDb();
  try {
    const [row] = await db
      .delete(schema.users)
      .where(eq(schema.users.id, id))
      .returning({ id: schema.users.id });
    if (!row) throw new ServiceError("Pengguna tidak ditemukan.", 404);
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) throw e;
    throw new ServiceError(
      "Pengguna ini sudah punya riwayat laporan/permintaan, nonaktifkan saja (aktif = false).",
      409
    );
  }
}
