import type { Metadata } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";
import { VocAnalysisChatbot } from "@/components/VocAnalysisChatbot";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "IT 요청 분석 · VOC",
  description: "지원 요청 집계, 차트, 표 분석 및 상세 조회",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className={inter.variable}>
      <body className={`${inter.className} min-h-screen antialiased`}>
        <header className="border-b border-spotify-border bg-spotify-surface/90 shadow-spotify-card backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
            <Link
              href="/"
              className="text-xl font-bold tracking-tight text-white transition hover:text-spotify-green"
            >
              IT 요청 분석
            </Link>
            <span className="rounded-full border border-spotify-border-mid bg-transparent px-4 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-spotify-muted">
              Mock
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
        <VocAnalysisChatbot />
      </body>
    </html>
  );
}
