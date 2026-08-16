"use client";

import { useState } from "react";
import { CashflowChart } from "@/components/CashflowChart";
import { ErrorState, LoadingState } from "@/components/States";
import { useFetch } from "@/components/useFetch";
import { api } from "@/lib/api";
import { formatDate, pickMoney } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";
import type { Cashflow, SiteCard } from "@/lib/types";

type List = { projects: SiteCard[] };
type Flows = { cashflows: Cashflow[] };
type Irr = {
  live: { annualPct: number; monthlyPct: number; converged: boolean; npv: import("@/lib/format").Money };
  formula: { npv: string; solver: string; annualize: string };
};

export default function CashflowPage() {
  const list = useFetch<List>("/api/projects");
  const [code, setCode] = useState("KAL-PUN-01");
  const flows = useFetch<Flows>(`/api/projects/${code}/cashflows`);
  const irr = useFetch<Irr>(`/api/projects/${code}/irr`);
  const { unit } = useUnit();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function recalc() {
    setBusy(true);
    try {
      const res = await api<{ annualPct: number }>(`/api/projects/${code}/irr/recalc`, {
        method: "POST",
        body: "{}",
      });
      setNotice(`IRR restated at ${res.annualPct}% annual.`);
      await irr.reload();
    } finally {
      setBusy(false);
    }
  }

  if (list.loading) return <LoadingState />;
  if (list.error || !list.data) return <ErrorState message={list.error ?? "No sites"} onRetry={list.reload} />;

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <h1 className="mast-title" style={{ color: "inherit" }}>
          Cashflow + IRR
        </h1>
        <label className="field" style={{ maxWidth: 280 }}>
          Site
          <select value={code} onChange={(e) => setCode(e.target.value)}>
            {list.data.projects.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}, {p.city}
              </option>
            ))}
          </select>
        </label>
      </div>

      {flows.loading || !flows.data ? (
        <LoadingState label="Tallying months…" />
      ) : (
        <CashflowChart rows={flows.data.cashflows} />
      )}

      <div className="split" style={{ marginTop: 20 }}>
        <div className="panel">
          <div className="plate-city">Formula</div>
          <p>
            Monthly NPV set to zero: <span translate="no">Σ CF_t / (1+r)^t = 0</span>. Solve r with
            Newton–Raphson. Annual IRR = (1 + r_monthly)^12 − 1.
          </p>
          <p className="muted">
            Inflows are collections. Outflows are land, approvals, contractor RA bills. Forecast
            months stay in the series until they convert to actuals.
          </p>
          {irr.data ? (
            <>
              <div className="ticker-value" style={{ fontSize: "2.6rem", color: "var(--monsoon)" }}>
                {irr.data.live.annualPct}%
              </div>
              <p className="muted">
                Monthly {irr.data.live.monthlyPct}% · NPV {pickMoney(irr.data.live.npv, unit)}
              </p>
            </>
          ) : null}
          <button className="btn" type="button" onClick={recalc} disabled={busy}>
            {busy ? "Solving…" : "Recalc IRR"}
          </button>
          <p className="live" aria-live="polite">
            {notice}
          </p>
        </div>
        <div className="panel" style={{ overflowX: "auto", maxHeight: 360 }}>
          <table className="ledger">
            <thead>
              <tr>
                <th>Month</th>
                <th>Kind</th>
                <th>Book</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {(flows.data?.cashflows ?? []).slice(-24).map((r) => (
                <tr key={r.id}>
                  <td>{formatDate(r.period)}</td>
                  <td>
                    {r.kind} {r.isActual ? "" : "(forecast)"}
                  </td>
                  <td>{r.category}</td>
                  <td>{pickMoney(r.amount, unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
