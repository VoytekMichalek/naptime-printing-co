import type { Metadata } from "next";
import { Camera as Instagram, ArrowUpRight } from "lucide-react";
import { BrandMark } from "../src/components/brand-mark";
import { siteUrl } from "../src/lib/catalogue";
import "./globals.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  icons: { icon: "/images/naptime-instagram-logo.jpg" },
  title: {
    default: "Naptime Printing Co — Personalised prints, made in Brisbane",
    template: "%s | Naptime Printing Co",
  },
  description:
    "Personalised 3D prints and gifts in Morningside, Brisbane. Bubble letters, school boards and Christmas baubles. Local pickup and postage.",
  robots:
    process.env.NODE_ENV === "production"
      ? { index: true, follow: true }
      : { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName: "Naptime Printing Co",
    locale: "en_AU",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        <a
          href="#main"
          className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:fixed"
        >
          Skip to content
        </a>
        <header className="site-header shell">
          <a href="/" aria-label="Naptime Printing Co home">
            <BrandMark />
          </a>
          <nav className="site-nav" aria-label="Main navigation">
            <a href="/" className="hover:text-[#a5687b]">
              Our prints
            </a>
            <a href="/who-am-i" className="hover:text-[#a5687b]">
              Who am I
            </a>
            <a href="/enquire" className="nav-enquiry">
              Enquire <span aria-hidden>↗</span>
            </a>
            <a
              href="https://www.instagram.com/naptimeprintingco/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="nav-instagram"
            >
              <Instagram size={19} />
            </a>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="border-t border-[#e9e1d5] bg-[#f6f0e8]">
          <div className="mx-auto grid max-w-6xl gap-9 px-5 py-12 sm:grid-cols-3 sm:px-8">
            <div>
              <BrandMark />
            </div>
            <div>
              <p className="eyebrow mb-5">Explore</p>
              <div className="grid gap-3 text-sm">
                <a href="/">Our prints</a>
                <a href="/who-am-i">Who am I</a>
                <a href="/enquire">Enquire</a>
                <a href="/admin" className="text-xs text-[#82757d]">
                  Studio sign in
                </a>
              </div>
            </div>
            <div>
              <p className="eyebrow mb-5">Instagram</p>
              <a
                href="https://www.instagram.com/naptimeprintingco/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm"
              >
                <Instagram size={16} />
                @naptimeprintingco
                <ArrowUpRight size={14} />
              </a>
              <p className="mt-4 text-xs leading-6 text-[#82757d]">
                Morningside, Brisbane
                <br />
                Local pickup & postage available
              </p>
            </div>
          </div>
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 border-t border-[#e5dccf] px-5 py-6 sm:px-8">
            <p className="inline-flex items-center gap-2 text-[11px] text-[#8a7e85]">
              Naptime Printing Co.
            </p>
            <a
              href="https://codename.au/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Produced by Codename"
              className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#25282a] px-3 py-2.5"
            >
              <span className="text-[9px] uppercase tracking-wider text-[#c4c7c7]">
                Produced by
              </span>
              <img
                src="/images/codename-logo-acid-dark.svg"
                alt="Codename"
                width={104}
                height={22}
              />
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
