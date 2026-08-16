export type InrUnit = "cr" | "lakh" | "abs" | "auto";

const CR = 1_00_00_000;
const LAKH = 1_00_000;

export function formatInr(n: number, unit: InrUnit = "auto"): string {
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  const chosen = unit === "auto" ? (abs >= CR ? "cr" : abs >= LAKH ? "lakh" : "abs") : unit;

  if (chosen === "cr") {
    return `${sign}₹\u00a0${trimFixed(abs / CR)}\u00a0Cr`;
  }
  if (chosen === "lakh") {
    return `${sign}₹\u00a0${trimFixed(abs / LAKH)}\u00a0Lakh`;
  }
  return `${sign}₹\u00a0${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(abs)}`;
}

export function moneyPayload(n: number) {
  return {
    inr: n,
    cr: formatInr(n, "cr"),
    lakh: formatInr(n, "lakh"),
    abs: formatInr(n, "abs"),
    auto: formatInr(n, "auto"),
  };
}

function trimFixed(n: number): string {
  const fixed = n.toFixed(2);
  return fixed.endsWith("00") ? n.toFixed(1) : fixed;
}

export { CR, LAKH };
