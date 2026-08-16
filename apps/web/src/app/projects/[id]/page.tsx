"use client";

import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AgingBuckets } from "@/components/AgingBuckets";
import { ConcreteTicker } from "@/components/ConcreteTicker";
import { ErrorState, LoadingState } from "@/components/States";
import { useFetch } from "@/components/useFetch";
import { api } from "@/lib/api";
import { formatDate, formatPct, pickMoney } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";
import type { AgingBucket, AgingRow, Milestone, SiteCard, UnitRow } from "@/lib/types";

type ProjectResp = { project: SiteCard };
type AgingResp = {
  summary: { buckets: Record<string, { count: number; outstandingInr: number; outstanding: import("@/lib/format").Money }> };
  rows: AgingRow[];
};
type UnitsResp = { units: UnitRow[] };
type MsResp = { milestones: Milestone[]; percentComplete: number };
type IrrResp = {
  live: { annualPct: number; monthlyPct: number; converged: boolean; npv: import("@/lib/format").Money };
  formula: { npv: string; solver: string; annualize: string };
};

export default function ProjectDeskPage() {
  const { id } = useParams<{ id: string }>();
  const { unit } = useUnit();
  const projectQ = useFetch<ProjectResp>(`/api/projects/${id}`);
  const agingQ = useFetch<AgingResp>(`/api/projects/${id}/aging`);
  const unitsQ = useFetch<UnitsResp>(`/api/projects/${id}/units`);
  const msQ = useFetch<MsResp>(`/api/projects/${id}/milestones`);
  const irrQ = useFetch<IrrResp>(`/api/projects/${id}/irr`);

  const [bucket, setBucket] = useState<AgingBucket>("61-90");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const p = projectQ.data?.project;

  async function refresh() {
    await Promise.all([projectQ.reload(), agingQ.reload(), unitsQ.reload(), msQ.reload(), irrQ.reload()]);
  }

  async function completeMilestone(mid: string) {
    setBusy(mid);
    setNotice(null);
    try {
      const res = await api<{ percentComplete: number }>(`/api/milestones/${mid}/complete`, {
        method: "POST",
        body: "{}",
      });
      setNotice(`Milestone stamped complete. Shaft now ${res.percentComplete}%`);
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not stamp milestone");
    } finally {
      setBusy(null);
    }
  }

  async function burst() {
    setBusy("burst");
    setNotice(null);
    try {
      const res = await api<{ paid: { auto: string }; paidCount: number }>(
        `/api/projects/${id}/collections/burst`,
        {
          method: "POST",
          body: JSON.stringify({
            buckets: ["0-30", "31-60", "61-90", "90+"],
            maxInr: 8_00_00_000,
          }),
        },
      );
      const irr = await api<{ annualPct: number }>(`/api/projects/${id}/irr/recalc`, {
        method: "POST",
        body: "{}",
      });
      setNotice(
        `Collections burst: ${res.paidCount} receipts · ${res.paid.auto}. IRR now ${irr.annualPct}% annual.`,
      );
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Burst failed");
    } finally {
      setBusy(null);
    }
  }

  async function payOne(collectionId: string) {
    setBusy(collectionId);
    try {
      await api(`/api/collections/${collectionId}/pay`, { method: "POST", body: "{}" });
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  async function bookUnit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy("book");
    setNotice(null);
    try {
      await api(`/api/projects/${id}/bookings`, {
        method: "POST",
        body: JSON.stringify({
          unitId: fd.get("unitId"),
          buyerName: fd.get("buyerName"),
          buyerPhone: fd.get("buyerPhone") || undefined,
          agreementValueInr: Number(fd.get("agreementValueInr")),
          bookingAmountInr: Number(fd.get("bookingAmountInr") || 0),
          brokerName: fd.get("brokerName") || undefined,
        }),
      });
      setNotice("Unit booked on the Baner ledger.");
      e.currentTarget.reset();
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setBusy(null);
    }
  }

  const rows = (agingQ.data?.rows ?? []).filter((r) => r.bucket === bucket);
  const unsold = unitsQ.data?.units.filter((u) => u.status === "unsold") ?? [];
  const units = useMemo(() => {
    return (unitsQ.data?.units ?? []).filter((u) => {
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (!filter) return true;
      const q = filter.toLowerCase();
      return (
        u.unitNo.toLowerCase().includes(q) ||
        u.typology.toLowerCase().includes(q) ||
        (u.booking?.buyerName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [unitsQ.data, filter, statusFilter]);

  if (projectQ.loading) return <LoadingState label="Opening the site plate…" />;
  if (projectQ.error || !p) {
    return <ErrorState message={projectQ.error ?? "Site not on the book"} onRetry={projectQ.reload} />;
  }

  return (
    <>
      <ConcreteTicker
        label={`${p.name}, ${p.city} · enterprise value`}
        money={p.enterpriseValue}
        aside={
          <div className="muted" style={{ color: "#e7d7b1", textAlign: "right" }}>
            {p.code} · {p.locality}
            <br />
            {p.soldCount}/{p.totalUnits} sold · {formatPct(p.soldPct, 0)}
          </div>
        }
      />

      <p className="muted" style={{ marginTop: 12 }}>
        {p.notes} RERA {p.reraId ?? "—"}. Launch {formatDate(p.launchDate)} · OC target{" "}
        {formatDate(p.expectedCompletion)}.
      </p>

      <div className="section-head">
        <h2>Aging tins</h2>
        <span className="muted">Open 61–90 — slab-cycle cash still sitting</span>
      </div>
      {agingQ.data ? (
        <AgingBuckets
          buckets={agingQ.data.summary.buckets}
          selected={bucket}
          onSelect={setBucket}
        />
      ) : (
        <LoadingState label="Weighing tins…" />
      )}

      <div className="panel" style={{ marginTop: 14 }}>
        <div className="section-head" style={{ marginTop: 0 }}>
          <h2>{bucket} demands</h2>
          <button className="btn" type="button" onClick={burst} disabled={busy === "burst"}>
            {busy === "burst" ? "Booking receipts…" : "Collections burst + recalc IRR"}
          </button>
        </div>
        {rows.length === 0 ? (
          <p className="muted">This tin is empty. Pick another bucket.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="ledger">
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Unit</th>
                  <th>Demand</th>
                  <th>Due</th>
                  <th>Days</th>
                  <th>Outstanding</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.collectionId}>
                    <td>{r.buyerName}</td>
                    <td>{r.unitNo}</td>
                    <td>{r.milestoneName}</td>
                    <td>{formatDate(r.dueDate)}</td>
                    <td>{r.daysOverdue}</td>
                    <td>{pickMoney(r.outstanding, unit)}</td>
                    <td>
                      <button
                        className="btn ghost"
                        type="button"
                        onClick={() => payOne(r.collectionId)}
                        disabled={busy === r.collectionId}
                      >
                        Receive
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="live" aria-live="polite" style={{ marginTop: 12 }}>
        {notice}
      </p>

      <div className="split" style={{ marginTop: 8 }}>
        <div>
          <div className="section-head">
            <h2>Construction shaft</h2>
            <span className="muted">{msQ.data?.percentComplete ?? "—"}% weighted</span>
          </div>
          <div className="shafts">
            <div className="shaft">
              <div className="plate-city">Mark a band complete</div>
              <div className="shaft-stack">
                {(msQ.data?.milestones ?? []).slice(0, 8).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`floor-band ${m.status}`}
                    onClick={() => m.status !== "complete" && completeMilestone(m.id)}
                    disabled={m.status === "complete" || busy === m.id}
                  >
                    <span style={{ minWidth: 0 }}>
                      {m.name}
                      <span className="muted" style={{ display: "block" }}>
                        {m.status.replace("_", " ")} · {formatDate(m.plannedDate)}
                      </span>
                    </span>
                    <span>{m.percentWeight}%</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="section-head" style={{ marginTop: 0 }}>
            <h2>IRR</h2>
            <span className="muted">Newton–Raphson monthly</span>
          </div>
          {irrQ.data ? (
            <>
              <div className="ticker-value" style={{ fontSize: "2.4rem", color: "var(--monsoon)" }}>
                {irrQ.data.live.annualPct}%
              </div>
              <p className="muted">
                Monthly {irrQ.data.live.monthlyPct}% · NPV at solved r {pickMoney(irrQ.data.live.npv, unit)}
                {irrQ.data.live.converged ? "" : " · did not converge"}
              </p>
              <p className="muted">
                {irrQ.data.formula.npv}. Solver {irrQ.data.formula.solver}. Annualise{" "}
                {irrQ.data.formula.annualize}.
              </p>
            </>
          ) : (
            <LoadingState label="Solving r…" />
          )}
          <div className="actions" style={{ marginTop: 12 }}>
            <button className="btn ghost" type="button" onClick={burst} disabled={!!busy}>
              Burst collections, then recalc
            </button>
          </div>
        </div>
      </div>

      <div className="section-head">
        <h2>Unit ledger</h2>
        <span className="muted">
          Collected {pickMoney(p.collected, unit)} · unsold {pickMoney(p.unsoldInventory, unit)}
        </span>
      </div>
      <div className="actions" style={{ marginBottom: 10 }}>
        <label className="field" style={{ maxWidth: 240 }}>
          Search
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="G-304 or Deshpande…"
            autoComplete="off"
          />
        </label>
        <label className="field" style={{ maxWidth: 160 }}>
          Status
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="booked">Booked</option>
            <option value="unsold">Unsold</option>
          </select>
        </label>
      </div>
      <div className="panel" style={{ overflowX: "auto" }}>
        <table className="ledger">
          <thead>
            <tr>
              <th>Unit</th>
              <th>Type</th>
              <th>Sqft</th>
              <th>List</th>
              <th>Buyer</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {units.slice(0, 40).map((u) => (
              <tr key={u.id}>
                <td>{u.unitNo}</td>
                <td>{u.typology}</td>
                <td>{u.saleableSqft}</td>
                <td>{pickMoney(u.listPrice, unit)}</td>
                <td>{u.booking?.buyerName ?? "—"}</td>
                <td>{u.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {units.length === 0 ? <p className="muted">No units match that filter.</p> : null}
      </div>

      <div className="section-head">
        <h2>Book an unsold unit</h2>
      </div>
      <div className="section-head">
        <h2>Edit site plate</h2>
      </div>
      <form
        className="panel form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setBusy("edit");
          setNotice(null);
          try {
            await api(`/api/projects/${id}`, {
              method: "PATCH",
              body: JSON.stringify({
                name: fd.get("name"),
                status: fd.get("status"),
                notes: fd.get("notes") || undefined,
                expectedCompletion: fd.get("expectedCompletion"),
              }),
            });
            setNotice("Site plate updated.");
            await refresh();
          } catch (err) {
            setNotice(err instanceof Error ? err.message : "Update failed");
          } finally {
            setBusy(null);
          }
        }}
      >
        <label className="field">
          Name
          <input name="name" defaultValue={p.name} required autoComplete="off" />
        </label>
        <label className="field">
          Status
          <select name="status" defaultValue={p.status}>
            <option value="planning">Planning</option>
            <option value="construction">Construction</option>
            <option value="handover">Handover</option>
            <option value="completed">Completed</option>
          </select>
        </label>
        <label className="field">
          Expected completion
          <input name="expectedCompletion" type="date" defaultValue={p.expectedCompletion} required />
        </label>
        <label className="field">
          Notes
          <input name="notes" defaultValue={p.notes ?? ""} autoComplete="off" />
        </label>
        <div className="actions" style={{ alignSelf: "end" }}>
          <button className="btn ghost" type="submit" disabled={busy === "edit"}>
            {busy === "edit" ? "Saving…" : "Save plate"}
          </button>
        </div>
      </form>

      <div className="section-head">
        <h2>Raise a demand</h2>
      </div>
      <form
        className="panel form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setBusy("demand");
          setNotice(null);
          try {
            await api(`/api/projects/${id}/collections`, {
              method: "POST",
              body: JSON.stringify({
                bookingId: fd.get("bookingId"),
                milestoneName: fd.get("milestoneName"),
                dueDate: fd.get("dueDate"),
                dueAmountInr: Number(fd.get("dueAmountInr")),
                demandNote: fd.get("demandNote") || undefined,
              }),
            });
            setNotice("Demand posted to the tin.");
            e.currentTarget.reset();
            await refresh();
          } catch (err) {
            setNotice(err instanceof Error ? err.message : "Demand failed");
          } finally {
            setBusy(null);
          }
        }}
      >
        <label className="field">
          Booking
          <select name="bookingId" required defaultValue="">
            <option value="" disabled>
              Buyer + unit…
            </option>
            {(unitsQ.data?.units ?? [])
              .filter((u) => u.booking)
              .map((u) => (
                <option key={u.booking!.id} value={u.booking!.id}>
                  {u.booking!.buyerName} · {u.unitNo}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          Milestone
          <input name="milestoneName" required placeholder="Extra work / parking…" autoComplete="off" />
        </label>
        <label className="field">
          Due
          <input name="dueDate" type="date" required />
        </label>
        <label className="field">
          Amount (₹)
          <input name="dueAmountInr" type="number" min={1} required placeholder="250000" />
        </label>
        <label className="field">
          Note
          <input name="demandNote" placeholder="Site extra…" autoComplete="off" />
        </label>
        <div className="actions" style={{ alignSelf: "end" }}>
          <button className="btn ghost" type="submit" disabled={busy === "demand"}>
            {busy === "demand" ? "Posting…" : "Post demand"}
          </button>
        </div>
      </form>

      <form className="panel form-grid" onSubmit={bookUnit}>
        <label className="field">
          Unit
          <select name="unitId" required defaultValue="">
            <option value="" disabled>
              Pick unsold…
            </option>
            {unsold.map((u) => (
              <option key={u.id} value={u.id}>
                {u.unitNo} · {u.typology} · {u.listPrice.auto}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Buyer
          <input name="buyerName" required placeholder="Namrata Bhave…" autoComplete="name" />
        </label>
        <label className="field">
          Phone
          <input name="buyerPhone" type="tel" placeholder="98765…" autoComplete="tel" />
        </label>
        <label className="field">
          Broker
          <input name="brokerName" placeholder="Baner Desk" autoComplete="off" />
        </label>
        <label className="field">
          Agreement value (₹)
          <input name="agreementValueInr" type="number" required min={1} placeholder="16500000" />
        </label>
        <label className="field">
          Booking amount (₹)
          <input name="bookingAmountInr" type="number" min={0} placeholder="1650000" />
        </label>
        <div className="actions" style={{ alignSelf: "end" }}>
          <button className="btn" type="submit" disabled={busy === "book"}>
            {busy === "book" ? "Booking…" : "Book unit"}
          </button>
        </div>
      </form>
    </>
  );
}
