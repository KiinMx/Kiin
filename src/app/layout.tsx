// app/layout.tsx
import { Analytics } from '@vercel/analytics/next';
import type { Metadata } from "next";
import localFont from "next/font/local";
import FloatingWhatsAppButton from "./components/FloatingWhatsAppButton";
import NavBar from "./components/NavBar";
import StagingBanner from "./components/StagingBanner";
import ThemeProvider from "./components/ThemeProvider";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const quicksand = localFont({
  src: "./fonts/Quicksand.ttf",
  variable: "--font-quicksand",
  weight: "300 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kiin: arma tu horario universitario sin choques",
  description:
    "Elige a tus profes y compara todas las combinaciones de horario de tu facultad. Hecho por estudiantes, para estudiantes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  return (
    <html lang="es" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${quicksand.variable} flex flex-col antialiased  h-screen`}>
        <ThemeProvider>
          <StagingBanner />
          <NavBar />
          {children}
          <FloatingWhatsAppButton />
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}

