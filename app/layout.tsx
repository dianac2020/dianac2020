import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ? process.env.NEXT_PUBLIC_SITE_URL
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000";

const ogBannerImageUrl = new URL("/img/mototool_logo_1200x630.png", siteUrl).toString();

export const metadata: Metadata = {
  title: "Appmototool",
  description:
    "Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.",
  metadataBase: new URL(siteUrl),
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "Appmototool",
    description:
      "Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.",
    type: "website",
    siteName: "Appmototool",
    images: [
      {
        url: ogBannerImageUrl,
        width: 1200,
        height: 630,
        alt: "Appmototool",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Appmototool",
    description:
      "Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.",
    images: [
      {
        url: ogBannerImageUrl,
        width: 1200,
        height: 630,
        alt: "Appmototool",
      },
    ],
  },
};

import { Toaster } from "@/components/ui/sonner";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
