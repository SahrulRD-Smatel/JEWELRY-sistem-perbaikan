export const BATAS_BARIS_EXPORT: number;
export const NAMA_BULAN: string[];
export function formatTanggalWIB(nilai: Date | string | null | undefined): string;
export function tanggalWIBSlug(nilai?: Date): string;
export type PeriodeInfo = {
  mode: "bulanan" | "tahunan" | "semua";
  bulan: number | null;
  tahun: number | null;
  mulai: Date | null;
  selesai: Date | null;
  label: string;
  slug: string;
};
export function parsePeriode(
  input?: { periode?: string; bulan?: string | number; tahun?: string | number },
  sekarang?: Date
): PeriodeInfo;
export function namaFileExport(prefix: string, periodeInfo: PeriodeInfo, format: string): string;
export function teksAmanPdf(teks: unknown): string;
export function bungkusTeks(
  teks: unknown,
  lebarMaks: number,
  ukur: (teks: string) => number
): string[];
