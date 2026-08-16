export type InrUnit = "cr" | "lakh" | "abs" | "auto";

const CR = 1_00_00_000;
const LAKH = 1_00_000;

export function formatInr(n: number, unit: InrUnit = "auto"): string {
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  const chosen = unit === "auto" ? (abs >= CR ? "cr" : abs >= LAKH ? "lakh" : "abs") : unit;
  if (chosen === "cr") return `${sign}₹\u00a0${trimFixed(abs / CR)}\u00a0Cr`;
  if (chosen === "lakh") return `${sign}₹\u00a0${trimFixed(abs / LAKH)}\u00a0Lakh`;
  return `${sign}₹\u00a0${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(abs)}`;
}

function trimFixed(n: number): string {
  const fixed = n.toFixed(2);
  return fixed.endsWith("00") ? n.toFixed(1) : fixed;
}

export function formatPct(n: number, digits = 1): string {
  return `${(n * 100).toFixed(digits)}%`;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}

export type Money = {
  inr: number;
  cr: string;
  lakh: string;
  abs: string;
  auto: string;
};

export function pickMoney(m: Money | undefined, unit: InrUnit): string {
  if (!m || typeof m.inr !== "number" || Number.isNaN(m.inr)) return "₹\u00a00";
  if (unit === "lakh") return m.lakh;
  if (unit === "abs") return m.abs;
  if (unit === "cr") return m.cr;
  return m.auto;
}
