"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Site office" },
  { href: "/projects/KAL-PUN-01", label: "Kalyani" },
  { href: "/aging", label: "Aging" },
  { href: "/construction", label: "Shafts" },
  { href: "/cashflow", label: "Cashflow" },
  { href: "/projects", label: "Projects" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to ledger
      </a>
      <header className="mast">
        <div className="mast-brand">
          <span className="mast-kicker">Kalyani Estates · monsoon desk</span>
          <div className="mast-title">CYANOTYPE</div>
        </div>
        <nav aria-label="Site office">
          {LINKS.map((l) => {
            const current =
              l.href === "/"
                ? path === "/"
                : path === l.href || (l.href !== "/projects" && path.startsWith(l.href));
            return (
              <Link key={l.href} href={l.href} aria-current={current ? "page" : undefined}>
                {l.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main id="main" className="desk">
        {children}
      </main>
      <footer className="foot">
        <span>Cyanotype site office · ₹ / Lakh / Cr · no dollar ledger</span>
        <span translate="no">Deno + Hono · Radix Themes · Drizzle</span>
      </footer>
    </div>
  );
}
