import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { Header } from "@/components/header";
import { ThemeBoot } from "@/components/theme-boot";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-jakarta",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-bricolage",
});

export const metadata: Metadata = {
  title: {
    default: "Regio Pool Torneos",
    template: "%s · Regio Pool Torneos",
  },
  description: "Cuadros de doble eliminación para torneos de billar. Bola 8, 9, 10 y carambola.",
};

export const viewport: Viewport = {
  themeColor: "#147b45",
  width: "device-width",
  initialScale: 1,
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es-MX"
      data-scroll-behavior="smooth"
      className={`${jakarta.variable} ${bricolage.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <ThemeBoot />
        <Header />
        {children}
      </body>
    </html>
  );
}
