import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

/** Google Fonts files bundled in the repo, so builds are reproducible offline. */
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "400 700",
  variable: "--font-inter",
  display: "swap",
});
const specialElite = localFont({
  src: "./fonts/special-elite-latin.woff2",
  weight: "400",
  variable: "--font-special-elite",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Case File — The Lost & Found Detective",
  description:
    "An AI-powered Lost & Found platform that matches lost and found items using images, descriptions, timestamps and locations, verifies ownership through questions, notifies users and facilitates recovery through an agentic workflow.",
};

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#0b0d12", width: "device-width", initialScale: 1 };

function SiteHeader() {
  return (
    <header className="border-b border-line/70 bg-ink/70 backdrop-blur">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3"
      >
        <Link href="/" className="font-type text-xl tracking-wide text-paper">
          Case File<span className="text-evidence">.</span>
        </Link>
        <ul className="flex flex-wrap gap-2 text-sm">
          <li>
            <Link className="rounded-md px-3 py-2 text-muted hover:text-text" href="/#board">
              Case board
            </Link>
          </li>
          <li>
            <Link
              className="rounded-md border border-line px-3 py-2 hover:border-amber"
              href="/report?kind=lost"
            >
              I lost something
            </Link>
          </li>
          <li>
            <Link
              className="rounded-md bg-amber px-3 py-2 font-semibold text-ink hover:bg-paper"
              href="/report?kind=found"
            >
              I found something
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${specialElite.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <div className="aurora" aria-hidden="true" />
        <SiteHeader />
        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8">
          {children}
        </main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 text-sm text-muted">
          Built with Gemini (@google/genai), Firestore and Next.js. Demo data is fictional.
        </footer>
      </body>
    </html>
  );
}
