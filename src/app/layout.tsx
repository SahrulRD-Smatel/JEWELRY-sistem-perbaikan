import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Tipografi: Inter untuk seluruh UI (judul dan isi).
// Font di-self-host (file woff2 subset latin di ./fonts) supaya build
// tidak bergantung pada fetch Google Fonts saat deploy.
const fontUi = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-ui",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f7f8",
};

export const metadata: Metadata = {
  title: "Sistem Manajemen Perbaikan — PT Passion Abadi Korpora",
  description:
    "Sistem Manajemen Perbaikan PT Passion Abadi Korpora: laporan perbaikan, permintaan alat/sparepart, pengecekan & penjadwalan, dan monitoring.",
  icons: { icon: "/logo-pak.jpg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={fontUi.variable}>
      <body>{children}</body>
    </html>
  );
}
