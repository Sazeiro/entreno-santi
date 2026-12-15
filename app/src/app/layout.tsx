import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Entreno Santi · Mis kilos",
  description: "Plan del Plantel Superior + registro privado de pesos por serie.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Santi",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icons/favicon.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1F8F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
