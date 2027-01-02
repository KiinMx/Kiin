// app/layout.tsx
import { Analytics } from '@vercel/analytics/next';
import type { Metadata } from "next";
import localFont from "next/font/local";
import AdSense from "./components/AdSense";
import FloatingWhatsAppButton from "./components/FloatingWhatsAppButton";
import NavBar from "./components/NavBar";
import SupabaseProvider from "./components/SupabaseProvider";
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
      <head>
        <AdSense pId="2263575229671406" />
      </head>
      <body className={`${geistSans.variable} ${quicksand.variable} flex flex-col antialiased  h-screen`}>
        <ThemeProvider>
          <SupabaseProvider>
            <NavBar />
            {children}
            <FloatingWhatsAppButton />
            <Analytics />
          </SupabaseProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

