import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import { Theme } from "@radix-ui/themes";
import { AppShell } from "@/components/AppShell";
import { UnitProvider } from "@/lib/unit-context";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["SOFT", "WONK", "opsz"],
  display: "swap",
});

const body = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CYANOTYPE · Developer MIS",
  description: "Site office ledger for Indian developers — collections aging, shafts, IRR in ₹ / Lakh / Cr.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <head>
        <meta name="theme-color" content="#0B1F33" />
      </head>
      <body>
        <Theme accentColor="cyan" grayColor="slate" radius="none" scaling="100%">
          <UnitProvider>
            <AppShell>{children}</AppShell>
          </UnitProvider>
        </Theme>
      </body>
    </html>
  );
}
