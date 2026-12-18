// Helper murni untuk export Excel/PDF: format tanggal WIB, periode
// bulanan/tahunan, nama file, sanitasi teks PDF, dan pembungkusan teks.
// Diuji di tests/export.test.mjs. Zona waktu acuan: Asia/Jakarta (UTC+7,
// tanpa DST) supaya batas bulan/tahun tidak geser.

export const BATAS_BARIS_EXPORT = 5000;

export const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const OFFSET_WIB_MS = 7 * 60 * 60 * 1000;

function pad2(n) {
  return String(n).padStart(2, "0");
}

// "18/12/2026 09:30 WIB" dari Date/ISO; kosong -> "-".
export function formatTanggalWIB(nilai) {
  if (!nilai) return "-";
  const d = nilai instanceof Date ? nilai : new Date(nilai);
  if (Number.isNaN(d.getTime())) return "-";
  const wib = new Date(d.getTime() + OFFSET_WIB_MS);
  return (
    `${pad2(wib.getUTCDate())}/${pad2(wib.getUTCMonth() + 1)}/${wib.getUTCFullYear()} ` +
    `${pad2(wib.getUTCHours())}:${pad2(wib.getUTCMinutes())} WIB`
  );
}

// Tanggal WIB hari ini sebagai "2026-12-18" (untuk nama file mode Semua).
export function tanggalWIBSlug(nilai = new Date()) {
  const wib = new Date(nilai.getTime() + OFFSET_WIB_MS);
  return `${wib.getUTCFullYear()}-${pad2(wib.getUTCMonth() + 1)}-${pad2(wib.getUTCDate())}`;
}

// Parse pilihan periode dari query/UI.
// mode: "bulanan" (butuh bulan 1-12 + tahun), "tahunan" (tahun), "semua".
// Mengembalikan { mode, bulan, tahun, mulai, selesai, label, slug }
// mulai/selesai = Date batas [mulai, selesai) dalam UTC yang setara dengan
// awal bulan/tahun pukul 00:00 WIB. Untuk "semua" keduanya null.
// Melempar Error berbahasa Indonesia bila pilihan tidak valid.
export function parsePeriode({ periode, bulan, tahun } = {}, sekarang = new Date()) {
  const mode = String(periode ?? "semua").toLowerCase();
  const wibSekarang = new Date(sekarang.getTime() + OFFSET_WIB_MS);
  if (mode === "semua") {
    return {
      mode, bulan: null, tahun: null, mulai: null, selesai: null,
      label: "Semua periode", slug: `semua-${tanggalWIBSlug(sekarang)}`,
    };
  }
  const thn = Number(tahun ?? wibSekarang.getUTCFullYear());
  if (!Number.isInteger(thn) || thn < 2000 || thn > 2100) {
    throw new Error("Tahun periode tidak valid.");
  }
  if (mode === "tahunan") {
    return {
      mode, bulan: null, tahun: thn,
      mulai: new Date(Date.UTC(thn, 0, 1) - OFFSET_WIB_MS),
      selesai: new Date(Date.UTC(thn + 1, 0, 1) - OFFSET_WIB_MS),
      label: `Tahun ${thn}`, slug: String(thn),
    };
  }
  if (mode === "bulanan") {
    const bln = Number(bulan ?? wibSekarang.getUTCMonth() + 1);
    if (!Number.isInteger(bln) || bln < 1 || bln > 12) {
      throw new Error("Bulan periode tidak valid (1-12).");
    }
    return {
      mode, bulan: bln, tahun: thn,
      mulai: new Date(Date.UTC(thn, bln - 1, 1) - OFFSET_WIB_MS),
      selesai: new Date(Date.UTC(thn, bln, 1) - OFFSET_WIB_MS),
      label: `${NAMA_BULAN[bln - 1]} ${thn}`,
      slug: `${NAMA_BULAN[bln - 1].toLowerCase()}-${thn}`,
    };
  }
  throw new Error("Periode harus bulanan, tahunan, atau semua.");
}

export function namaFileExport(prefix, periodeInfo, format) {
  const ext = format === "pdf" ? "pdf" : "xlsx";
  return `${prefix}-${periodeInfo.slug}.${ext}`;
}

// Font standar PDF (Helvetica/WinAnsi) tidak bisa semua Unicode.
// Pertahankan karakter Latin-1 + tanda baca umum, sisanya jadi "?".
const PETA_AMAN = {
  "–": "-", "—": "-", "‘": "'", "’": "'",
  "“": '"', "”": '"', "•": "-", "…": "...", " ": " ",
};
export function teksAmanPdf(teks) {
  return String(teks ?? "")
    .replace(/[–—‘’“”•… ]/g, (c) => PETA_AMAN[c] ?? c)
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/gu, "?");
}

// Bungkus teks jadi baris-baris yang muat lebar tertentu.
// ukur(teks) mengembalikan lebar teks; kata yang lebih panjang dari
// lebar maksimum dipotong paksa per karakter.
export function bungkusTeks(teks, lebarMaks, ukur) {
  const bersih = String(teks ?? "").replace(/\s+/g, " ").trim();
  if (!bersih) return [""];
  const baris = [];
  let kini = "";
  const dorong = () => { if (kini) { baris.push(kini); kini = ""; } };
  for (const kata of bersih.split(" ")) {
    let sisa = kata;
    while (ukur(sisa) > lebarMaks && sisa.length > 1) {
      dorong();
      let potong = sisa.length - 1;
      while (potong > 1 && ukur(sisa.slice(0, potong)) > lebarMaks) potong--;
      baris.push(sisa.slice(0, potong));
      sisa = sisa.slice(potong);
    }
    if (!kini) kini = sisa;
    else if (ukur(`${kini} ${sisa}`) <= lebarMaks) kini = `${kini} ${sisa}`;
    else { dorong(); kini = sisa; }
  }
  dorong();
  return baris.length ? baris : [""];
}
