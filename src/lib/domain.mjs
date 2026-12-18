// Logika murni peran & transisi status Sistem Manajemen Perbaikan.
// Dipakai server (API routes) untuk guard, dan diuji di tests/domain.test.mjs.
// Admin = all role: boleh melakukan semua aksi di bawah.

export const ROLES = ["admin", "manager", "petugas", "karyawan"];

export const ROLE_LABEL = {
  admin: "Admin",
  manager: "Manager",
  petugas: "Petugas Maintenance",
  karyawan: "Karyawan",
};

// Aksi -> peran yang boleh (di luar admin yang selalu boleh).
const IZIN = {
  "laporan.buat": ["karyawan"],
  "laporan.lihat-semua": ["manager", "petugas"],
  "laporan.proses": ["petugas"], // ACC/tolak, jadwalkan, kerjakan, selesaikan
  "alat.buat": ["petugas"],
  "alat.lihat-semua": ["manager", "petugas"],
  "alat.proses": ["manager"], // ACC/tolak permintaan alat/sparepart
  "pengecekan.buat": ["petugas"],
  "pengecekan.lihat-semua": ["manager", "petugas"],
  "pengecekan.export": ["manager", "petugas"],
  "laporan.export": ["manager", "petugas"],
  "monitoring.lihat": ["manager"],
  "pengguna.kelola": [],
  "master.kelola": [],
};

export function boleh(role, aksi) {
  if (!ROLES.includes(role)) return false;
  if (role === "admin") return aksi in IZIN;
  return (IZIN[aksi] ?? []).includes(role);
}

export const STATUS_LAPORAN = [
  "menunggu",
  "disetujui",
  "ditolak",
  "dijadwalkan",
  "dikerjakan",
  "selesai",
];

export const STATUS_LABEL = {
  menunggu: "Menunggu",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
  dijadwalkan: "Dijadwalkan",
  dikerjakan: "Dikerjakan",
  selesai: "Selesai",
};

// Transisi status laporan perbaikan yang sah.
export const TRANSISI_LAPORAN = {
  menunggu: ["disetujui", "ditolak"],
  disetujui: ["dijadwalkan", "dikerjakan"],
  ditolak: [],
  dijadwalkan: ["dikerjakan", "selesai"],
  dikerjakan: ["selesai"],
  selesai: [],
};

export function transisiLaporanSah(dari, ke) {
  return (TRANSISI_LAPORAN[dari] ?? []).includes(ke);
}

export const STATUS_ALAT = ["menunggu", "disetujui", "ditolak"];

export const TRANSISI_ALAT = {
  menunggu: ["disetujui", "ditolak"],
  disetujui: [],
  ditolak: [],
};

export function transisiAlatSah(dari, ke) {
  return (TRANSISI_ALAT[dari] ?? []).includes(ke);
}

export const PRIORITAS = ["rendah", "sedang", "tinggi", "darurat"];
