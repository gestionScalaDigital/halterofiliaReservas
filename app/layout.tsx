import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fuentes incluidas en el proyecto (no dependen de Google Fonts)
const bebas = localFont({ src: "./fonts/bebas-neue-latin-400-normal.woff2", variable: "--nf-bebas", display: "swap" });
const marker = localFont({ src: "./fonts/permanent-marker-latin-400-normal.woff2", variable: "--nf-marker", display: "swap" });
const barlow = localFont({
  src: [
    { path: "./fonts/barlow-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/barlow-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/barlow-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/barlow-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--nf-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Halterofilia Aconcagua", template: "%s · Halterofilia Aconcagua" },
  description: "Reservas, pagos y administración del centro Halterofilia Aconcagua.",
  icons: { icon: "/favicon.png", apple: "/apple-icon.png" },
  appleWebApp: { capable: true, title: "Aconcagua", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#0b0d0f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL" className={`${bebas.variable} ${marker.variable} ${barlow.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
