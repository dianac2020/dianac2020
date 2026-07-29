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

const logoRealUrl = new URL("/Logo_Real.png", siteUrl).toString();

export const metadata: Metadata = {
  title: "Appmototool",
  description:
    "Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.",
  metadataBase: new URL(siteUrl),
  icons: {
    icon: "/Logo_Real.png",
    apple: "/Logo_Real.png",
  },
  openGraph: {
    title: "Appmototool",
    description:
      "Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.",
    type: "website",
    siteName: "Appmototool",
    images: [
      {
        url: logoRealUrl,
        width: 793,
        height: 720,
        alt: "Appmototool Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Appmototool",
    description:
      "Aplicación para la vinculación de comercios, registro de ventas y captura de evidencias con GPS para el flujo de comercialización.",
    images: [logoRealUrl],
  },
};

import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
