export const KOLOM_ALAT: string[];
export type BarisAlatCsv = {
  baris: number;
  data: {
    kode?: string; nama: string; kategori?: string; satuan?: string;
    stok: number; lokasi?: string; kondisi?: string; keterangan?: string;
  };
};
export function parseCsvAlat(text: string): {
  rows: BarisAlatCsv[];
  errors: { baris: number; alasan: string }[];
};
