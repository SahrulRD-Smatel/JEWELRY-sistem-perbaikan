/** @type {import('next').NextConfig} */
const nextConfig = {
  // Logo perusahaan dibaca server saat export PDF/Excel; pastikan file
  // public/logo-pak.jpg ikut terbawa ke function export di Vercel.
  outputFileTracingIncludes: {
    "/api/inspections/export": ["./public/logo-pak.jpg"],
    "/api/repairs/export": ["./public/logo-pak.jpg"],
  },
};
export default nextConfig;
