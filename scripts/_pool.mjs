// Pool pg bersama untuk script db:migrate dan db:seed.
import { Pool } from "pg";

try {
  process.loadEnvFile(".env");
} catch {
  // tidak ada file .env — pakai environment yang sudah ada (mis. Vercel)
}

export function buatPool() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL belum diatur. Salin .env.example menjadi .env lalu isi nilainya.");
    process.exit(1);
  }
  const perluSsl = /sslmode=(require|verify-ca|verify-full)/.test(url) || url.includes(".neon.tech");
  return new Pool({
    connectionString: url,
    max: 2,
    connectionTimeoutMillis: 10_000,
    ...(perluSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
}
