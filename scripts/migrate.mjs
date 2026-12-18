// Menjalankan migrasi SQL di folder drizzle/ (hasil `npm run db:generate`).
// Idempoten: file yang sudah diterapkan dicatat di __perbaikan_migrations.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buatPool } from "./_pool.mjs";

const folderDrizzle = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "drizzle");
const pool = buatPool();
const client = await pool.connect();

try {
  await client.query(
    `CREATE TABLE IF NOT EXISTS "__perbaikan_migrations" (
       "name" text PRIMARY KEY,
       "applied_at" timestamptz NOT NULL DEFAULT now()
     )`
  );
  const { rows: sudah } = await client.query(`SELECT "name" FROM "__perbaikan_migrations"`);
  const sudahDiterapkan = new Set(sudah.map((r) => r.name));

  const files = (await readdir(folderDrizzle)).filter((f) => f.endsWith(".sql")).sort();
  if (files.length === 0) console.log("Tidak ada file migrasi .sql di folder drizzle/.");
  for (const file of files) {
    if (sudahDiterapkan.has(file)) {
      console.log("lewati (sudah diterapkan):", file);
      continue;
    }
    const sql = await readFile(path.join(folderDrizzle, file), "utf8");
    const statements = sql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
    await client.query("BEGIN");
    try {
      for (const statement of statements) await client.query(statement);
      await client.query(`INSERT INTO "__perbaikan_migrations" ("name") VALUES ($1)`, [file]);
      await client.query("COMMIT");
      console.log("diterapkan:", file);
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    }
  }
  console.log("Migrasi selesai.");
} finally {
  client.release();
  await pool.end();
}
