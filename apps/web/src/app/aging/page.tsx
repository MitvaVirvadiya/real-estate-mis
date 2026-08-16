"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AgingBuckets } from "@/components/AgingBuckets";
import { ErrorState, LoadingState } from "@/components/States";
import { useFetch } from "@/components/useFetch";
import { formatDate, pickMoney } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";
import type { AgingBucket, AgingRow, BucketSummary } from "@/lib/types";
import Link from "next/link";

type AgingResp = {
  summary: {
    overdue: import("@/lib/format").Money;
    buckets: Record<string, BucketSummary>;
  };
  rows: AgingRow[];
};

function AgingInner() {
  const { data, error, loading, reload } = useFetch<AgingResp>("/api/aging");
  const { unit } = useUnit();
  const params = useSearchParams();
  const router = useRouter();
  const bucket = (params.get("bucket") as AgingBucket | null) ?? "61-90";

  if (loading) return <LoadingState label="Sorting the collection tins…" />;
  if (error || !data) return <ErrorState message={error ?? "No aging"} onRetry={reload} />;

  const rows = data.rows.filter((r) => r.bucket === bucket && r.outstandingInr > 0);

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <h1 className="mast-title" style={{ color: "inherit" }}>
          Collection aging
        </h1>
        <span className="muted">Overdue {pickMoney(data.summary.overdue, unit)}</span>
      </div>
      <AgingBuckets
        buckets={data.summary.buckets}
        selected={bucket}
        onSelect={(b) => router.push(`/aging?bucket=${b}`)}
      />
      <div className="panel" style={{ marginTop: 16, overflowX: "auto" }}>
        {rows.length === 0 ? (
          <p className="muted">No outstanding demands in {bucket}.</p>
        ) : (
          <table className="ledger">
            <thead>
              <tr>
                <th>Site</th>
                <th>Buyer</th>
                <th>Unit</th>
                <th>Demand</th>
                <th>Due</th>
                <th>Days</th>
                <th>Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.collectionId}>
                  <td>
                    <Link href={`/projects/${r.projectId}`}>{r.projectName ?? r.city}</Link>
                    <div className="muted">{r.city}</div>
                  </td>
                  <td>{r.buyerName}</td>
                  <td>{r.unitNo}</td>
                  <td>{r.milestoneName}</td>
                  <td>{formatDate(r.dueDate)}</td>
                  <td>{r.daysOverdue}</td>
                  <td>{pickMoney(r.outstanding, unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

export default function AgingPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <AgingInner />
    </Suspense>
  );
}
