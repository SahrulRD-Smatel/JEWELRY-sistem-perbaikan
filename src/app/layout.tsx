import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Tipografi brand PT Passion Abadi Korpora (jewelry):
// Playfair Display untuk judul elegan, Inter untuk teks UI.
// Font di-self-host (file woff2 subset latin di ./fonts) supaya build
// tidak bergantung pada fetch Google Fonts saat deploy.
const fontDisplay = localFont({
  src: "./fonts/playfair-display-latin.woff2",
  weight: "500 700",
  variable: "--font-display",
  display: "swap",
});
const fontUi = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-ui",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff7fa",
};

export const metadata: Metadata = {
  title: "Sistem Manajemen Perbaikan — PT Passion Abadi Korpora",
  description:
    "Sistem Manajemen Perbaikan PT Passion Abadi Korpora: laporan perbaikan, permintaan alat/sparepart, pengecekan & penjadwalan, dan monitoring.",
  icons: { icon: "/logo-pak.jpg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${fontDisplay.variable} ${fontUi.variable}`}>
      <body>{children}</body>
    </html>
  );
}
