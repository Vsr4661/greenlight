import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Greenlight · OAuth app approval guides",
  description:
    "How long will it take to get your OAuth app approved? Ready-to-use guides for registering and getting OAuth apps approved, plus an agent that researches any app live.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="no-print border-b border-line bg-surface/80 backdrop-blur sticky top-0 z-10">
          <div className="mx-auto max-w-5xl px-5 h-14 flex items-center justify-between">
            <Link href="/" className="font-semibold tracking-tight flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-full bg-accent" aria-hidden />
              Greenlight
              <span className="text-muted font-normal hidden sm:inline">· OAuth app approval guides</span>
            </Link>
            <nav className="flex gap-5 text-sm text-muted">
              <Link href="/" className="hover:text-foreground">Library</Link>
              <Link href="/method" className="hover:text-foreground">How we verify</Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="no-print border-t border-line text-xs text-muted">
          <div className="mx-auto max-w-5xl px-5 py-6">
            Guides describe provider requirements as researched on the dates shown. Providers change their
            policies; check the linked sources before you commit to a timeline.
          </div>
        </footer>
      </body>
    </html>
  );
}
