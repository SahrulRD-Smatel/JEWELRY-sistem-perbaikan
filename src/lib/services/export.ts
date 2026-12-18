// Service export Excel (.xlsx) & PDF untuk penjadwalan/pengecekan dan
// laporan perbaikan. Guard peran ditegakkan di sini (server), bukan UI.
//
// Aturan periode (bulanan/tahunan): data masuk periode berdasarkan tanggal
// jadwal (jadwalPada); bila tanggal jadwal kosong, memakai tanggal dibuat
// (createdAt). Batas periode memakai zona Asia/Jakarta (WIB).
import { readFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { and, asc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { boleh, ROLE_LABEL, STATUS_LABEL } from "@/lib/domain.mjs";
import {
  BATAS_BARIS_EXPORT, bungkusTeks, formatTanggalWIB, namaFileExport,
  parsePeriode, teksAmanPdf, type PeriodeInfo,
} from "@/lib/export-format.mjs";
import { ServiceError, type Actor } from "./errors";

export type HasilExport = {
  isi: Uint8Array;
  namaFile: string;
  contentType: string;
  jumlahBaris: number;
  terpotong: boolean;
};

export type PilihanExport = {
  format?: string;
  periode?: string;
  bulan?: string;
  tahun?: string;
  status?: string;
  jenis?: string;
  q?: string;
};

type Kolom = { header: string; lebarExcel: number; lebarPdf: number };
type TabelExport = {
  judul: string;
  namaSheet: string;
  meta: string[];
  kolom: Kolom[];
  baris: string[][];
  terpotong: boolean;
};

export const NAMA_PERUSAHAAN = "PT Passion Abadi Korpora";

// Logo perusahaan untuk kop PDF/Excel. Bila file tidak terbaca, export
// tetap jalan tanpa logo (nama perusahaan tetap tercantum sebagai teks).
let logoCache: Uint8Array | null | undefined;
async function bacaLogo(): Promise<Uint8Array | null> {
  if (logoCache !== undefined) return logoCache;
  for (const kandidat of [
    path.join(process.cwd(), "public", "logo-pak.jpg"),
    path.join(process.cwd(), "logo-pak.jpg"),
  ]) {
    try {
      logoCache = new Uint8Array(await readFile(kandidat));
      return logoCache;
    } catch { /* coba kandidat berikutnya */ }
  }
  logoCache = null;
  return null;
}

const CATATAN_PERIODE =
  "Periode dihitung dari tanggal jadwal; bila tanggal jadwal kosong, memakai tanggal dibuat.";
const CATATAN_KOSONG = "Tidak ada data pada periode/filter ini.";

function wajibExport(actor: Actor, aksi: string) {
  if (!boleh(actor.role, aksi)) {
    throw new ServiceError("Peran Anda tidak diizinkan melakukan aksi ini.", 403);
  }
}

function siapkan(actor: Actor, pilihan: PilihanExport) {
  const format = String(pilihan.format ?? "xlsx").toLowerCase();
  if (format !== "xlsx" && format !== "pdf") {
    throw new ServiceError("Format export harus xlsx atau pdf.");
  }
  let periode: PeriodeInfo;
  try {
    periode = parsePeriode(pilihan);
  } catch (e) {
    throw new ServiceError(e instanceof Error ? e.message : "Periode tidak valid.");
  }
  return { format, periode, diexportPada: new Date(), actor };
}

// Kondisi SQL rentang periode atas tanggal efektif coalesce(jadwal, dibuat).
function kondisiPeriode(
  periode: PeriodeInfo,
  jadwal: unknown,
  dibuat: unknown
): SQL | undefined {
  if (!periode.mulai || !periode.selesai) return undefined;
  return sql`coalesce(${jadwal}, ${dibuat}) >= ${periode.mulai.toISOString()}::timestamptz
    and coalesce(${jadwal}, ${dibuat}) < ${periode.selesai.toISOString()}::timestamptz`;
}

function metaDasar(
  ctx: ReturnType<typeof siapkan>,
  filterLabel: string,
  jumlah: number,
  terpotong: boolean
): string[] {
  const meta = [
    `Periode: ${ctx.periode.label}`,
    `Diexport: ${formatTanggalWIB(ctx.diexportPada)} oleh ${ctx.actor.nama} (${ROLE_LABEL[ctx.actor.role as keyof typeof ROLE_LABEL] ?? ctx.actor.role})`,
    `Filter: ${filterLabel}`,
    `Jumlah data: ${jumlah} baris`,
    CATATAN_PERIODE,
  ];
  if (terpotong) {
    meta.push(
      `Catatan: data melebihi batas export, hanya ${BATAS_BARIS_EXPORT} baris pertama yang ditampilkan. Persempit periode/filter untuk melihat sisanya.`
    );
  }
  return meta;
}

async function buatFile(
  ctx: ReturnType<typeof siapkan>,
  prefix: string,
  tabel: TabelExport
): Promise<HasilExport> {
  const namaFile = namaFileExport(prefix, ctx.periode, ctx.format);
  if (ctx.format === "pdf") {
    return {
      isi: await buatPdf(tabel),
      namaFile,
      contentType: "application/pdf",
      jumlahBaris: tabel.baris.length,
      terpotong: tabel.terpotong,
    };
  }
  return {
    isi: await buatExcel(tabel),
    namaFile,
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    jumlahBaris: tabel.baris.length,
    terpotong: tabel.terpotong,
  };
}

// ---------------------------------------------------------------- Excel
async function buatExcel(tabel: TabelExport): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Manajemen Perbaikan";
  wb.created = new Date();
  const ws = wb.addWorksheet(tabel.namaSheet.slice(0, 31));
  const jumlahKolom = tabel.kolom.length;
  ws.columns = tabel.kolom.map((k) => ({ width: k.lebarExcel }));

  const logo = await bacaLogo();
  const isiHitam = {
    type: "pattern" as const, pattern: "solid" as const,
    fgColor: { argb: "FF111114" },
  };
  if (logo) {
    // Ruang kop hitam untuk logo di kiri atas; teks judul mulai di bawahnya.
    for (let i = 0; i < 5; i++) {
      const r = ws.addRow([]);
      r.height = 19;
      for (let c = 1; c <= jumlahKolom; c++) r.getCell(c).fill = isiHitam;
    }
    const gambarId = wb.addImage({
      buffer: Buffer.from(logo) as never,
      extension: "jpeg",
    });
    ws.addImage(gambarId, {
      tl: { col: 0, row: 0 },
      ext: { width: 150, height: 97 },
    });
  }
  const perusahaanRow = ws.addRow([NAMA_PERUSAHAAN]);
  ws.mergeCells(perusahaanRow.number, 1, perusahaanRow.number, jumlahKolom);
  perusahaanRow.getCell(1).font = { size: 13, bold: true, color: { argb: "FFF03080" } };
  for (let c = 1; c <= jumlahKolom; c++) perusahaanRow.getCell(c).fill = isiHitam;
  perusahaanRow.height = 20;

  const judulRow = ws.addRow([tabel.judul]);
  ws.mergeCells(judulRow.number, 1, judulRow.number, jumlahKolom);
  judulRow.getCell(1).font = { size: 14, bold: true };
  judulRow.height = 22;

  for (const barisMeta of tabel.meta) {
    const r = ws.addRow([barisMeta]);
    ws.mergeCells(r.number, 1, r.number, jumlahKolom);
    r.getCell(1).font = { size: 10, color: { argb: "FF475569" } };
    r.getCell(1).alignment = { wrapText: true, vertical: "top" };
  }
  ws.addRow([]);

  const headerRow = ws.addRow(tabel.kolom.map((k) => k.header));
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1B1B20" } };
    cell.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
    cell.border = borderTipis();
  });
  headerRow.height = 28;
  ws.views = [{ state: "frozen", ySplit: headerRow.number }];
  ws.autoFilter = {
    from: { row: headerRow.number, column: 1 },
    to: { row: headerRow.number, column: jumlahKolom },
  };

  if (tabel.baris.length === 0) {
    const r = ws.addRow([CATATAN_KOSONG]);
    ws.mergeCells(r.number, 1, r.number, jumlahKolom);
    r.getCell(1).font = { italic: true, color: { argb: "FF475569" } };
  }
  for (const baris of tabel.baris) {
    const r = ws.addRow(baris);
    let maksBarisTeks = 1;
    r.eachCell((cell, col) => {
      cell.alignment = { wrapText: true, vertical: "top" };
      cell.border = borderTipis();
      const lebar = tabel.kolom[col - 1]?.lebarExcel ?? 16;
      const panjang = String(cell.value ?? "").length;
      maksBarisTeks = Math.max(maksBarisTeks, Math.ceil(panjang / Math.max(8, lebar - 1)));
    });
    r.height = Math.min(90, Math.max(18, maksBarisTeks * 15));
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

function borderTipis() {
  const sisi = { style: "thin" as const, color: { argb: "FFD9DEE3" } };
  return { top: sisi, left: sisi, bottom: sisi, right: sisi };
}

// ------------------------------------------------------------------ PDF
async function buatPdf(tabel: TabelExport): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${tabel.judul} — ${NAMA_PERUSAHAAN}`);
  doc.setCreator("Sistem Manajemen Perbaikan");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const lebarHalaman = 841.89; // A4 landscape
  const tinggiHalaman = 595.28;
  const margin = 36;
  const lebarTabel = lebarHalaman - margin * 2;
  const totalBobot = tabel.kolom.reduce((s, k) => s + k.lebarPdf, 0);
  const lebarKolom = tabel.kolom.map((k) => (k.lebarPdf / totalBobot) * lebarTabel);
  const ukuranFont = 8;
  const tinggiBarisTeks = 10;
  const padding = 4;
  const batasBawah = margin + 14; // ruang footer

  let page!: PDFPage;
  let y = 0;

  const gambarHeaderTabel = () => {
    const selHeader = tabel.kolom.map((k, i) =>
      bungkusTeks(teksAmanPdf(k.header), lebarKolom[i] - padding * 2, (t) =>
        fontBold.widthOfTextAtSize(t, ukuranFont)
      )
    );
    const tinggi = Math.max(...selHeader.map((s) => s.length)) * tinggiBarisTeks + padding * 2;
    let x = margin;
    page.drawRectangle({
      x: margin, y: y - tinggi, width: lebarTabel, height: tinggi,
      color: rgb(0.11, 0.11, 0.13),
    });
    selHeader.forEach((barisTeks, i) => {
      barisTeks.forEach((t, j) => {
        page.drawText(t, {
          x: x + padding,
          y: y - padding - ukuranFont - j * tinggiBarisTeks,
          size: ukuranFont, font: fontBold, color: rgb(1, 1, 1),
        });
      });
      x += lebarKolom[i];
    });
    y -= tinggi;
  };

  const logo = await bacaLogo();
  const gambarLogo = logo ? await doc.embedJpg(logo).catch(() => null) : null;

  const halamanBaru = (denganJudul: boolean) => {
    page = doc.addPage([lebarHalaman, tinggiHalaman]);
    y = tinggiHalaman - margin;
    if (denganJudul) {
      // Kop hitam brand: logo di pelat putih + nama perusahaan + aksen pink.
      const tinggiKop = 64;
      page.drawRectangle({
        x: margin, y: y - tinggiKop, width: lebarTabel, height: tinggiKop,
        color: rgb(0.07, 0.07, 0.08),
      });
      page.drawRectangle({
        x: margin, y: y - tinggiKop - 3, width: lebarTabel, height: 3,
        color: rgb(0.94, 0.19, 0.5),
      });
      let xTeks = margin + 16;
      if (gambarLogo) {
        const tinggiLogo = 46;
        const lebarLogo = (gambarLogo.width / gambarLogo.height) * tinggiLogo;
        page.drawRectangle({
          x: margin + 10, y: y - tinggiKop + 6,
          width: lebarLogo + 14, height: tinggiLogo + 6,
          color: rgb(1, 1, 1),
        });
        page.drawImage(gambarLogo, {
          x: margin + 17, y: y - tinggiKop + 9, width: lebarLogo, height: tinggiLogo,
        });
        xTeks = margin + lebarLogo + 40;
      }
      page.drawText(NAMA_PERUSAHAAN.toUpperCase(), {
        x: xTeks, y: y - 28, size: 15, font: fontBold, color: rgb(1, 1, 1),
      });
      page.drawText("Sistem Manajemen Perbaikan", {
        x: xTeks, y: y - 46, size: 11, font, color: rgb(0.94, 0.45, 0.65),
      });
      y -= tinggiKop + 16;
      page.drawText(teksAmanPdf(tabel.judul), {
        x: margin, y: y - 15, size: 14, font: fontBold, color: rgb(0.1, 0.13, 0.18),
      });
      y -= 24;
      for (const barisMeta of tabel.meta) {
        for (const t of bungkusTeks(teksAmanPdf(barisMeta), lebarTabel, (s) =>
          font.widthOfTextAtSize(s, 9)
        )) {
          page.drawText(t, {
            x: margin, y: y - 9, size: 9, font, color: rgb(0.28, 0.33, 0.41),
          });
          y -= 12;
        }
      }
      y -= 6;
    }
    gambarHeaderTabel();
  };

  halamanBaru(true);

  if (tabel.baris.length === 0) {
    const tinggi = tinggiBarisTeks + padding * 2;
    page.drawRectangle({
      x: margin, y: y - tinggi, width: lebarTabel, height: tinggi,
      borderColor: rgb(0.85, 0.87, 0.89), borderWidth: 0.5,
    });
    page.drawText(CATATAN_KOSONG, {
      x: margin + padding, y: y - padding - ukuranFont,
      size: ukuranFont, font, color: rgb(0.28, 0.33, 0.41),
    });
    y -= tinggi;
  }

  for (const baris of tabel.baris) {
    const sel = baris.map((nilai, i) => {
      const terpotong = bungkusTeks(teksAmanPdf(nilai), lebarKolom[i] - padding * 2, (t) =>
        font.widthOfTextAtSize(t, ukuranFont)
      );
      return terpotong.length > 15
        ? [...terpotong.slice(0, 15), "..."]
        : terpotong;
    });
    const tinggi = Math.max(...sel.map((s) => s.length)) * tinggiBarisTeks + padding * 2;
    if (y - tinggi < batasBawah) halamanBaru(false);
    let x = margin;
    sel.forEach((barisTeks, i) => {
      page.drawRectangle({
        x, y: y - tinggi, width: lebarKolom[i], height: tinggi,
        borderColor: rgb(0.85, 0.87, 0.89), borderWidth: 0.5,
      });
      barisTeks.forEach((t, j) => {
        page.drawText(t, {
          x: x + padding,
          y: y - padding - ukuranFont - j * tinggiBarisTeks,
          size: ukuranFont, font, color: rgb(0.1, 0.13, 0.18),
        });
      });
      x += lebarKolom[i];
    });
    y -= tinggi;
  }

  const halaman = doc.getPages();
  halaman.forEach((p, i) => {
    const teks = `Halaman ${i + 1} dari ${halaman.length}`;
    p.drawText(teks, {
      x: lebarHalaman - margin - font.widthOfTextAtSize(teks, 8),
      y: margin - 6, size: 8, font, color: rgb(0.28, 0.33, 0.41),
    });
  });

  return doc.save();
}

// ------------------------------------------------- Export pengecekan/jadwal
export async function exportPengecekan(
  actor: Actor,
  pilihan: PilihanExport
): Promise<HasilExport> {
  wajibExport(actor, "pengecekan.export");
  const ctx = siapkan(actor, pilihan);
  const db = getDb();
  const kondisi: (SQL | undefined)[] = [
    kondisiPeriode(ctx.periode, schema.inspections.jadwalPada, schema.inspections.createdAt),
  ];
  const jenis = pilihan.jenis === "pengecekan" || pilihan.jenis === "penjadwalan"
    ? pilihan.jenis : undefined;
  if (jenis) kondisi.push(eq(schema.inspections.jenis, jenis));
  const q = String(pilihan.q ?? "").trim();
  if (q) {
    kondisi.push(or(
      ilike(schema.inspections.catatan, `%${q}%`),
      ilike(schema.repairRequests.judul, `%${q}%`),
      ilike(schema.assets.nama, `%${q}%`)
    ));
  }
  const where = and(...kondisi.filter(Boolean));

  const rows = await db
    .select({
      id: schema.inspections.id,
      jenis: schema.inspections.jenis,
      laporanJudul: schema.repairRequests.judul,
      assetNama: schema.assets.nama,
      petugasNama: schema.users.nama,
      catatan: schema.inspections.catatan,
      jadwalPada: schema.inspections.jadwalPada,
      createdAt: schema.inspections.createdAt,
    })
    .from(schema.inspections)
    .leftJoin(schema.repairRequests, eq(schema.inspections.repairRequestId, schema.repairRequests.id))
    .leftJoin(schema.assets, eq(schema.inspections.assetId, schema.assets.id))
    .leftJoin(schema.users, eq(schema.inspections.petugasId, schema.users.id))
    .where(where)
    .orderBy(
      asc(sql`coalesce(${schema.inspections.jadwalPada}, ${schema.inspections.createdAt})`),
      asc(schema.inspections.id)
    )
    .limit(BATAS_BARIS_EXPORT + 1);

  const terpotong = rows.length > BATAS_BARIS_EXPORT;
  const data = rows.slice(0, BATAS_BARIS_EXPORT);
  const filterLabel = [
    jenis ? `jenis ${jenis}` : "semua jenis",
    q ? `pencarian "${q}"` : "tanpa pencarian",
  ].join(", ");

  return buatFile(ctx, "penjadwalan", {
    judul: `Penjadwalan & Pengecekan — ${ctx.periode.label}`,
    namaSheet: "Penjadwalan",
    meta: metaDasar(ctx, filterLabel, data.length, terpotong),
    kolom: [
      { header: "No", lebarExcel: 6, lebarPdf: 0.5 },
      { header: "Jenis", lebarExcel: 15, lebarPdf: 1.1 },
      { header: "Tanggal Dibuat", lebarExcel: 19, lebarPdf: 1.4 },
      { header: "Jadwal", lebarExcel: 19, lebarPdf: 1.4 },
      { header: "Petugas", lebarExcel: 20, lebarPdf: 1.5 },
      { header: "Laporan Terkait", lebarExcel: 30, lebarPdf: 2.2 },
      { header: "Aset", lebarExcel: 24, lebarPdf: 1.8 },
      { header: "Catatan", lebarExcel: 52, lebarPdf: 3.6 },
    ],
    baris: data.map((r, i) => [
      String(i + 1),
      r.jenis === "penjadwalan" ? "Penjadwalan" : "Pengecekan",
      formatTanggalWIB(r.createdAt),
      formatTanggalWIB(r.jadwalPada),
      r.petugasNama ?? "-",
      r.laporanJudul ?? "-",
      r.assetNama ?? "-",
      r.catatan || "-",
    ]),
    terpotong,
  });
}

// ---------------------------------------------------- Export laporan perbaikan
export async function exportLaporan(
  actor: Actor,
  pilihan: PilihanExport
): Promise<HasilExport> {
  wajibExport(actor, "laporan.export");
  const ctx = siapkan(actor, pilihan);
  const db = getDb();
  const kondisi: (SQL | undefined)[] = [
    kondisiPeriode(ctx.periode, schema.repairRequests.jadwalPada, schema.repairRequests.createdAt),
  ];
  const status = pilihan.status && STATUS_LABEL[pilihan.status] ? pilihan.status : undefined;
  if (status) kondisi.push(eq(schema.repairRequests.status, status));
  const q = String(pilihan.q ?? "").trim();
  if (q) kondisi.push(ilike(schema.repairRequests.judul, `%${q}%`));
  const where = and(...kondisi.filter(Boolean));

  const rows = await db
    .select({
      id: schema.repairRequests.id,
      judul: schema.repairRequests.judul,
      deskripsi: schema.repairRequests.deskripsi,
      assetNama: schema.assets.nama,
      lokasi: schema.repairRequests.lokasi,
      prioritas: schema.repairRequests.prioritas,
      status: schema.repairRequests.status,
      pelaporNama: schema.users.nama,
      catatanPetugas: schema.repairRequests.catatanPetugas,
      jadwalPada: schema.repairRequests.jadwalPada,
      selesaiPada: schema.repairRequests.selesaiPada,
      createdAt: schema.repairRequests.createdAt,
    })
    .from(schema.repairRequests)
    .leftJoin(schema.assets, eq(schema.repairRequests.assetId, schema.assets.id))
    .leftJoin(schema.users, eq(schema.repairRequests.pelaporId, schema.users.id))
    .where(where)
    .orderBy(
      asc(sql`coalesce(${schema.repairRequests.jadwalPada}, ${schema.repairRequests.createdAt})`),
      asc(schema.repairRequests.id)
    )
    .limit(BATAS_BARIS_EXPORT + 1);

  const terpotong = rows.length > BATAS_BARIS_EXPORT;
  const data = rows.slice(0, BATAS_BARIS_EXPORT);
  const filterLabel = [
    status ? `status ${STATUS_LABEL[status]}` : "semua status",
    q ? `pencarian "${q}"` : "tanpa pencarian",
  ].join(", ");

  return buatFile(ctx, "laporan-perbaikan", {
    judul: `Laporan Perbaikan — ${ctx.periode.label}`,
    namaSheet: "Laporan Perbaikan",
    meta: metaDasar(ctx, filterLabel, data.length, terpotong),
    kolom: [
      { header: "No", lebarExcel: 6, lebarPdf: 0.5 },
      { header: "Judul Laporan", lebarExcel: 38, lebarPdf: 2.8 },
      { header: "Aset / Lokasi", lebarExcel: 24, lebarPdf: 1.8 },
      { header: "Prioritas", lebarExcel: 12, lebarPdf: 0.9 },
      { header: "Status", lebarExcel: 14, lebarPdf: 1.1 },
      { header: "Pelapor", lebarExcel: 20, lebarPdf: 1.5 },
      { header: "Jadwal", lebarExcel: 19, lebarPdf: 1.4 },
      { header: "Catatan Petugas", lebarExcel: 34, lebarPdf: 2.4 },
      { header: "Tanggal Dibuat", lebarExcel: 19, lebarPdf: 1.4 },
      { header: "Selesai", lebarExcel: 19, lebarPdf: 1.4 },
    ],
    baris: data.map((r, i) => [
      String(i + 1),
      r.deskripsi ? `${r.judul} — ${r.deskripsi}` : r.judul,
      r.assetNama ?? (r.lokasi || "-"),
      r.prioritas,
      STATUS_LABEL[r.status] ?? r.status,
      r.pelaporNama ?? "-",
      formatTanggalWIB(r.jadwalPada),
      r.catatanPetugas || "-",
      formatTanggalWIB(r.createdAt),
      formatTanggalWIB(r.selesaiPada),
    ]),
    terpotong,
  });
}

