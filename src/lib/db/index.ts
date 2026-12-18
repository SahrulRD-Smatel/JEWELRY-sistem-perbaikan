import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type Db = NodePgDatabase<typeof schema>;
const globalForDb = globalThis as unknown as { perbaikanPool?: Pool; perbaikanDb?: Db };

function perluSsl(url: string): boolean {
  return /sslmode=(require|verify-ca|verify-full)/.test(url) || url.includes(".neon.tech");
}

export function getDb(): Db {
  if (globalForDb.perbaikanDb) return globalForDb.perbaikanDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diatur di server.");
  const pool =
    globalForDb.perbaikanPool ??
    new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      ...(perluSsl(url) ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  globalForDb.perbaikanPool = pool;
  const db = drizzle(pool, { schema });
  globalForDb.perbaikanDb = db;
  return db;
}

export { schema };
