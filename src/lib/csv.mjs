// Parser CSV sederhana untuk import data master alat.
// Mendukung pemisah koma atau titik koma (umum dari Excel Indonesia),
// kolom ber tanda kutip, dan baris kosong. Diuji di tests/csv.test.mjs.

export const KOLOM_ALAT = [
  "kode", "nama", "kategori", "satuan", "stok", "lokasi", "kondisi", "keterangan",
];

function parseBaris(line, delim) {
  const cells = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuote = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQuote = true;
    } else if (ch === delim) {
      cells.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

// Mengembalikan { rows: [{baris, data}], errors: [{baris, alasan}] }
// baris = nomor baris di file (1 = header), untuk laporan baris gagal.
export function parseCsvAlat(text) {
  const errors = [];
  const rows = [];
  const lines = String(text ?? "").replace(/^\uFEFF/, "").split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => l.trim() !== "");
  if (headerIdx === -1) {
    return { rows, errors: [{ baris: 1, alasan: "CSV kosong." }] };
  }
  const headerLine = lines[headerIdx];
  const delim = headerLine.includes(";") ? ";" : ",";
  const header = parseBaris(headerLine, delim).map((h) => h.toLowerCase().trim());
  if (!header.includes("nama")) {
    return {
      rows,
      errors: [{ baris: headerIdx + 1, alasan: 'Header wajib memuat kolom "nama". Contoh: kode,nama,kategori,satuan,stok,lokasi,kondisi,keterangan' }],
    };
  }
  const unknown = header.filter((h) => h && !KOLOM_ALAT.includes(h));
  if (unknown.length > 0) {
    errors.push({ baris: headerIdx + 1, alasan: `Kolom tidak dikenal diabaikan: ${unknown.join(", ")}` });
  }

  const kodeTerlihat = new Map();
  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (lines[i].trim() === "") continue;
    const baris = i + 1;
    if (rows.length + errors.length > 1000) {
      errors.push({ baris, alasan: "Melebihi batas 1000 baris per import." });
      break;
    }
    const cells = parseBaris(lines[i], delim);
    const data = {};
    header.forEach((h, idx) => {
      if (KOLOM_ALAT.includes(h)) data[h] = (cells[idx] ?? "").trim();
    });
    if (!data.nama) {
      errors.push({ baris, alasan: "Nama alat kosong." });
      continue;
    }
    if (data.stok !== undefined && data.stok !== "") {
      const stok = Number(data.stok);
      if (!Number.isInteger(stok) || stok < 0) {
        errors.push({ baris, alasan: `Stok "${data.stok}" bukan bilangan bulat >= 0.` });
        continue;
      }
      data.stok = stok;
    } else {
      data.stok = 0;
    }
    if (data.kode) {
      if (kodeTerlihat.has(data.kode)) {
        errors.push({ baris, alasan: `Kode "${data.kode}" duplikat di file (pertama di baris ${kodeTerlihat.get(data.kode)}).` });
        continue;
      }
      kodeTerlihat.set(data.kode, baris);
    }
    rows.push({ baris, data });
  }
  return { rows, errors };
}
