/**
 * Monthly IRR via Newton–Raphson.
 *
 * NPV(r)  = Σ  CF_t / (1+r)^t
 * NPV'(r) = Σ −t · CF_t / (1+r)^{t+1}
 *
 * r_{n+1} = r_n − NPV(r_n) / NPV'(r_n)
 *
 * t is months from the first cashflow. Annual IRR = (1 + r_monthly)^12 − 1.
 * Sign convention: inflows +, outflows −. Series must change sign.
 */

export type CfPoint = { t: number; amount: number; period: string };

export function monthsBetween(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`);
  const b = new Date(`${to}T00:00:00Z`);
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
}

export function toMonthlySeries(
  rows: { period: string; kind: string; amountInr: number }[],
): CfPoint[] {
  if (rows.length === 0) return [];
  const sorted = [...rows].sort((x, y) => x.period.localeCompare(y.period));
  const origin = sorted[0].period;
  const byT = new Map<number, number>();
  for (const row of sorted) {
    const t = monthsBetween(origin, row.period);
    const signed = row.kind === "outflow" ? -Math.abs(row.amountInr) : Math.abs(row.amountInr);
    byT.set(t, (byT.get(t) ?? 0) + signed);
  }
  return [...byT.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, amount]) => {
      const d = new Date(`${origin}T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + t);
      const period = d.toISOString().slice(0, 10);
      return { t, amount, period };
    });
}

export function npv(series: CfPoint[], monthlyRate: number): number {
  return series.reduce((sum, p) => sum + p.amount / Math.pow(1 + monthlyRate, p.t), 0);
}

export function npvDerivative(series: CfPoint[], monthlyRate: number): number {
  return series.reduce(
    (sum, p) => sum + (-p.t * p.amount) / Math.pow(1 + monthlyRate, p.t + 1),
    0,
  );
}

export type IrrResult = {
  monthlyRate: number;
  annualRate: number;
  npvInr: number;
  iterations: number;
  converged: boolean;
  horizonMonths: number;
  series: CfPoint[];
};

function emptyResult(series: CfPoint[], horizonMonths: number): IrrResult {
  return {
    monthlyRate: 0,
    annualRate: 0,
    npvInr: npv(series, 0),
    iterations: 0,
    converged: false,
    horizonMonths,
    series,
  };
}

export function solveIrr(series: CfPoint[], guess = 0.012): IrrResult {
  const horizonMonths = series.length ? series[series.length - 1].t : 0;
  const hasPos = series.some((p) => p.amount > 0);
  const hasNeg = series.some((p) => p.amount < 0);
  if (!hasPos || !hasNeg) return emptyResult(series, horizonMonths);

  // Bracket a root, then bisect. Newton–Raphson alone explodes on lumpy developer series.
  let lo = -0.35;
  let hi = 0.08;
  let nLo = npv(series, lo);
  let nHi = npv(series, hi);
  let expand = 0;
  while (nLo * nHi > 0 && expand < 24) {
    hi += 0.04;
    nHi = npv(series, hi);
    expand += 1;
    if (hi > 0.8) break;
  }
  if (nLo * nHi > 0) {
    // One Newton step from the guess, then give up if still unbounded.
    const deriv = npvDerivative(series, guess);
    const newton = deriv === 0 ? guess : guess - npv(series, guess) / deriv;
    if (!Number.isFinite(newton) || newton <= -0.5 || newton > 0.8) {
      return emptyResult(series, horizonMonths);
    }
    return {
      monthlyRate: newton,
      annualRate: annualize(newton),
      npvInr: npv(series, newton),
      iterations: 1,
      converged: Math.abs(npv(series, newton)) < 1_000,
      horizonMonths,
      series,
    };
  }

  let mid = (lo + hi) / 2;
  let i = 0;
  for (; i < 80; i++) {
    mid = (lo + hi) / 2;
    const nMid = npv(series, mid);
    if (Math.abs(nMid) < 500 || hi - lo < 1e-9) break;
    if (nLo * nMid <= 0) {
      hi = mid;
      nHi = nMid;
    } else {
      lo = mid;
      nLo = nMid;
    }
  }
  return {
    monthlyRate: mid,
    annualRate: annualize(mid),
    npvInr: npv(series, mid),
    iterations: i + 1,
    converged: Math.abs(npv(series, mid)) < 50_000,
    horizonMonths,
    series,
  };
}

export function annualize(monthlyRate: number): number {
  return Math.pow(1 + monthlyRate, 12) - 1;
}

export function shiftMonth(add: number, from = new Date()): string {
  return new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + add, 1)).toISOString().slice(0, 10);
}

/** Remaining dues + unsold inventory as forecast inflows so IRR has a real J-curve. */
export function withForecastInflows(
  flows: { period: string; kind: string; amountInr: number }[],
  outstanding: { dueDate: string; outstandingInr: number }[],
  unsoldInr: number,
): { period: string; kind: string; amountInr: number }[] {
  const extra = [...flows];
  const soon = shiftMonth(1);
  for (const row of outstanding) {
    if (row.outstandingInr <= 0) continue;
    const period = row.dueDate > soon ? `${row.dueDate.slice(0, 7)}-01` : soon;
    extra.push({ period, kind: "inflow", amountInr: row.outstandingInr });
  }
  if (unsoldInr > 0) {
    const months = 12;
    const chunk = Math.round(unsoldInr / months);
    for (let i = 1; i <= months; i++) {
      extra.push({
        period: shiftMonth(i),
        kind: "inflow",
        amountInr: i === months ? unsoldInr - chunk * (months - 1) : chunk,
      });
    }
  }
  return extra;
}
