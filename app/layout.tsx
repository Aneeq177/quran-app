import type { Metadata } from "next";
import localFont from "next/font/local";
import { BookOpenCheck } from "lucide-react";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Quran AI Searcher",
  description: "Search the Quran using AI-powered semantic search",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-midnight-950 font-sans text-gray-100 antialiased`}
      >
        {/* Subtle radial gradient overlay */}
        <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(6,196,173,0.08),transparent_60%)]" />

        <header className="border-b border-midnight-200/10 bg-midnight-950/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500/10">
              <BookOpenCheck className="h-4.5 w-4.5 text-teal-400" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-gray-100">
              Quran <span className="text-teal-400">AI</span> Searcher
            </h1>
          </div>
        </header>

        <main>{children}</main>

        <footer className="border-t border-midnight-200/10 py-6 text-center text-xs text-midnight-500">
          Verses sourced from Quran.com &middot; AI ranking by Claude
        </footer>
      </body>
    </html>
  );
}
