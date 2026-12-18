"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type User = { id: number; nama: string; email: string; role: string };
type Paged<T> = { data: T[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
type Repair = {
  id: number; judul: string; deskripsi: string; assetNama: string | null;
  lokasi: string; prioritas: string; status: string; pelaporNama: string | null;
  catatanPetugas: string; jadwalPada: string | null; createdAt: string;
  diprosesPada: string | null;
};
type ToolReq = {
  id: number; namaAlat: string; jumlah: number; alasan: string; status: string;
  pemohonNama: string | null; catatanManager: string; createdAt: string;
  diputuskanPada: string | null; repairRequestId: number | null;
};
type Inspection = {
  id: number; jenis: string; laporanJudul: string | null; assetNama: string | null;
  petugasNama: string | null; catatan: string; jadwalPada: string | null; createdAt: string;
};
type Asset = { id: number; nama: string; lokasi: string; kategori: string; keterangan: string; aktif: boolean };
type Sparepart = { id: number; kode: string | null; nama: string; kategori: string; satuan: string; stok: number; lokasi: string; kondisi: string; keterangan: string; aktif: boolean };
type Pengguna = { id: number; nama: string; email: string; role: string; aktif: boolean };
type Stats = {
  totalLaporan: number; laporanPerStatus: Record<string, number>;
  laporanDaruratAktif: number; totalPermintaanAlat: number;
  alatPerStatus: Record<string, number>;
};

type Toast = { id: number; jenis: "sukses" | "error"; judul: string; pesan: string };
type ModalOpts = {
  judul: string;
  konteks?: string;
  labelCatatan?: string;
  placeholder?: string;
  nilaiAwal?: string;
  teksUtama: string;
  bahaya?: boolean;
};

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin (all role)", manager: "Manager",
  petugas: "Petugas Maintenance", karyawan: "Karyawan",
};
const STATUS_LABEL: Record<string, string> = {
  menunggu: "Menunggu", disetujui: "Disetujui", ditolak: "Ditolak",
  dijadwalkan: "Dijadwalkan", dikerjakan: "Dikerjakan", selesai: "Selesai",
};
const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const DEMO = [
  { label: "Admin", email: "admin@demo.local", password: "Admin123!" },
  { label: "Manager", email: "manager@demo.local", password: "Manager123!" },
  { label: "Petugas Maintenance", email: "petugas@demo.local", password: "Petugas123!" },
  { label: "Karyawan", email: "karyawan@demo.local", password: "Karyawan123!" },
];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Gagal (${res.status})`);
  return data as T;
}

function tanggal(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

// Ikon garis sederhana untuk menu sidebar.
function IkonMenu({ id }: { id: string }) {
  const umum = {
    width: 18, height: 18, viewBox: "0 0 24 24", fill: "none",
    stroke: "currentColor", strokeWidth: 1.8,
    strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (id) {
    case "ringkasan":
      return (<svg {...umum}><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></svg>);
    case "laporan":
      return (<svg {...umum}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M9 13h6M9 17h4" /></svg>);
    case "alat":
      return (<svg {...umum}><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7z" /></svg>);
    case "pengecekan":
      return (<svg {...umum}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="m9 16 2 2 4-4" /></svg>);
    case "pengguna":
      return (<svg {...umum}><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M16 5.5a3.5 3.5 0 0 1 0 6.5M18.5 14.8c1.5.8 2.5 2.3 2.5 4.2" /></svg>);
    case "master":
      return (<svg {...umum}><ellipse cx="12" cy="5.5" rx="8" ry="3" /><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13" /><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></svg>);
    default:
      return null;
  }
}

function Badge({ status }: { status: string }) {
  return <span className={`badge ${status}`}>{STATUS_LABEL[status] ?? status}</span>;
}

function Pager({ page, totalPages, total, onPage }: {
  page: number; totalPages: number; total: number; onPage: (p: number) => void;
}) {
  return (
    <div className="pager">
      <span className="muted">{total} data — halaman {page} dari {totalPages}</span>
      <button className="small" disabled={page <= 1} onClick={() => onPage(page - 1)}>Sebelumnya</button>
      <button className="small" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Berikutnya</button>
    </div>
  );
}

export default function Page() {
  const [user, setUser] = useState<User | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("ringkasan");
  // Drawer sidebar di HP/tablet (desktop: sidebar selalu tampil).
  const [menuTerbuka, setMenuTerbuka] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const [modal, setModal] = useState<ModalOpts | null>(null);
  const [catatanModal, setCatatanModal] = useState("");
  const modalResolve = useRef<((v: string | null) => void) | null>(null);

  const tampilToast = useCallback((jenis: Toast["jenis"], judul: string, pesan: string) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-3), { id, jenis, judul, pesan }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  // Modal catatan: resolve string catatan, atau null bila batal.
  const mintaCatatan = useCallback((opts: ModalOpts) => new Promise<string | null>((resolve) => {
    modalResolve.current = resolve;
    setCatatanModal(opts.nilaiAwal ?? "");
    setModal(opts);
  }), []);
  // Modal konfirmasi (tanpa textarea): resolve true/false.
  const konfirmasi = useCallback(async (opts: ModalOpts) => (await mintaCatatan(opts)) !== null, [mintaCatatan]);
  const tutupModal = useCallback((hasil: string | null) => {
    setModal(null);
    modalResolve.current?.(hasil);
    modalResolve.current = null;
  }, []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [stats, setStats] = useState<Stats | null>(null);
  const [repairs, setRepairs] = useState<Paged<Repair> | null>(null);
  const [repairPage, setRepairPage] = useState(1);
  const [repairStatus, setRepairStatus] = useState("");
  const [repairQ, setRepairQ] = useState("");
  const [tools, setTools] = useState<Paged<ToolReq> | null>(null);
  const [toolPage, setToolPage] = useState(1);
  const [inspections, setInspections] = useState<Paged<Inspection> | null>(null);
  const [inspPage, setInspPage] = useState(1);
  const [inspJenis, setInspJenis] = useState("");
  const [inspQ, setInspQ] = useState("");
  // Pilihan periode export: bulanan (bulan+tahun) / tahunan / semua.
  const [periodeExport, setPeriodeExport] = useState("bulanan");
  const [bulanExport, setBulanExport] = useState(new Date().getMonth() + 1);
  const [tahunExport, setTahunExport] = useState(new Date().getFullYear());
  const [sedangExport, setSedangExport] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [spareparts, setSpareparts] = useState<Sparepart[]>([]);
  const [pengguna, setPengguna] = useState<Pengguna[]>([]);

  const [formLaporan, setFormLaporan] = useState({ judul: "", deskripsi: "", assetId: "", lokasi: "", prioritas: "sedang" });
  const [formAlat, setFormAlat] = useState({ sparepartId: "", namaAlat: "", jumlah: "1", alasan: "", repairRequestId: "" });
  const [formCek, setFormCek] = useState({ jenis: "pengecekan", repairRequestId: "", assetId: "", catatan: "", jadwalPada: "" });
  const [formUser, setFormUser] = useState({ id: 0, nama: "", email: "", password: "", role: "karyawan" });
  const [formAset, setFormAset] = useState({ id: 0, nama: "", lokasi: "", kategori: "", keterangan: "" });
  const [formSpare, setFormSpare] = useState({ id: 0, kode: "", nama: "", kategori: "", satuan: "pcs", stok: "0", lokasi: "", kondisi: "baik", keterangan: "" });
  const [csvAlat, setCsvAlat] = useState("");
  const [hasilImport, setHasilImport] = useState<{ ditambah: number; diperbarui: number; gagal: { baris: number; alasan: string }[] } | null>(null);

  const role = user?.role ?? "";
  const bisa = {
    buatLaporan: role === "karyawan" || role === "admin",
    prosesLaporan: role === "petugas" || role === "admin",
    buatAlat: role === "petugas" || role === "admin",
    prosesAlat: role === "manager" || role === "admin",
    buatCek: role === "petugas" || role === "admin",
    monitoring: role === "manager" || role === "admin",
    export: role === "petugas" || role === "manager" || role === "admin",
    admin: role === "admin",
  };

  const muat = useCallback(async () => {
    if (!user) return;
    try {
      const [r, t, i, a, s] = await Promise.all([
        api<Paged<Repair>>(`/api/repairs?page=${repairPage}&limit=10${repairStatus ? `&status=${repairStatus}` : ""}${repairQ ? `&q=${encodeURIComponent(repairQ)}` : ""}`),
        api<Paged<ToolReq>>(`/api/tool-requests?page=${toolPage}&limit=10`),
        api<Paged<Inspection>>(`/api/inspections?page=${inspPage}&limit=10${inspJenis ? `&jenis=${inspJenis}` : ""}${inspQ ? `&q=${encodeURIComponent(inspQ)}` : ""}`),
        api<Asset[]>("/api/assets"),
        api<Sparepart[]>("/api/spareparts"),
      ]);
      setRepairs(r); setTools(t); setInspections(i); setAssets(a); setSpareparts(s);
      if (user.role === "manager" || user.role === "admin") {
        setStats(await api<Stats>("/api/stats"));
      }
      if (user.role === "admin") setPengguna(await api<Pengguna[]>("/api/users"));
    } catch (e) {
      const pesan = e instanceof Error ? e.message : "Periksa koneksi lalu coba lagi.";
      // Sesi berakhir (mis. baru logout): bukan error yang perlu ditampilkan.
      if (!/belum login/i.test(pesan)) tampilToast("error", "Gagal memuat data", pesan);
    }
  }, [user, repairPage, repairStatus, repairQ, toolPage, inspPage, inspJenis, inspQ, tampilToast]);

  useEffect(() => {
    api<User>("/api/auth/me")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setMemuat(false));
  }, []);
  useEffect(() => { void muat(); }, [muat]);

  // Drawer terbuka: kunci scroll latar + tombol Escape menutup.
  useEffect(() => {
    if (!menuTerbuka) return;
    const sebelum = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuTerbuka(false); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = sebelum;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuTerbuka]);

  // Modal terbuka: kunci scroll latar + Escape membatalkan.
  useEffect(() => {
    if (!modal) return;
    const sebelum = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") tutupModal(null); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = sebelum;
      window.removeEventListener("keydown", onKey);
    };
  }, [modal, tutupModal]);

  async function aksi(
    fn: () => Promise<unknown>,
    sukses?: { judul: string; pesan: string },
  ) {
    try {
      await fn();
      await muat();
      if (sukses) tampilToast("sukses", sukses.judul, sukses.pesan);
    } catch (e) {
      tampilToast("error", "Aksi gagal", e instanceof Error ? e.message : "Terjadi kesalahan, coba lagi.");
    }
  }

  const daftarToast = (
    <div className="toast-wadah" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.jenis}`}>
          <span className="toast-ikon" aria-hidden="true">
            {t.jenis === "sukses" ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><line x1="9" y1="9" x2="15" y2="15" /><line x1="15" y1="9" x2="9" y2="15" /></svg>
            )}
          </span>
          <div className="toast-teks">
            <div className="toast-judul">{t.judul}</div>
            <div className="toast-pesan">{t.pesan}</div>
          </div>
          <button type="button" className="toast-tutup" aria-label="Tutup notifikasi"
            onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>
          </button>
        </div>
      ))}
    </div>
  );

  const modalEl = modal && (
    <div className="modal-overlay" onClick={() => tutupModal(null)}>
      <div className="modal-kartu" role="dialog" aria-modal="true" aria-label={modal.judul}
        onClick={(e) => e.stopPropagation()}>
        <h2>{modal.judul}</h2>
        {modal.konteks && <p className="modal-konteks">{modal.konteks}</p>}
        {modal.labelCatatan !== undefined && (
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor="catatan-modal">{modal.labelCatatan}</label>
            <textarea id="catatan-modal" rows={3} autoFocus value={catatanModal}
              placeholder={modal.placeholder ?? "Tulis catatan di sini (boleh dikosongkan)"}
              onChange={(e) => setCatatanModal(e.target.value)} />
          </div>
        )}
        <div className="modal-aksi">
          <button type="button" className="modal-batal" autoFocus={modal.labelCatatan === undefined && modal.bahaya}
            onClick={() => tutupModal(null)}>Batal</button>
          <button type="button" autoFocus={modal.labelCatatan === undefined && !modal.bahaya}
            className={modal.bahaya ? "modal-bahaya" : "primary"}
            onClick={() => tutupModal(catatanModal)}>{modal.teksUtama}</button>
        </div>
      </div>
    </div>
  );

  async function login(ev: React.FormEvent) {
    ev.preventDefault();
    setError("");
    try {
      const u = await api<User>("/api/auth/login", {
        method: "POST", body: JSON.stringify({ email, password }),
      });
      setToasts([]);
      setUser(u);
    } catch (e) {
      const pesan = e instanceof Error ? e.message : "Login gagal.";
      setError(pesan);
      tampilToast("error", "Login gagal", pesan);
    }
  }

  if (memuat) return <main className="memuat">Memuat…</main>;

  if (!user) {
    return (
      <main className="login-shell">
        {daftarToast}
        <div className="login-card">
          <div className="login-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-pak.jpg" alt="Logo PT Passion Abadi Korpora" />
            <div className="nama-app">Sistem Manajemen Perbaikan</div>
            <div className="perusahaan">PT Passion Abadi Korpora</div>
          </div>
          <h2>Masuk</h2>
          <p className="sub">Masuk dengan akun Anda untuk melanjutkan.</p>
          {error && <div className="error">{error}</div>}
          <form onSubmit={login}>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button className="primary" type="submit" style={{ width: "100%" }}>Masuk</button>
          </form>
          <h3>Akun demo</h3>
          <p className="muted">Klik untuk mengisi email &amp; password demo, lalu tekan Masuk.</p>
          <div className="demo-list">
            {DEMO.map((d) => (
              <button key={d.email} type="button" onClick={() => { setEmail(d.email); setPassword(d.password); }}>
                {d.label} — {d.email} / {d.password}
              </button>
            ))}
          </div>
        </div>
      </main>
    );
  }

  const tabs = [
    { id: "ringkasan", label: "Ringkasan" },
    { id: "laporan", label: bisa.prosesLaporan || bisa.monitoring ? "Laporan Perbaikan" : "Laporan Saya" },
    { id: "alat", label: "Permintaan Alat" },
    { id: "pengecekan", label: "Pengecekan & Jadwal" },
    ...(bisa.admin ? [{ id: "pengguna", label: "Pengguna" }, { id: "master", label: "Data Master" }] : []),
  ];

  async function unduhExport(sumber: "penjadwalan" | "laporan", format: "xlsx" | "pdf") {
    setSedangExport(`${sumber}-${format}`);
    try {
      const params = new URLSearchParams({ format, periode: periodeExport });
      if (periodeExport === "bulanan") params.set("bulan", String(bulanExport));
      if (periodeExport !== "semua") params.set("tahun", String(tahunExport));
      if (sumber === "penjadwalan") {
        if (inspJenis) params.set("jenis", inspJenis);
        if (inspQ) params.set("q", inspQ);
      } else {
        if (repairStatus) params.set("status", repairStatus);
        if (repairQ) params.set("q", repairQ);
      }
      const url = sumber === "penjadwalan"
        ? `/api/inspections/export?${params}`
        : `/api/repairs/export?${params}`;
      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error ?? `Export gagal (${res.status})`);
      }
      const blob = await res.blob();
      const nama = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1]
        ?? `export.${format}`;
      const tautan = document.createElement("a");
      tautan.href = URL.createObjectURL(blob);
      tautan.download = nama;
      tautan.click();
      URL.revokeObjectURL(tautan.href);
      tampilToast("sukses", "Export selesai",
        `File ${nama} (${format === "xlsx" ? "Excel" : "PDF"}) sudah diunduh.`);
    } catch (e) {
      tampilToast("error", "Export gagal", e instanceof Error ? e.message : "Coba lagi sebentar.");
    } finally {
      setSedangExport("");
    }
  }

  const pemilihPeriodeExport = (sumber: "penjadwalan" | "laporan") => (
    <div className="export-bar">
      <div className="field">
        <label>Periode export</label>
        <select value={periodeExport} onChange={(e) => setPeriodeExport(e.target.value)}>
          <option value="bulanan">Bulanan</option>
          <option value="tahunan">Tahunan</option>
          <option value="semua">Semua</option>
        </select>
      </div>
      {periodeExport === "bulanan" && (
        <div className="field">
          <label>Bulan</label>
          <select value={bulanExport} onChange={(e) => setBulanExport(Number(e.target.value))}>
            {NAMA_BULAN.map((nama, i) => <option key={nama} value={i + 1}>{nama}</option>)}
          </select>
        </div>
      )}
      {periodeExport !== "semua" && (
        <div className="field">
          <label>Tahun</label>
          <select value={tahunExport} onChange={(e) => setTahunExport(Number(e.target.value))}>
            {[0, 1, 2, 3, 4].map((mundur) => {
              const thn = new Date().getFullYear() - mundur;
              return <option key={thn} value={thn}>{thn}</option>;
            })}
          </select>
        </div>
      )}
      <button type="button" disabled={sedangExport !== ""}
        onClick={() => void unduhExport(sumber, "xlsx")}>
        {sedangExport === `${sumber}-xlsx` ? "Menyiapkan…" : "Export Excel"}
      </button>
      <button type="button" disabled={sedangExport !== ""}
        onClick={() => void unduhExport(sumber, "pdf")}>
        {sedangExport === `${sumber}-pdf` ? "Menyiapkan…" : "Export PDF"}
      </button>
      <span className="muted export-note">
        Mengikuti filter yang sedang aktif. Periode dihitung dari tanggal jadwal
        (bila kosong, tanggal dibuat).
      </span>
    </div>
  );

  const tombolLaporan = (r: Repair) => {
    if (!bisa.prosesLaporan) return null;
    const kirim = async (status: string) => {
      const judulModal: Record<string, string> = {
        disetujui: "Setujui Laporan", ditolak: "Tolak Laporan",
        dijadwalkan: "Jadwalkan Perbaikan", dikerjakan: "Mulai Pengerjaan",
        selesai: "Selesaikan Perbaikan",
      };
      const teksUtama: Record<string, string> = {
        disetujui: "ACC", ditolak: "Tolak", dijadwalkan: "Jadwalkan",
        dikerjakan: "Kerjakan", selesai: "Selesai",
      };
      const catatan = await mintaCatatan({
        judul: judulModal[status] ?? "Ubah Status Laporan",
        konteks: `Laporan "${r.judul}" akan diubah menjadi status ${STATUS_LABEL[status]}.`,
        labelCatatan: "Catatan petugas (boleh kosong)",
        placeholder: "Catatan untuk pelapor / tim (boleh dikosongkan)",
        nilaiAwal: r.catatanPetugas,
        teksUtama: teksUtama[status] ?? "Simpan",
        bahaya: status === "ditolak",
      });
      if (catatan === null) return;
      void aksi(() => api(`/api/repairs/${r.id}`, {
        method: "PATCH", body: JSON.stringify({ status, catatanPetugas: catatan }),
      }), {
        judul: status === "ditolak" ? "Laporan ditolak" : `Status laporan: ${STATUS_LABEL[status]}`,
        pesan: `Laporan "${r.judul}" sekarang berstatus ${STATUS_LABEL[status]}.`,
      });
    };
    return (
      <div className="actions">
        {r.status === "menunggu" && <>
          <button className="small primary" onClick={() => void kirim("disetujui")}>ACC</button>
          <button className="small danger" onClick={() => void kirim("ditolak")}>Tolak</button>
        </>}
        {r.status === "disetujui" && <>
          <button className="small" onClick={() => void kirim("dijadwalkan")}>Jadwalkan</button>
          <button className="small" onClick={() => void kirim("dikerjakan")}>Kerjakan</button>
        </>}
        {r.status === "dijadwalkan" && <>
          <button className="small" onClick={() => void kirim("dikerjakan")}>Kerjakan</button>
          <button className="small primary" onClick={() => void kirim("selesai")}>Selesai</button>
        </>}
        {r.status === "dikerjakan" &&
          <button className="small primary" onClick={() => void kirim("selesai")}>Selesai</button>}
      </div>
    );
  };

  return (
    <main className="app-shell">
      {/* Topbar HP/tablet: hamburger membuka drawer sidebar */}
      <header className="topbar">
        <button
          type="button" className="tombol-menu" aria-label="Buka menu navigasi"
          aria-expanded={menuTerbuka} onClick={() => setMenuTerbuka(true)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <line x1="4" y1="7" x2="20" y2="7" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="17" x2="20" y2="17" />
          </svg>
        </button>
        <div className="topbar-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-pak.jpg" alt="Logo PT Passion Abadi Korpora" />
          <div className="nama-app">Manajemen Perbaikan</div>
        </div>
      </header>
      <div
        className={`overlay-menu${menuTerbuka ? " tampil" : ""}`}
        aria-hidden="true" onClick={() => setMenuTerbuka(false)}
      />
      <aside className={`sidebar${menuTerbuka ? " terbuka" : ""}`}>
        <button
          type="button" className="tombol-tutup" aria-label="Tutup menu navigasi"
          onClick={() => setMenuTerbuka(false)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        </button>
        <div className="sidebar-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-pak.jpg" alt="Logo PT Passion Abadi Korpora" />
          <div className="brand-teks">
            <div className="nama-app">Manajemen Perbaikan</div>
            <div className="perusahaan">PT Passion Abadi Korpora</div>
          </div>
        </div>
        <nav className="tabs">
          {tabs.map((t) => (
            <button key={t.id} className={tab === t.id ? "active" : ""}
              onClick={() => { setTab(t.id); setMenuTerbuka(false); }}>
              <IkonMenu id={t.id} />
              {t.label}
            </button>
          ))}
        </nav>
        <div className="pengguna">
          <div className="identitas">
            <div className="nama">{user.nama}</div>
            <div className="peran">{ROLE_LABEL[role] ?? role}</div>
            <div className="email">{user.email}</div>
          </div>
          <button onClick={() => void aksi(async () => {
            await api("/api/auth/logout", { method: "POST" });
            setUser(null); setStats(null);
          }, { judul: "Sampai jumpa", pesan: "Anda sudah keluar dari Sistem Manajemen Perbaikan." })}>Keluar</button>
        </div>
      </aside>

      <div className="content">
        <header className="page-head">
          <h1>{tabs.find((t) => t.id === tab)?.label ?? "Ringkasan"}</h1>
        </header>

      {tab === "ringkasan" && (
        <>
          {bisa.monitoring && stats ? (
            <>
              <div className="stats">
                <div className="stat"><div className="angka">{stats.totalLaporan}</div><div className="label">Total laporan</div></div>
                <div className="stat"><div className="angka">{stats.laporanPerStatus.menunggu ?? 0}</div><div className="label">Menunggu ACC petugas</div></div>
                <div className="stat"><div className="angka">{stats.laporanDaruratAktif}</div><div className="label">Darurat aktif</div></div>
                <div className="stat"><div className="angka">{stats.alatPerStatus.menunggu ?? 0}</div><div className="label">Permintaan alat menunggu ACC</div></div>
                <div className="stat"><div className="angka">{stats.laporanPerStatus.selesai ?? 0}</div><div className="label">Selesai</div></div>
              </div>
              <div className="card" style={{ marginTop: 16 }}>
                <h2>Monitoring perbaikan per status</h2>
                <div className="table-scroll"><table>
                  <thead><tr><th>Status laporan</th><th>Jumlah</th><th>Status permintaan alat</th><th>Jumlah</th></tr></thead>
                  <tbody>
                    {Object.keys(STATUS_LABEL).map((s) => (
                      <tr key={s}>
                        <td className="sel-utama"><Badge status={s} /></td>
                        <td data-label="Jumlah laporan">{stats.laporanPerStatus[s] ?? 0}</td>
                        <td data-label="Status permintaan alat">{["menunggu", "disetujui", "ditolak"].includes(s) ? <Badge status={s} /> : "-"}</td>
                        <td data-label="Jumlah permintaan alat">{["menunggu", "disetujui", "ditolak"].includes(s) ? (stats.alatPerStatus[s] ?? 0) : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            </>
          ) : (
            <div className="card">
              <h2>Ringkasan</h2>
              <p className="muted">
                {role === "karyawan" && "Buat laporan perbaikan dan pantau status laporan Anda di tab Laporan Saya."}
                {role === "petugas" && "ACC/tolak laporan masuk, catat pengecekan & penjadwalan, dan ajukan permintaan alat/sparepart ke manager."}
                {role === "manager" && "Pantau monitoring perbaikan dan ACC/tolak permintaan alat/sparepart dari petugas."}
                {role === "admin" && "Anda punya akses semua peran, plus kelola pengguna dan data master."}
              </p>
              <div className="stats">
                <div className="stat"><div className="angka">{repairs?.pagination.total ?? 0}</div><div className="label">{role === "karyawan" ? "Laporan saya" : "Laporan terlihat"}</div></div>
                <div className="stat"><div className="angka">{tools?.pagination.total ?? 0}</div><div className="label">Permintaan alat</div></div>
                <div className="stat"><div className="angka">{inspections?.pagination.total ?? 0}</div><div className="label">Pengecekan & jadwal</div></div>
              </div>
            </div>
          )}
        </>
      )}

      {tab === "laporan" && (
        <>
          {bisa.buatLaporan && (
            <div className="card">
              <h2>Buat laporan perbaikan</h2>
              <form onSubmit={(ev) => { ev.preventDefault(); void aksi(async () => {
                await api("/api/repairs", { method: "POST", body: JSON.stringify({
                  ...formLaporan, assetId: formLaporan.assetId ? Number(formLaporan.assetId) : null,
                }) });
                setFormLaporan({ judul: "", deskripsi: "", assetId: "", lokasi: "", prioritas: "sedang" });
              }, { judul: "Laporan terkirim", pesan: "Laporan perbaikan Anda masuk dan menunggu ACC petugas maintenance." }); }}>
                <div className="field"><label>Judul</label>
                  <input required value={formLaporan.judul} onChange={(e) => setFormLaporan({ ...formLaporan, judul: e.target.value })} placeholder="Mis. AC ruang rapat tidak dingin" /></div>
                <div className="grid2">
                  <div className="field"><label>Aset / lokasi terdaftar</label>
                    <select value={formLaporan.assetId} onChange={(e) => setFormLaporan({ ...formLaporan, assetId: e.target.value })}>
                      <option value="">— pilih aset (opsional) —</option>
                      {assets.filter((a) => a.aktif).map((a) => <option key={a.id} value={a.id}>{a.nama} ({a.lokasi})</option>)}
                    </select></div>
                  <div className="field"><label>Prioritas</label>
                    <select value={formLaporan.prioritas} onChange={(e) => setFormLaporan({ ...formLaporan, prioritas: e.target.value })}>
                      <option value="rendah">Rendah</option><option value="sedang">Sedang</option>
                      <option value="tinggi">Tinggi</option><option value="darurat">Darurat</option>
                    </select></div>
                </div>
                <div className="field"><label>Lokasi (bila tidak ada di daftar aset)</label>
                  <input value={formLaporan.lokasi} onChange={(e) => setFormLaporan({ ...formLaporan, lokasi: e.target.value })} /></div>
                <div className="field"><label>Deskripsi kerusakan</label>
                  <textarea rows={3} value={formLaporan.deskripsi} onChange={(e) => setFormLaporan({ ...formLaporan, deskripsi: e.target.value })} /></div>
                <button className="primary" type="submit">Kirim laporan</button>
              </form>
            </div>
          )}
          <div className="card">
            <h2>{role === "karyawan" ? "Status laporan saya" : "Daftar laporan perbaikan"}</h2>
            <div className="toolbar">
              <input placeholder="Cari judul…" value={repairQ} onChange={(e) => { setRepairQ(e.target.value); setRepairPage(1); }} />
              <select value={repairStatus} onChange={(e) => { setRepairStatus(e.target.value); setRepairPage(1); }}>
                <option value="">Semua status</option>
                {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {bisa.export && pemilihPeriodeExport("laporan")}
            <div className="table-scroll"><table>
              <thead><tr><th>Laporan</th><th>Pelapor</th><th>Prioritas</th><th>Status</th><th>Catatan petugas</th><th>Aksi</th></tr></thead>
              <tbody>
                {(repairs?.data ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="sel-utama"><strong>{r.judul}</strong><div className="muted">{r.assetNama ?? r.lokasi} — {tanggal(r.createdAt)}</div>
                      {r.deskripsi && <div>{r.deskripsi}</div>}
                      {r.jadwalPada && <div className="muted">Jadwal: {tanggal(r.jadwalPada)}</div>}</td>
                    <td data-label="Pelapor">{r.pelaporNama ?? "-"}</td>
                    <td data-label="Prioritas">{r.prioritas}</td>
                    <td data-label="Status"><Badge status={r.status} /></td>
                    <td data-label="Catatan petugas">{r.catatanPetugas || "-"}</td>
                    <td className="sel-aksi">{tombolLaporan(r)}</td>
                  </tr>
                ))}
                {(repairs?.data.length ?? 0) === 0 && <tr><td colSpan={6} className="muted sel-kosong">Belum ada laporan.</td></tr>}
              </tbody>
            </table></div>
            {repairs && <Pager page={repairs.pagination.page} totalPages={repairs.pagination.totalPages} total={repairs.pagination.total} onPage={setRepairPage} />}
          </div>
        </>
      )}

      {tab === "alat" && (
        <>
          {bisa.buatAlat && (
            <div className="card">
              <h2>Ajukan permintaan alat / sparepart</h2>
              <form onSubmit={(ev) => { ev.preventDefault(); void aksi(async () => {
                await api("/api/tool-requests", { method: "POST", body: JSON.stringify({
                  namaAlat: formAlat.namaAlat, jumlah: Number(formAlat.jumlah), alasan: formAlat.alasan,
                  sparepartId: formAlat.sparepartId ? Number(formAlat.sparepartId) : null,
                  repairRequestId: formAlat.repairRequestId ? Number(formAlat.repairRequestId) : null,
                }) });
                setFormAlat({ sparepartId: "", namaAlat: "", jumlah: "1", alasan: "", repairRequestId: "" });
              }, { judul: "Permintaan diajukan", pesan: "Permintaan alat/sparepart terkirim ke manager untuk di-ACC." }); }}>
                <div className="grid2">
                  <div className="field"><label>Dari data master</label>
                    <select value={formAlat.sparepartId} onChange={(e) => {
                      const sp = spareparts.find((s) => s.id === Number(e.target.value));
                      setFormAlat({ ...formAlat, sparepartId: e.target.value, namaAlat: sp?.nama ?? formAlat.namaAlat });
                    }}>
                      <option value="">— ketik manual —</option>
                      {spareparts.filter((s) => s.aktif).map((s) => <option key={s.id} value={s.id}>{s.nama} (stok {s.stok} {s.satuan})</option>)}
                    </select></div>
                  <div className="field"><label>Nama alat / sparepart</label>
                    <input required value={formAlat.namaAlat} onChange={(e) => setFormAlat({ ...formAlat, namaAlat: e.target.value })} /></div>
                </div>
                <div className="grid2">
                  <div className="field"><label>Jumlah</label>
                    <input type="number" min={1} value={formAlat.jumlah} onChange={(e) => setFormAlat({ ...formAlat, jumlah: e.target.value })} /></div>
                  <div className="field"><label>Terkait laporan (opsional)</label>
                    <select value={formAlat.repairRequestId} onChange={(e) => setFormAlat({ ...formAlat, repairRequestId: e.target.value })}>
                      <option value="">— tidak terkait —</option>
                      {(repairs?.data ?? []).map((r) => <option key={r.id} value={r.id}>#{r.id} {r.judul}</option>)}
                    </select></div>
                </div>
                <div className="field"><label>Alasan kebutuhan</label>
                  <textarea rows={2} value={formAlat.alasan} onChange={(e) => setFormAlat({ ...formAlat, alasan: e.target.value })} /></div>
                <button className="primary" type="submit">Ajukan ke manager</button>
              </form>
            </div>
          )}
          <div className="card">
            <h2>Daftar permintaan alat / sparepart</h2>
            <div className="table-scroll"><table>
              <thead><tr><th>Alat</th><th>Pemohon</th><th>Alasan</th><th>Status</th><th>Catatan manager</th><th>Aksi</th></tr></thead>
              <tbody>
                {(tools?.data ?? []).map((t) => (
                  <tr key={t.id}>
                    <td className="sel-utama"><strong>{t.namaAlat}</strong> × {t.jumlah}<div className="muted">{tanggal(t.createdAt)}{t.repairRequestId ? ` — laporan #${t.repairRequestId}` : ""}</div></td>
                    <td data-label="Pemohon">{t.pemohonNama ?? "-"}</td>
                    <td data-label="Alasan">{t.alasan || "-"}</td>
                    <td data-label="Status"><Badge status={t.status} /></td>
                    <td data-label="Catatan manager">{t.catatanManager || "-"}</td>
                    <td className="sel-aksi">{bisa.prosesAlat && t.status === "menunggu" && (
                      <div className="actions">
                        <button className="small primary" onClick={async () => {
                          const catatan = await mintaCatatan({
                            judul: "Setujui Permintaan Alat",
                            konteks: `Permintaan ${t.namaAlat} × ${t.jumlah}${t.pemohonNama ? ` dari ${t.pemohonNama}` : ""} akan disetujui.`,
                            labelCatatan: "Catatan manager (boleh kosong)",
                            placeholder: "Catatan untuk petugas (boleh dikosongkan)",
                            teksUtama: "ACC",
                          });
                          if (catatan === null) return;
                          void aksi(() => api(`/api/tool-requests/${t.id}`, { method: "PATCH", body: JSON.stringify({ status: "disetujui", catatanManager: catatan }) }),
                            { judul: "Permintaan alat disetujui", pesan: `${t.namaAlat} × ${t.jumlah} sudah di-ACC manager.` });
                        }}>ACC</button>
                        <button className="small danger" onClick={async () => {
                          const catatan = await mintaCatatan({
                            judul: "Tolak Permintaan Alat",
                            konteks: `Permintaan ${t.namaAlat} × ${t.jumlah}${t.pemohonNama ? ` dari ${t.pemohonNama}` : ""} akan ditolak.`,
                            labelCatatan: "Alasan penolakan (boleh kosong)",
                            placeholder: "Alasan penolakan untuk petugas (boleh dikosongkan)",
                            teksUtama: "Tolak", bahaya: true,
                          });
                          if (catatan === null) return;
                          void aksi(() => api(`/api/tool-requests/${t.id}`, { method: "PATCH", body: JSON.stringify({ status: "ditolak", catatanManager: catatan }) }),
                            { judul: "Permintaan alat ditolak", pesan: `Permintaan ${t.namaAlat} × ${t.jumlah} sudah ditolak.` });
                        }}>Tolak</button>
                      </div>
                    )}</td>
                  </tr>
                ))}
                {(tools?.data.length ?? 0) === 0 && <tr><td colSpan={6} className="muted sel-kosong">Belum ada permintaan alat.</td></tr>}
              </tbody>
            </table></div>
            {tools && <Pager page={tools.pagination.page} totalPages={tools.pagination.totalPages} total={tools.pagination.total} onPage={setToolPage} />}
          </div>
        </>
      )}

      {tab === "pengecekan" && (
        <>
          {bisa.buatCek && (
            <div className="card">
              <h2>Laporan pengecekan &amp; penjadwalan perawatan</h2>
              <form onSubmit={(ev) => { ev.preventDefault(); void aksi(async () => {
                await api("/api/inspections", { method: "POST", body: JSON.stringify({
                  jenis: formCek.jenis, catatan: formCek.catatan,
                  repairRequestId: formCek.repairRequestId ? Number(formCek.repairRequestId) : null,
                  assetId: formCek.assetId ? Number(formCek.assetId) : null,
                  jadwalPada: formCek.jadwalPada ? new Date(formCek.jadwalPada).toISOString() : null,
                }) });
                setFormCek({ jenis: "pengecekan", repairRequestId: "", assetId: "", catatan: "", jadwalPada: "" });
              }, { judul: "Catatan tersimpan", pesan: "Laporan pengecekan / penjadwalan perawatan sudah tercatat." }); }}>
                <div className="grid2">
                  <div className="field"><label>Jenis</label>
                    <select value={formCek.jenis} onChange={(e) => setFormCek({ ...formCek, jenis: e.target.value })}>
                      <option value="pengecekan">Laporan pengecekan</option>
                      <option value="penjadwalan">Penjadwalan perawatan</option>
                    </select></div>
                  <div className="field"><label>Tanggal jadwal</label>
                    <input type="datetime-local" value={formCek.jadwalPada} onChange={(e) => setFormCek({ ...formCek, jadwalPada: e.target.value })} /></div>
                </div>
                <div className="grid2">
                  <div className="field"><label>Terkait laporan (opsional)</label>
                    <select value={formCek.repairRequestId} onChange={(e) => setFormCek({ ...formCek, repairRequestId: e.target.value })}>
                      <option value="">— tidak terkait —</option>
                      {(repairs?.data ?? []).map((r) => <option key={r.id} value={r.id}>#{r.id} {r.judul}</option>)}
                    </select></div>
                  <div className="field"><label>Aset (opsional)</label>
                    <select value={formCek.assetId} onChange={(e) => setFormCek({ ...formCek, assetId: e.target.value })}>
                      <option value="">— pilih aset —</option>
                      {assets.filter((a) => a.aktif).map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
                    </select></div>
                </div>
                <div className="field"><label>Catatan hasil pengecekan / rencana perawatan</label>
                  <textarea rows={3} required value={formCek.catatan} onChange={(e) => setFormCek({ ...formCek, catatan: e.target.value })} /></div>
                <button className="primary" type="submit">Simpan</button>
              </form>
            </div>
          )}
          <div className="card">
            <h2>Riwayat pengecekan &amp; penjadwalan</h2>
            <div className="toolbar">
              <input placeholder="Cari catatan / laporan / aset…" value={inspQ}
                onChange={(e) => { setInspQ(e.target.value); setInspPage(1); }} />
              <select value={inspJenis} onChange={(e) => { setInspJenis(e.target.value); setInspPage(1); }}>
                <option value="">Semua jenis</option>
                <option value="pengecekan">Pengecekan</option>
                <option value="penjadwalan">Penjadwalan</option>
              </select>
            </div>
            {bisa.export && pemilihPeriodeExport("penjadwalan")}
            <div className="table-scroll"><table>
              <thead><tr><th>Jenis</th><th>Catatan</th><th>Terkait</th><th>Petugas</th><th>Jadwal</th></tr></thead>
              <tbody>
                {(inspections?.data ?? []).map((i) => (
                  <tr key={i.id}>
                    <td className="sel-utama"><strong>{i.jenis === "penjadwalan" ? "Penjadwalan" : "Pengecekan"}</strong><div className="muted">{tanggal(i.createdAt)}</div></td>
                    <td data-label="Catatan">{i.catatan}</td>
                    <td data-label="Terkait">{i.laporanJudul ?? i.assetNama ?? "-"}</td>
                    <td data-label="Petugas">{i.petugasNama ?? "-"}</td>
                    <td data-label="Jadwal">{tanggal(i.jadwalPada)}</td>
                  </tr>
                ))}
                {(inspections?.data.length ?? 0) === 0 && <tr><td colSpan={5} className="muted sel-kosong">Belum ada catatan pengecekan.</td></tr>}
              </tbody>
            </table></div>
            {inspections && <Pager page={inspections.pagination.page} totalPages={inspections.pagination.totalPages} total={inspections.pagination.total} onPage={setInspPage} />}
          </div>
        </>
      )}

      {tab === "pengguna" && bisa.admin && (
        <div className="card">
          <h2>Kelola pengguna</h2>
          <form onSubmit={(ev) => { ev.preventDefault(); void aksi(async () => {
            if (formUser.id) {
              await api(`/api/users/${formUser.id}`, { method: "PATCH", body: JSON.stringify({
                nama: formUser.nama, role: formUser.role,
                ...(formUser.password ? { password: formUser.password } : {}),
              }) });
            } else {
              await api("/api/users", { method: "POST", body: JSON.stringify(formUser) });
            }
            setFormUser({ id: 0, nama: "", email: "", password: "", role: "karyawan" });
          }, formUser.id
            ? { judul: "Pengguna diperbarui", pesan: `Data pengguna ${formUser.nama} sudah disimpan.` }
            : { judul: "Pengguna ditambahkan", pesan: `Akun ${formUser.nama} (${formUser.email}) sudah dibuat.` }); }}>
            <div className="grid2">
              <div className="field"><label>Nama</label>
                <input required value={formUser.nama} onChange={(e) => setFormUser({ ...formUser, nama: e.target.value })} /></div>
              <div className="field"><label>Email</label>
                <input required type="email" disabled={formUser.id > 0} value={formUser.email} onChange={(e) => setFormUser({ ...formUser, email: e.target.value })} /></div>
            </div>
            <div className="grid2">
              <div className="field"><label>{formUser.id ? "Password baru (kosongkan bila tetap)" : "Password"}</label>
                <input type="password" required={!formUser.id} value={formUser.password} onChange={(e) => setFormUser({ ...formUser, password: e.target.value })} /></div>
              <div className="field"><label>Peran</label>
                <select value={formUser.role} onChange={(e) => setFormUser({ ...formUser, role: e.target.value })}>
                  {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></div>
            </div>
            <div className="actions">
              <button className="primary" type="submit">{formUser.id ? "Simpan perubahan" : "Tambah pengguna"}</button>
              {formUser.id > 0 && <button type="button" onClick={() => setFormUser({ id: 0, nama: "", email: "", password: "", role: "karyawan" })}>Batal edit</button>}
            </div>
          </form>
          <div className="table-scroll"><table>
            <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Aktif</th><th>Aksi</th></tr></thead>
            <tbody>
              {pengguna.map((p) => (
                <tr key={p.id}>
                  <td className="sel-utama"><strong>{p.nama}</strong></td>
                  <td data-label="Email">{p.email}</td>
                  <td data-label="Peran">{ROLE_LABEL[p.role] ?? p.role}</td>
                  <td data-label="Aktif">{p.aktif ? "Ya" : "Tidak"}</td>
                  <td className="sel-aksi"><div className="actions">
                    <button className="small" onClick={() => setFormUser({ id: p.id, nama: p.nama, email: p.email, password: "", role: p.role })}>Edit</button>
                    <button className="small" onClick={() => void aksi(() => api(`/api/users/${p.id}`, { method: "PATCH", body: JSON.stringify({ aktif: !p.aktif }) }),
                      p.aktif
                        ? { judul: "Pengguna dinonaktifkan", pesan: `${p.nama} tidak bisa masuk sampai diaktifkan lagi.` }
                        : { judul: "Pengguna diaktifkan", pesan: `${p.nama} sudah bisa masuk kembali.` })}>
                      {p.aktif ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                    <button className="small danger" onClick={async () => {
                      if (await konfirmasi({
                        judul: "Hapus Pengguna",
                        konteks: `Pengguna ${p.nama} (${p.email}) akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
                        teksUtama: "Hapus", bahaya: true,
                      })) {
                        void aksi(() => api(`/api/users/${p.id}`, { method: "DELETE" }),
                          { judul: "Pengguna dihapus", pesan: `Akun ${p.nama} sudah dihapus.` });
                      }
                    }}>Hapus</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      )}

      {tab === "master" && bisa.admin && (
        <>
          <div className="card">
            <h2>Data master aset / lokasi</h2>
            <form onSubmit={(ev) => { ev.preventDefault(); void aksi(async () => {
              if (formAset.id) await api(`/api/assets/${formAset.id}`, { method: "PATCH", body: JSON.stringify(formAset) });
              else await api("/api/assets", { method: "POST", body: JSON.stringify(formAset) });
              setFormAset({ id: 0, nama: "", lokasi: "", kategori: "", keterangan: "" });
            }, formAset.id
              ? { judul: "Aset diperbarui", pesan: `Data aset ${formAset.nama} sudah disimpan.` }
              : { judul: "Aset ditambahkan", pesan: `Aset ${formAset.nama} masuk ke data master.` }); }}>
              <div className="grid2">
                <div className="field"><label>Nama aset</label>
                  <input required value={formAset.nama} onChange={(e) => setFormAset({ ...formAset, nama: e.target.value })} /></div>
                <div className="field"><label>Lokasi</label>
                  <input value={formAset.lokasi} onChange={(e) => setFormAset({ ...formAset, lokasi: e.target.value })} /></div>
              </div>
              <div className="grid2">
                <div className="field"><label>Kategori</label>
                  <input value={formAset.kategori} onChange={(e) => setFormAset({ ...formAset, kategori: e.target.value })} /></div>
                <div className="field"><label>Keterangan</label>
                  <input value={formAset.keterangan} onChange={(e) => setFormAset({ ...formAset, keterangan: e.target.value })} /></div>
              </div>
              <div className="actions">
                <button className="primary" type="submit">{formAset.id ? "Simpan perubahan" : "Tambah aset"}</button>
                {formAset.id > 0 && <button type="button" onClick={() => setFormAset({ id: 0, nama: "", lokasi: "", kategori: "", keterangan: "" })}>Batal edit</button>}
              </div>
            </form>
            <div className="table-scroll"><table>
              <thead><tr><th>Nama</th><th>Lokasi</th><th>Kategori</th><th>Aktif</th><th>Aksi</th></tr></thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className="sel-utama"><strong>{a.nama}</strong></td>
                    <td data-label="Lokasi">{a.lokasi || "-"}</td>
                    <td data-label="Kategori">{a.kategori || "-"}</td>
                    <td data-label="Aktif">{a.aktif ? "Ya" : "Tidak"}</td>
                    <td className="sel-aksi"><div className="actions">
                      <button className="small" onClick={() => setFormAset({ id: a.id, nama: a.nama, lokasi: a.lokasi, kategori: a.kategori, keterangan: a.keterangan })}>Edit</button>
                      <button className="small" onClick={() => void aksi(() => api(`/api/assets/${a.id}`, { method: "PATCH", body: JSON.stringify({ aktif: !a.aktif }) }),
                        a.aktif
                          ? { judul: "Aset dinonaktifkan", pesan: `${a.nama} tidak muncul di pilihan aset.` }
                          : { judul: "Aset diaktifkan", pesan: `${a.nama} muncul lagi di pilihan aset.` })}>{a.aktif ? "Nonaktifkan" : "Aktifkan"}</button>
                      <button className="small danger" onClick={async () => {
                        if (await konfirmasi({
                          judul: "Hapus Aset",
                          konteks: `Aset ${a.nama}${a.lokasi ? ` (${a.lokasi})` : ""} akan dihapus dari data master. Tindakan ini tidak dapat dibatalkan.`,
                          teksUtama: "Hapus", bahaya: true,
                        })) void aksi(() => api(`/api/assets/${a.id}`, { method: "DELETE" }),
                          { judul: "Aset dihapus", pesan: `Aset ${a.nama} sudah dihapus dari data master.` });
                      }}>Hapus</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>

          <div className="card">
            <h2>Data master alat / sparepart</h2>
            <form onSubmit={(ev) => { ev.preventDefault(); void aksi(async () => {
              const payload = { ...formSpare, stok: Number(formSpare.stok) };
              if (formSpare.id) await api(`/api/spareparts/${formSpare.id}`, { method: "PATCH", body: JSON.stringify(payload) });
              else await api("/api/spareparts", { method: "POST", body: JSON.stringify(payload) });
              setFormSpare({ id: 0, kode: "", nama: "", kategori: "", satuan: "pcs", stok: "0", lokasi: "", kondisi: "baik", keterangan: "" });
            }, formSpare.id
              ? { judul: "Data alat diperbarui", pesan: `Data ${formSpare.nama} sudah disimpan.` }
              : { judul: "Alat ditambahkan", pesan: `${formSpare.nama} masuk ke data master alat/sparepart.` }); }}>
              <div className="grid2">
                <div className="field"><label>Kode (unik, opsional)</label>
                  <input value={formSpare.kode} onChange={(e) => setFormSpare({ ...formSpare, kode: e.target.value })} placeholder="Mis. ALT-001" /></div>
                <div className="field"><label>Nama alat / sparepart</label>
                  <input required value={formSpare.nama} onChange={(e) => setFormSpare({ ...formSpare, nama: e.target.value })} /></div>
              </div>
              <div className="grid2">
                <div className="field"><label>Kategori</label>
                  <input value={formSpare.kategori} onChange={(e) => setFormSpare({ ...formSpare, kategori: e.target.value })} placeholder="Mis. Perkakas / Sparepart" /></div>
                <div className="field"><label>Satuan</label>
                  <input value={formSpare.satuan} onChange={(e) => setFormSpare({ ...formSpare, satuan: e.target.value })} /></div>
              </div>
              <div className="grid2">
                <div className="field"><label>Stok</label>
                  <input type="number" min={0} value={formSpare.stok} onChange={(e) => setFormSpare({ ...formSpare, stok: e.target.value })} /></div>
                <div className="field"><label>Lokasi penyimpanan</label>
                  <input value={formSpare.lokasi} onChange={(e) => setFormSpare({ ...formSpare, lokasi: e.target.value })} /></div>
              </div>
              <div className="grid2">
                <div className="field"><label>Kondisi / status</label>
                  <select value={formSpare.kondisi} onChange={(e) => setFormSpare({ ...formSpare, kondisi: e.target.value })}>
                    <option value="baik">Baik</option><option value="rusak">Rusak</option>
                    <option value="perawatan">Perawatan</option><option value="habis">Habis</option>
                  </select></div>
                <div className="field"><label>Keterangan</label>
                  <input value={formSpare.keterangan} onChange={(e) => setFormSpare({ ...formSpare, keterangan: e.target.value })} /></div>
              </div>
              <div className="actions">
                <button className="primary" type="submit">{formSpare.id ? "Simpan perubahan" : "Tambah alat"}</button>
                {formSpare.id > 0 && <button type="button" onClick={() => setFormSpare({ id: 0, kode: "", nama: "", kategori: "", satuan: "pcs", stok: "0", lokasi: "", kondisi: "baik", keterangan: "" })}>Batal edit</button>}
              </div>
            </form>
            <div className="table-scroll"><table>
              <thead><tr><th>Alat</th><th>Kategori</th><th>Stok</th><th>Lokasi</th><th>Kondisi</th><th>Aktif</th><th>Aksi</th></tr></thead>
              <tbody>
                {spareparts.map((s) => (
                  <tr key={s.id}>
                    <td className="sel-utama"><strong>{s.nama}</strong>{s.kode ? <div className="muted">{s.kode}</div> : null}</td>
                    <td data-label="Kategori">{s.kategori || "-"}</td>
                    <td data-label="Stok">{s.stok} {s.satuan}</td>
                    <td data-label="Lokasi">{s.lokasi || "-"}</td>
                    <td data-label="Kondisi">{s.kondisi}</td>
                    <td data-label="Aktif">{s.aktif ? "Ya" : "Tidak"}</td>
                    <td className="sel-aksi"><div className="actions">
                      <button className="small" onClick={() => setFormSpare({ id: s.id, kode: s.kode ?? "", nama: s.nama, kategori: s.kategori, satuan: s.satuan, stok: String(s.stok), lokasi: s.lokasi, kondisi: s.kondisi, keterangan: s.keterangan })}>Edit</button>
                      <button className="small" onClick={() => void aksi(() => api(`/api/spareparts/${s.id}`, { method: "PATCH", body: JSON.stringify({ aktif: !s.aktif }) }),
                        s.aktif
                          ? { judul: "Alat dinonaktifkan", pesan: `${s.nama} tidak muncul di pilihan permintaan alat.` }
                          : { judul: "Alat diaktifkan", pesan: `${s.nama} muncul lagi di pilihan permintaan alat.` })}>{s.aktif ? "Nonaktifkan" : "Aktifkan"}</button>
                      <button className="small danger" onClick={async () => {
                        if (await konfirmasi({
                          judul: "Hapus Alat",
                          konteks: `Alat/sparepart ${s.nama}${s.kode ? ` (${s.kode})` : ""} akan dihapus dari data master. Tindakan ini tidak dapat dibatalkan.`,
                          teksUtama: "Hapus", bahaya: true,
                        })) void aksi(() => api(`/api/spareparts/${s.id}`, { method: "DELETE" }),
                          { judul: "Alat dihapus", pesan: `${s.nama} sudah dihapus dari data master.` });
                      }}>Hapus</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>

          <div className="card">
            <h2>Import CSV data alat / sparepart</h2>
            <p className="muted">
              Untuk data alat asli yang akan tersedia: upload file CSV atau tempel isinya di bawah,
              lalu klik Import. Baris dengan kode yang sudah ada akan diperbarui, kode baru ditambahkan.
              Baris yang gagal dilaporkan dengan nomor barisnya. Data contoh berlabel [Demo] bisa dihapus manual dari tabel di atas.
            </p>
            <p className="muted">Contoh format (pemisah koma atau titik koma):</p>
            <pre className="contoh">{`kode,nama,kategori,satuan,stok,lokasi,kondisi,keterangan
ALT-001,Obeng Plus,Perkakas,pcs,5,Gudang A,baik,
ALT-002,Filter AC,Sparepart,pcs,10,Gudang B,baik,Untuk AC ruang rapat`}</pre>
            <div className="field"><label>Upload file CSV</label>
              <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void f.text().then(setCsvAlat);
              }} /></div>
            <div className="field"><label>Atau tempel isi CSV</label>
              <textarea rows={6} value={csvAlat} onChange={(e) => setCsvAlat(e.target.value)} placeholder="kode,nama,kategori,satuan,stok,lokasi,kondisi,keterangan" /></div>
            <button className="primary" disabled={!csvAlat.trim()} onClick={() => void aksi(async () => {
              const hasil = await api<{ ditambah: number; diperbarui: number; gagal: { baris: number; alasan: string }[] }>(
                "/api/spareparts/import", { method: "POST", body: JSON.stringify({ csv: csvAlat }) });
              setHasilImport(hasil);
              tampilToast(hasil.gagal.length ? "error" : "sukses", "Import CSV selesai",
                `${hasil.ditambah} ditambah, ${hasil.diperbarui} diperbarui, ${hasil.gagal.length} baris gagal.`);
            })}>Import CSV</button>
            {hasilImport && (
              <div className="notice" style={{ marginTop: 12 }}>
                Selesai: {hasilImport.ditambah} ditambah, {hasilImport.diperbarui} diperbarui, {hasilImport.gagal.length} baris gagal.
                {hasilImport.gagal.length > 0 && (
                  <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                    {hasilImport.gagal.map((g, idx) => <li key={idx}>Baris {g.baris}: {g.alasan}</li>)}
                  </ul>
                )}
              </div>
            )}
          </div>
        </>
      )}
      </div>
      {modalEl}
      {daftarToast}
    </main>
  );
}
