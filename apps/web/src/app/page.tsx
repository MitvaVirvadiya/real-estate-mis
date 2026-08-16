"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AgingBuckets } from "@/components/AgingBuckets";
import { ConcreteTicker } from "@/components/ConcreteTicker";
import { EvChart } from "@/components/EvChart";
import { ErrorState, LoadingState } from "@/components/States";
import { useFetch } from "@/components/useFetch";
import { formatPct, pickMoney } from "@/lib/format";
import { useUnit } from "@/lib/unit-context";
import type { AgingBucket, Dashboard } from "@/lib/types";

export default function SiteOfficePage() {
  const { data, error, loading, reload } = useFetch<Dashboard>("/api/dashboard");
  const { unit } = useUnit();
  const router = useRouter();

  if (loading) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? "No desk data"} onRetry={reload} />;

  function openBucket(bucket: AgingBucket) {
    router.push(`/aging?bucket=${encodeURIComponent(bucket)}`);
  }

  return (
    <>
      <ConcreteTicker
        label={data.ticker.label}
        money={data.ticker}
        aside={
          <div className="muted" style={{ color: "#e7d7b1", textAlign: "right" }}>
            {data.totals.projects} sites · {data.totals.sold}/{data.totals.units} units sold
            <br />
            collected {pickMoney(data.totals.collected, unit)}
          </div>
        }
      />

      <div className="site-rail">
        {data.sites.map((site) => (
          <Link key={site.id} href={`/projects/${site.code}`} className="plate">
            <div className="plate-city">
              {site.city} · {site.locality}
            </div>
            <div className="plate-name">{site.name}</div>
            <div className="plate-stat">
              {pickMoney(site.enterpriseValue, unit)} EV
              <br />
              {formatPct(site.soldPct, 0)} sold · {site.status}
            </div>
            {site.overdueInr > 0 ? (
              <span className="stamp overdue" style={{ marginTop: 8 }}>
                overdue {pickMoney(site.overdue, unit)}
              </span>
            ) : (
              <span className="stamp ok" style={{ marginTop: 8 }}>
                current
              </span>
            )}
          </Link>
        ))}
      </div>

      <div className="section-head">
        <h2>Collection tins</h2>
        <span className="muted">Physical aging · click 61–90 on Kalyani</span>
      </div>
      <AgingBuckets buckets={data.aging.buckets} onSelect={openBucket} />

      <div className="split" style={{ marginTop: 28 }}>
        <div>
          <div className="section-head" style={{ marginTop: 0 }}>
            <h2>Enterprise value</h2>
            <span className="muted">collected + due + unsold − cost to complete</span>
          </div>
          <EvChart points={data.evTrend} />
        </div>
        <div className="panel">
          <div className="section-head" style={{ marginTop: 0 }}>
            <h2>Open the Pune desk</h2>
          </div>
          <p className="muted">
            Promoter view: Kalyani Riverside still has slab-cycle cash sitting in the 61–90 tin.
            Mark Godavari slab 8 complete, then burst collections and recalc IRR.
          </p>
          <div className="actions" style={{ marginTop: 16 }}>
            <Link href="/projects/KAL-PUN-01" className="btn">
              Open Kalyani Riverside
            </Link>
            <Link href="/aging?bucket=61-90" className="btn ghost">
              Show 61–90 tin
            </Link>
          </div>
          {data.lastIrr ? (
            <p className="muted" style={{ marginTop: 16 }}>
              Last IRR on file: {data.lastIrr.annualPct}% annual
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}
